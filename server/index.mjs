import { createBlobTransferAuthority } from './blob-transfer.mjs';
import { leadPixelConfig } from './lead-pixel.mjs';
import { clientVersion, openFaultStore } from './faults.mjs';
import { createSocketBudget, SOCKET_LIMITS } from './socket-budget.mjs';
import { createServer as createHttpServer } from 'node:http';
import { createLinkPreviewService } from './link-preview.mjs';
import { createXPostGateway, createYouTubeGateway, xPostRequest, youtubeRequest, X_POST_MEDIA_ORIGIN } from './x-post-gateway.mjs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import { createStore } from './storage.mjs';
import { verifyPersonalDeviceBinding } from './personal-protocol.mjs';
import { createAdminConsole } from './admin.mjs';
import { createRoomAnalyticsReader } from './admin-room-analytics-reader.mjs';
import { createClientAddress, createRequestLimiter, WRITE_LIMITS } from './request-limits.mjs';
import { adminBackupStatus, adminReleaseId } from './admin-diagnostics.mjs';
import { createExpressionCatalog } from './expression-catalog.mjs';
import { callIceConfiguration, createCallService } from './calls.mjs';
import { createPushService, validatePushAuthorization, validatePushSubscription } from './push.mjs';
import {
  canonicalStringify,
  isUuid,
  mlsPrivateMessageEpoch,
  mlsPublicMessageEpoch,
  validateEnvelopeShape,
  validateMlsMembershipShape,
  validateMlsWelcomeShape,
  validatePublicBundle,
  validateReceiptShape,
  validateRecoveryRequestShape,
  verifyEnvelopeSignature,
  verifyReceiptSignature,
} from './protocol.mjs';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(MODULE_DIR, '..');
const MAX_JSON_BYTES = 640 * 1024;
const MAX_CHUNK_BYTES = 2 * 1024 * 1024 + 16;
const MAX_BLOB_BYTES = 2 * 1024 ** 3 + 16 * 1024;
const ID_PATTERN = '[0-9a-fA-F-]{36}';

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.woff2', 'font/woff2'],
]);

function applySecurityHeaders(request, response, leadCollector = null, videoClient = false, videoWorker = false, xPostMedia = false) {
  const hostHeader = typeof request.headers.host === 'string' && /^[A-Za-z0-9.:[\]-]+$/.test(request.headers.host)
    ? request.headers.host
    : null;
  const socketSources = hostHeader ? ` ws://${hostHeader} wss://${hostHeader}` : '';
  // Lead's test-control endpoint sends the full invitation URL. Only grant base pixel endpoints.
  const leadConnections = leadCollector ? ` ${leadCollector} ${leadCollector}/batch ${leadCollector}/receipts` : '';
  response.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "object-src 'none'",
    `script-src 'self' 'wasm-unsafe-eval'${leadCollector ? ' https://shui.click/lead.js' : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    `media-src 'self' blob:${xPostMedia ? ` ${X_POST_MEDIA_ORIGIN}` : ''}`,
    `connect-src 'self'${socketSources}${leadConnections}${videoClient ? ' https://api.fxtwitter.com https://video.twimg.com https://pbs.twimg.com' : videoWorker ? ' https://video.twimg.com' : ''}`,
    "worker-src 'self'",
    "manifest-src 'self'",
  ].join('; '));
  response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  response.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
}

function json(request, response, status, body) {
  applySecurityHeaders(request, response);
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readBody(request, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function readJson(request) {
  const raw = await readBody(request, MAX_JSON_BYTES);
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch {
    throw new Error('INVALID_JSON');
  }
}

function isSameOriginPreviewRequest(request) {
  try {
    const source = new URL(request.headers.origin);
    return ['https:', 'http:'].includes(source.protocol) && source.host === request.headers.host
      && request.headers['sec-fetch-site'] !== 'cross-site'
      && /^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '');
  } catch { return false; }
}

function bearerToken(request) {
  const value = request.headers.authorization;
  if (!value?.startsWith('Bearer ')) return null;
  return value.slice(7);
}

const publicErrors = new Map([
  ['CALL_CONFIG_INVALID', [503, '通话网络配置暂不可用']],
  ['BODY_TOO_LARGE', [413, '上传内容过大']],
  ['INVALID_JSON', [400, '请求格式不正确']],
  ['ROOM_NOT_FOUND', [404, '会话不存在']],
  ['ROOM_SEALED', [409, '会话已经绑定两台设备']],
  ['INVALID_BLOB', [404, '图片数据不存在或尚未完成']],
  ['CHUNK_CONFLICT', [409, '图片分块与已上传内容冲突']],
  ['BLOB_CONFLICT', [409, '图片续传参数与原上传不一致']],
  ['BLOB_INCOMPLETE', [409, '图片分块尚未完整上传']],
  ['BLOB_SIZE_MISMATCH', [409, '图片分块总大小不正确']],
  ['BLOB_QUOTA', [413, '附件超过单文件限制']],
  ['STORAGE_QUOTA', [507, '会话存储配额已用尽']],
  ['TOO_MANY_UPLOADS', [429, '未完成的图片上传过多，请先续传或等待清理']],
  ['INVALID_RECEIPT', [400, '送达回执与消息不匹配']],
  ['RECEIPT_CONFLICT', [409, '送达回执与已记录内容冲突']],
  ['INVALID_MESSAGE', [400, '消息格式不正确']],
  ['MESSAGE_CONFLICT', [409, '消息标识与已记录消息冲突']],
  ['MESSAGE_WINDOW_UPGRADE_REQUIRED', [409, '请先让所有设备打开最新版，再继续同步']],
  ['MESSAGE_RETRY_EXPIRED', [410, '这条消息的在线确认记录已过期，请核对本机历史后处理，系统不会自动重发为新消息']],
  ['MLS_UPDATE_REQUIRED', [409, '正在更新消息密钥']],
  ['MESSAGE_QUOTA', [507, '会话消息存储配额已用尽']],
  ['MLS_WELCOME_CONFLICT', [409, 'MLS 会话欢迎消息与已保存内容冲突']],
  ['PROTOCOL_MISMATCH', [409, '加入设备不支持该会话的加密协议']],
  ['INVALID_DEVICE_TOKEN', [400, '设备访问凭证格式不正确']],
  ['INVALID_UNREAD_OBSERVER', [400, '未读计数请求格式不正确']],
  ['INVALID_DEVICE_LINK', [400, '设备链接无效或已经过期']],
  ['DEVICE_LINK_CLAIMED', [409, '设备链接已经被另一台设备使用']],
  ['DEVICE_LIMIT', [409, '每位参与者最多使用三台设备']],
  ['MLS_EVENT_CONFLICT', [409, 'MLS 设备变更与已记录内容冲突']],
  ['MLS_EVENT_STALE', [409, 'MLS 设备状态已更新，请刷新后重试']],
  ['MLS_EPOCH_STALE', [409, '加密设备状态已更新，消息正在使用新密钥重新加密']],
  ['INVALID_MLS_EVENT', [400, 'MLS 设备变更与待处理设备不匹配']],
  ['LAST_ROLE_DEVICE', [409, '不能移除该参与者的最后一台设备']],
  ['INVALID_RECOVERY_REQUEST', [400, '恢复请求无效，或原设备已被替换']],
  ['UNAUTHORIZED', [401, '设备凭证无效或已停用']],
  ['INVITATION_ENDED', [410, '邀请已结束，请让邀请方重新发起邀请']],
  ['INVITATION_CODE_EXPIRED', [410, '验证码已超时，请重新获取验证码']],
  ['INVITATION_CLAIMED', [409, '该密室已被其他人进入，请联系邀请方']],
  ['ROOM_CREATE_CONFLICT', [409, '本次密室创建凭据不一致，请保留本机身份后重试']],
  ['INVITATION_CODE_INVALID', [400, '验证码不正确，请核对本次请求编号后重试']],
  ['BACKUP_QUOTA', [413, '备份容量不足，已保留先前的有效备份']],
  ['TRANSFER_LIMIT', [429, '同时进行的附件任务过多，请稍后重试']],
  ['BACKUP_NOT_FOUND', [404, '部分备份内容缺失，请保留已验证的记录']],
  ['INVALID_BACKUP', [400, '备份格式或身份范围不正确']],
  ['BACKUP_CONFLICT', [409, '备份版本发生冲突，请重新验证后重试']],
  ['PERSONAL_IDENTITY_NOT_FOUND', [404, '未找到此身份的空间，请核对助记词及备份状态']],
  ['PERSONAL_PROOF_EXPIRED', [410, '身份验证已使用或过期，请重新验证']],
  ['INVALID_PERSONAL_DEVICE', [400, '新设备的身份或授权范围不正确']],
  ['PEER_NOT_READY', [409, '请让另一位参与者先解锁已有设备']],
  ['PERSONAL_IDENTITY_REQUIRED', [409, '请在新设备使用自己的助记词找回身份，再申请对方批准']],
  ['ROOM_CLOSED', [410, '密室已关闭。双方分别验证自己的助记词后，可共同恢复']],
  ['RECOVERY_ALREADY_PENDING', [409, '该设备已有恢复请求，请完成或等待过期后重试']],
  ['RECOVERY_REQUIRES_UPGRADE', [409, '请先让其它已授权设备打开最新版，再重试恢复']],
  ['RECOVERY_EXPIRED', [410, '恢复请求已过期，请重新输入恢复码获取备份']],
  ['ACCESS_CONFLICT', [409, '接入请求已变更']],
  ['ACCESS_EXPIRED', [410, '接入请求已过期']],
  ['ACCESS_QUOTA', [429, '接入请求过多']],
  ['INVALID_BROWSER_ACCESS', [400, '浏览器接入请求不可用']],
  ['INVALID_DIRECTORY', [400, '目录格式不正确']],
  ['DIRECTORY_CONFLICT', [409, '目录版本冲突']],
  ['INVALID_BACKUP_REPLACEMENT', [400, '备份接替请求无效']],
  ['BACKUP_ARCHIVE_CONFLICT', [409, '归档版本冲突']],
  ['BACKUP_ARCHIVE_MISSING', [409, '部分归档缺失']],
  ['BACKUP_DISABLED', [409, '备份已停用']],
  ['BACKUP_PREFERENCE_CONFLICT', [409, '备份设置已变更']],
  ['BACKUP_UNAVAILABLE', [404, '备份不可用']],
  ['INVALID_REPAIR_LINK', [400, '修复链接无效或已过期']],
  ['REPAIR_LINK_CLAIMED', [409, '修复链接已经被使用']],
  ['REPAIR_SOURCE_UNAVAILABLE', [409, '待修复设备不可用']],
  ['ARCHIVE_WRITER_AUTHORIZATION_REQUIRED', [403, '归档写入未获授权']],
  ['MEMBER_NOT_FOUND', [404, '设备不存在']],
  ['SYNC_RECORD_TOO_LARGE', [413, '同步记录过大']],
  ['ROOM_CLEANUP_CONFLICT', [409, '空间清理状态已变化']],
]);

function publicErrorCode(error) {
  if (error instanceof SyntaxError) return 'INVALID_JSON';
  return error instanceof Error && publicErrors.has(error.message) ? error.message : 'INTERNAL_ERROR';
}

function normalizeError(error) {
  const code = publicErrorCode(error);
  const [status, message] = publicErrors.get(code) ?? [500, '服务器暂时无法处理请求'];
  return [status, message, code];
}

function publicState(state) {
  return {
    roomId: state.roomId,
    nextSeq: state.nextSeq,
    nextReceiptSeq: state.nextReceiptSeq,
    sealedAt: state.sealedAt,
    protocol: state.protocol,
    members: state.members,
    mlsWelcome: state.mlsWelcome,
    nextMlsEventSeq: state.nextMlsEventSeq,
    mlsEpochOffset: state.mlsEpochOffset ?? 0,
    recoveryPreparation: state.recoveryPreparation ?? [],
    invitationProgress: state.invitationProgress ?? null,
    chamber: state.chamber ?? null,
    chamberLifecycle: state.chamberLifecycle ?? null,
    mlsEvents: state.mlsEvents,
    messageWindow: state.messageWindow,
    recoveryRequests: state.recoveryRequests,
  };
}

function validCapabilities(capabilities) {
  return Array.isArray(capabilities) && capabilities.length <= 32 &&
    capabilities.every((value) => typeof value === 'string' && /^[a-z0-9-]{1,40}$/.test(value));
}

function validDeviceMetadata(name, capabilities) {
  return typeof name === 'string' && name.trim().length >= 1 && name.trim().length <= 40 &&
    validCapabilities(capabilities);
}

function validPresenceFrame(message) {
  return Boolean(
    message &&
    typeof message === 'object' &&
    !Array.isArray(message) &&
    Object.keys(message).length === 2 &&
    message.type === 'presence' &&
    (message.view === 'chat' || message.view === 'away'),
  );
}

function callIdentityMatchesDevice(proof, roomId, device) {
  if (!proof || typeof proof !== 'object' || Array.isArray(proof) ||
      JSON.stringify(Object.keys(proof).sort()) !== JSON.stringify(['deviceId', 'protocol', 'publicBundle', 'role', 'roomId', 'signature']) ||
      JSON.stringify(proof).length > 96 * 1024 ||
      proof.protocol !== 'quiet-room-call-identity-v1' || proof.roomId !== roomId || !isUuid(proof.roomId) ||
      proof.deviceId !== device.deviceId || !isUuid(proof.deviceId) ||
      !['creator', 'joiner'].includes(proof.role) || proof.role !== device.role ||
      !validatePublicBundle(proof.publicBundle) ||
      typeof proof.signature !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(proof.signature)) return false;
  const signature = Buffer.from(proof.signature, 'base64url');
  if (signature.length !== 64 || signature.toString('base64url') !== proof.signature) return false;
  const expectedBundle = {
    deviceId: device.deviceId,
    encryptionKey: device.encryptionKey,
    signingKey: device.signingKey,
    ...(device.mlsKeyPackage ? { mlsKeyPackage: device.mlsKeyPackage } : {}),
  };
  return canonicalStringify(proof.publicBundle) === canonicalStringify(expectedBundle);
}

export async function startServer(options = {}) {
  const pixel = leadPixelConfig(process.env);
  const port = Number(options.port ?? process.env.PORT ?? 8787);
  const host = options.host ?? process.env.HOST ?? '127.0.0.1';
  const dataDir = path.resolve(options.dataDir ?? process.env.DATA_DIR ?? path.join(PROJECT_DIR, 'data'));
  const staticDir = path.resolve(options.staticDir ?? path.join(PROJECT_DIR, 'dist'));
  const numericOption = (value, fallback) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback;
  const store = await createStore({
    dataDir,
    maxBlobBytes: numericOption(options.maxBlobBytes ?? process.env.MAX_BLOB_BYTES, MAX_BLOB_BYTES),
    maxRoomStorageBytes: numericOption(options.maxRoomStorageBytes ?? process.env.MAX_ROOM_STORAGE_BYTES, 3 * 1024 ** 3),
    maxTotalStorageBytes: numericOption(options.maxTotalStorageBytes ?? process.env.MAX_TOTAL_STORAGE_BYTES, 10 * 1024 * 1024 * 1024),
    maxIncompleteBlobsPerRoom: numericOption(options.maxIncompleteBlobsPerRoom ?? process.env.MAX_INCOMPLETE_BLOBS, 4),
    maxMessagesPerRoom: numericOption(options.maxMessagesPerRoom ?? process.env.MAX_MESSAGES_PER_ROOM, 100_000),
    maxRoomMessageBytes: numericOption(options.maxRoomMessageBytes ?? process.env.MAX_ROOM_MESSAGE_BYTES, 512 * 1024 * 1024),
    maxTotalMessageBytes: numericOption(options.maxTotalMessageBytes ?? process.env.MAX_TOTAL_MESSAGE_BYTES, 1024 * 1024 * 1024),
  });
  // Logging must never prevent the chat service from starting or handling an error.
  let faults;
  try { faults = openFaultStore(dataDir, await adminReleaseId(staticDir)); }
  catch { console.error('Fault diagnostics unavailable'); }
  const pushService = options.pushService ?? createPushService({
    publicKey: options.vapidPublicKey,
    privateKey: options.vapidPrivateKey,
    subject: options.vapidSubject,
  });
  const blobTransfers = createBlobTransferAuthority({ authorize: (roomId, blobId, deviceId) => store.authorizeBlobTransfer(roomId, blobId, deviceId) });
  const clientsByRoom = new Map();
  const socketSessions = new WeakMap();
  const rateLimits = createRequestLimiter();
  const incompleteBlobTtlMs = numericOption(options.incompleteBlobTtlMs ?? process.env.INCOMPLETE_BLOB_TTL_MS, 24 * 60 * 60 * 1000);
  const orphanRoomTtlMs = numericOption(options.orphanRoomTtlMs ?? process.env.ORPHAN_ROOM_TTL_MS, 60 * 60 * 1000);
  const maxConnectionsPerRoom = numericOption(options.maxConnectionsPerRoom ?? process.env.MAX_CONNECTIONS_PER_ROOM, 8);
  const maxConnectionsTotal = numericOption(options.maxConnectionsTotal ?? process.env.MAX_CONNECTIONS_TOTAL, 1000);
  const webSocketHeartbeatMs = numericOption(options.webSocketHeartbeatMs ?? process.env.WEBSOCKET_HEARTBEAT_MS, 30_000);
  const clientAddress = createClientAddress(
    String(options.trustedProxyAddresses ?? process.env.TRUSTED_PROXY_ADDRESSES ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  );

  function requireActiveDevice(request, roomId, deviceId) {
    const device = store.authenticatedDevice(roomId, bearerToken(request), deviceId);
    if (!device) throw new Error('UNAUTHORIZED');
    return device;
  }

  function callIdentitiesForRoom(roomId) {
    const identities = new Map();
    for (const socket of clientsByRoom.get(roomId) ?? []) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      const session = socketSessions.get(socket);
      if (!session?.callIdentity) continue;
      const member = store.getMember(roomId, session.deviceId);
      if (member?.status !== 'active' || store.deviceRecoveryPending(roomId, session.deviceId) ||
          !callIdentityMatchesDevice(session.callIdentity, roomId, member)) continue;
      // One immutable attestation per active device, even with multiple tabs.
      identities.set(member.deviceId, session.callIdentity);
    }
    return [...identities.values()].slice(0, 6);
  }

  function allowRequest(request, bucket, limit, windowMs = 60_000) {
    return rateLimits.take(JSON.stringify(['source', clientAddress(request), bucket]), limit, windowMs).allowed;
  }

  function allowWrite(request, response, operation, roomId, deviceId) {
    const policy = WRITE_LIMITS[operation];
    const device = deviceId !== undefined;
    const key = device ? ['device', roomId, deviceId, operation] : ['write-source', clientAddress(request), operation];
    const result = rateLimits.take(JSON.stringify(key), device ? policy.device : policy.source);
    if (result.allowed) return true;
    response.setHeader('Retry-After', String(result.retryAfter));
    json(request, response, 429, { error: '请求过于频繁，请稍后重试', code: 'RATE_LIMITED' });
    return false;
  }

  function closeOverloaded(socket, notify = false) {
    const legacy = socketSessions.get(socket)?.bytePages === false;
    if (legacy && notify) send(socket, { type: 'error', code: 'SYNC_UPGRADE_REQUIRED',
      message: '积压数据超过旧版传输容量，请刷新页面后连接' });
    socket.close(legacy ? 4403 : 4413, legacy ? 'Client upgrade required: capacity exceeded' : 'Transport capacity exceeded');
  }
  const transportBudget = createSocketBudget({}, socket => closeOverloaded(socket));
  const send = (socket, value) => transportBudget.send(socket, value);

  function sendSync(socket, session, afterSeq) {
    const page = store.messagePage(session.roomId, afterSeq, session.deviceId,
      session.bytePages ? 1024 ** 2 : SOCKET_LIMITS.outputPerSocket - 256);
    if (!session.bytePages && page.hasMore && page.messages.length < 500) {
      send(socket, { type: 'error', code: 'SYNC_UPGRADE_REQUIRED', message: '积压消息超过旧版同步容量，请刷新页面后连接' });
      socket.close(4403, 'Client upgrade required'); return;
    }
    send(socket, session.bytePages ? { type: 'sync', ...page } : { type: 'sync', messages: page.messages });
  }

  function sendReceiptSync(socket, session, afterReceiptSeq) {
    const receipts = store.receiptsAfter(session.roomId, afterReceiptSeq, 500, session.deviceId);
    const nextReceiptSeq = receipts.at(-1)?.receiptSeq ?? afterReceiptSeq;
    send(socket, { type: 'receiptSync', receipts, ...(session.bytePages ? { nextReceiptSeq,
      hasMore: receipts.length === 500 } : {}) });
  }

  const callService = createCallService({
    store, clientsByRoom, socketSessions, send, isOpen: (socket) => socket.readyState === WebSocket.OPEN,
  });

  function broadcast(roomId, value, project = null) {
    if (value.type === 'membership') callService.sweep();
    for (const socket of clientsByRoom.get(roomId) ?? []) {
      const session = socketSessions.get(socket);
      const member = session ? store.getMember(roomId, session.deviceId) : null;
      if (!session || member?.status !== 'active' || store.deviceRecoveryPending(roomId, session.deviceId)) {
        socket.close(4403, 'Device no longer active');
        continue;
      }
      send(socket, project ? project(member) : value);
    }
  }

  function presenceForRoom(roomId) {
    const roles = { creator: false, joiner: false };
    for (const socket of clientsByRoom.get(roomId) ?? []) {
      const session = socketSessions.get(socket);
      if (!session || session.view !== 'chat' || socket.readyState !== WebSocket.OPEN) continue;
      const member = store.getMember(roomId, session.deviceId);
      if (member?.status === 'active' && member.role === session.role && !store.deviceRecoveryPending(roomId, session.deviceId)) roles[session.role] = true;
    }
    return roles;
  }

  function recordChatPresence(session, minIntervalMs = 0) {
    if (session?.view !== 'chat') return;
    try {
      store.recordChatPresence(session.roomId, session.deviceId, minIntervalMs);
    } catch {
      // A failed write must not take down the socket close/pong handlers.
      // Preserve the last durable observation rather than inventing a new time.
      console.error('Chat presence persistence failed');
    }
  }

  function presenceFrame(roomId) {
    const roles = presenceForRoom(roomId);
    const lastSeen = store.chatLastSeen(roomId);
    return { type: 'presence', roles, lastSeen };
  }

  function broadcastPresence(roomId) {
    broadcast(roomId, presenceFrame(roomId));
  }

  function registerSocket(session, socket) {
    const clients = clientsByRoom.get(session.roomId) ?? new Set();
    clients.add(socket);
    socketSessions.set(socket, session);
    clientsByRoom.set(session.roomId, clients);
    socket.once('close', (code, reason) => {
      recordChatPresence(session);
      callService.disconnect(socket, code, reason.toString());
      delete session.callIdentity;
      clients.delete(socket);
      if (clients.size === 0) clientsByRoom.delete(session.roomId);
      broadcastPresence(session.roomId);
    });
  }

  async function notifyOtherDevices(roomId, senderId) {
    if (!pushService.enabled) return;
    const subscriptions = store.pushSubscriptionsForRoom(roomId, senderId);
    await Promise.allSettled(subscriptions.map(async (subscription) => {
      const result = await pushService.wake(subscription);
      if (result.expired) store.deletePushSubscriptionByEndpoint(subscription.endpoint);
      else if (!result.delivered && !result.disabled) console.error('Background wake-up failed:', result.statusCode || 'unknown');
    }));
  }

  const adminOrigin = options.adminOrigin ?? process.env.ADMIN_ORIGIN ?? 'https://admin.mijiu.cloud';
  const memes = createExpressionCatalog({ dataDir });
  const analyticsEnabled = options.adminRoomAnalytics ?? (process.env.ADMIN_ROOM_ANALYTICS === '1');
  const admin = await createAdminConsole({ config: options.adminConfig, configFile: options.adminConfigFile ?? process.env.ADMIN_CONFIG_FILE,
    origin: adminOrigin, data: store.cloudBackups, expressions: memes, json, readJson, clientAddress,
    readModel: store.adminData, feedback: store.feedback,
    roomAnalytics: analyticsEnabled ? createRoomAnalyticsReader(path.join(dataDir, 'quiet-room.sqlite')) : undefined,
    diagnostics: async () => {
      let calls={configured:false,relayConfigured:false,valid:false};
      try {const value=callIceConfiguration(options);calls={configured:true,relayConfigured:value.relayConfigured,valid:true};}catch { /* Never expose config values or credentials. */ }
      return {checkedAt:new Date().toISOString(),health:await store.healthCheck(),releaseId:await adminReleaseId(staticDir),
        backup:await adminBackupStatus(options.adminBackupStatusFile??process.env.ADMIN_BACKUP_STATUS_FILE),
        services:{pushEnabled:Boolean(pushService.enabled),calls,webSocketConnections:[...clientsByRoom.values()].reduce((sum,set)=>sum+set.size,0)},
        policy:{incompleteBlobTtlMs,orphanRoomTtlMs,maxConnectionsPerRoom,maxConnectionsTotal}};
    },
    readExpressionJson: async request => JSON.parse((await readBody(request, 70 * 1024 * 1024)).toString('utf8')),
    headers: applySecurityHeaders, staticDir,
    onDelete: async roomId => {
      for (const socket of clientsByRoom.get(roomId) ?? []) socket.close(4403, 'Room removed');
      callService.sweep();
      await store.cleanupDeletedRooms();
    } });
  await store.cleanupDeletedRooms();

  const linkPreview = createLinkPreviewService();
  const lookupXPost = createXPostGateway({
    token: options.xPostGatewayToken ?? process.env.AIX_GATEWAY_TOKEN,
    fetchImpl: options.xPostGatewayFetch,
  });
  const lookupYouTube = (options.youtubeEnabled ?? process.env.AIX_YOUTUBE_ENABLED === 'true') && createYouTubeGateway({
    token: options.xPostGatewayToken ?? process.env.AIX_GATEWAY_TOKEN,
    fetchImpl: options.youtubeGatewayFetch,
  });
  const aixLookups = {
    'x-post': { lookup: lookupXPost, parse: xPostRequest, notFound: 'X_POST_NOT_FOUND', unavailable: 'X_POST_UNAVAILABLE' },
    'youtube-video': { lookup: lookupYouTube, parse: youtubeRequest, notFound: 'YOUTUBE_NOT_FOUND', unavailable: 'YOUTUBE_UNAVAILABLE' },
  };
  const httpServer = createHttpServer(async (request, response) => {
    let faultStage;
    try {
      const url = new URL(request.url ?? '/', 'http://localhost');
      let pathname;
      try { pathname = decodeURIComponent(url.pathname); }
      catch (error) {
        if (!(error instanceof URIError)) throw error;
        json(request, response, 400, { error: '请求路径格式不正确', code: 'INVALID_PATH' });
        return;
      }
      const scopedRoom = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})(?:/|$)`));
      if (scopedRoom && store.chamberLifecycle.closed(scopedRoom[1]) && !pathname.endsWith('/chamber-lifecycle')) throw new Error('ROOM_CLOSED');
      if (await admin(request, response, pathname)) return;

      const publicPixel = pixel && ['mijiu.cloud', 'mijiu.cloud:443'].includes(request.headers.host?.toLowerCase()) ? pixel : null;
      if (request.method === 'GET' && pathname === '/api/site-runtime.js') {
        applySecurityHeaders(request, response);
        response.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
        response.end(publicPixel?.bootstrap ?? '');
        return;
      }

      if (pathname === '/api/feedback' || pathname === '/api/faults') {
        const incident = pathname === '/api/faults';
        if (request.method !== 'POST') { json(request,response,405,{code:'METHOD_NOT_ALLOWED'}); return; }
        let sameOrigin = false;
        try { const origin = new URL(request.headers.origin); sameOrigin = ['https:','http:'].includes(origin.protocol) && origin.host === request.headers.host; } catch { /* Fail closed. */ }
        if (!sameOrigin || request.headers['sec-fetch-site'] === 'cross-site' || !/^application\/json(?:;|$)/i.test(request.headers['content-type'] ?? '')) { json(request,response,403,{code:'INVALID_ORIGIN'}); return; }
        const rate = rateLimits.take(JSON.stringify([incident ? 'fault' : 'feedback',clientAddress(request)]),incident ? 30 : 5,10*60_000);
        if (!rate.allowed) { response.setHeader('Retry-After',String(rate.retryAfter)); json(request,response,429,{code:'RATE_LIMITED'}); return; }
        try {
          const body = JSON.parse((await readBody(request,incident ? 512 : 32*1024)).toString('utf8'));
          if (incident) {
            const status = faults?.client(body) ?? 503;
            json(request,response,status,status === 200 ? {id:body.id,recorded:true} : {recorded:false});
            return;
          }
          store.feedback.submit(body);
          json(request,response,200,{accepted:true});
        } catch (error) {
          const code = error.message;
          if (incident) {
            json(request,response,error instanceof SyntaxError ? 400 : code === 'BODY_TOO_LARGE' ? 413 : 503,{recorded:false});
            return;
          }
          const invalid = error instanceof SyntaxError || ['INVALID_FEEDBACK','INVALID_FEEDBACK_EMAIL','INVALID_FEEDBACK_MESSAGE'].includes(code);
          const status = code === 'FEEDBACK_CAPACITY' ? 503 : code === 'FEEDBACK_CONFLICT' ? 409 : code === 'BODY_TOO_LARGE' ? 413 : invalid ? 400 : 500;
          json(request,response,status,{code: ['FEEDBACK_CAPACITY','FEEDBACK_CONFLICT','INVALID_FEEDBACK_EMAIL','INVALID_FEEDBACK_MESSAGE','BODY_TOO_LARGE'].includes(code) ? code : invalid ? 'INVALID_FEEDBACK' : 'FEEDBACK_UNAVAILABLE'});
        }
        return;
      }

      const aixMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/(x-post|youtube-video)$`));
      if (aixMatch) {
        if (request.method !== 'POST') { json(request, response, 405, { code: 'METHOD_NOT_ALLOWED' }); return; }
        const [, roomId, route] = aixMatch;
        const { lookup, parse, notFound, unavailable } = aixLookups[route];
        const device = requireActiveDevice(request, roomId);
        if (!isSameOriginPreviewRequest(request)) { json(request, response, 403, { code: 'INVALID_ORIGIN' }); return; }
        if (!lookup) { json(request, response, 503, { code: unavailable }); return; }
        if (!allowRequest(request, route, 60)
          || !rateLimits.take(JSON.stringify([`${route}-device`, roomId, device.deviceId]), 30).allowed) {
          json(request, response, 429, { code: 'RATE_LIMITED' }); return;
        }
        const controller = new AbortController();
        response.once('close', () => controller.abort());
        try {
          const packet = parse(JSON.parse((await readBody(request, 1024)).toString('utf8')));
          if (!packet) throw new Error('AIX_TARGET');
          requireActiveDevice(request, roomId, device.deviceId);
          const result = await lookup(packet, controller.signal);
          requireActiveDevice(request, roomId, device.deviceId);
          json(request, response, 200, result);
        } catch (error) {
          if (controller.signal.aborted) return;
          const code = error instanceof Error ? error.message : '';
          const status = code === 'UNAUTHORIZED' ? 401 : code === notFound ? 404
            : code === 'AIX_TARGET' || code === 'BODY_TOO_LARGE' || error instanceof SyntaxError ? 400 : 502;
          json(request, response, status, { code: unavailable });
        }
        return;
      }

      const previewMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/link-preview$`));
      if (previewMatch) {
        if (request.method !== 'POST') { json(request,response,405,{code:'METHOD_NOT_ALLOWED'});return; }
        const device = requireActiveDevice(request,previewMatch[1]);
        if (!isSameOriginPreviewRequest(request)) {
          json(request,response,403,{code:'INVALID_ORIGIN'});return;
        }
        if(!allowRequest(request,'link-preview',30) || !rateLimits.take(JSON.stringify(['preview-device',previewMatch[1],device.deviceId]),20).allowed) {
          json(request,response,429,{code:'RATE_LIMITED'});return;
        }
        const controller=new AbortController();response.once('close',()=>controller.abort());
        try {
          const body=JSON.parse((await readBody(request,4096)).toString('utf8'));
          if(!body || typeof body!=='object' || Object.keys(body).length!==1 || typeof body.url!=='string')throw new Error('PREVIEW_TARGET');
          requireActiveDevice(request,previewMatch[1],device.deviceId);
          const result=await linkPreview(body.url,controller.signal);
          requireActiveDevice(request,previewMatch[1],device.deviceId);
          json(request,response,200,result);
        }catch(error){
          if(controller.signal.aborted)return;
          const code=error instanceof Error?error.message:'';
          const status=code==='UNAUTHORIZED'?401:code==='PREVIEW_BUSY'?429:code==='PREVIEW_TARGET'||code==='BODY_TOO_LARGE'||error instanceof SyntaxError?400:502;
          json(request,response,status,{code:'PREVIEW_UNAVAILABLE',error:'暂时无法获取预览'});
        }
        return;
      }

      const memeMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/memes/(search|media|pack)$`));
      if (request.method === 'POST' && memeMatch) {
        const device = requireActiveDevice(request, memeMatch[1]);
        const media = memeMatch[2] === 'media';
        if (!allowRequest(request, media ? 'meme-media' : 'meme-search', media ? 240 : 30)) {
          json(request, response, 429, { error: '请求过于频繁，请稍后再试' }); return;
        }
        const controller = new AbortController();
        response.once('close', () => controller.abort());
        try {
          const body = JSON.parse((await readBody(request, 2048)).toString('utf8'));
          const owner = `${memeMatch[1]}:${device.deviceId}`;
          if (media) {
            const result = await memes.media(owner, body?.id, controller.signal);
            requireActiveDevice(request, memeMatch[1], device.deviceId);
            applySecurityHeaders(request, response);
            response.writeHead(200, { 'Content-Type': result.type, 'Content-Length': result.bytes.length, 'Cache-Control': 'no-store' });
            response.end(result.bytes);
          } else {
            const result = memeMatch[2] === 'pack' ? await memes.pack(owner, body?.id, controller.signal) : await memes.search(owner, body, controller.signal);
            requireActiveDevice(request, memeMatch[1], device.deviceId);
            json(request, response, 200, result);
          }
        } catch (error) {
          if (controller.signal.aborted) return;
          const code = error instanceof Error ? error.message : '';
          const invalid = error instanceof SyntaxError || ['MEME_INVALID_QUERY', 'BODY_TOO_LARGE'].includes(code);
          json(request, response, invalid ? 400 : code === 'MEME_NOT_FOUND' ? 404 : code === 'UNAUTHORIZED' ? 401 : 502,
            { error: invalid ? '搜索条件不正确' : code === 'MEME_NOT_FOUND' ? '图片已过期，请重新搜索' : '网络梗图暂时不可用，请稍后重试' });
        }
        return;
      }

      if (pathname==='/api/browser-access-poll' && request.method==='POST') {
        if (!allowRequest(request,'browser-access-poll',30)) { json(request,response,429,{error:'请稍后重试'}); return; }
        const body=JSON.parse((await readBody(request,40000)).toString('utf8'));
        if(!Array.isArray(body.mailboxes)||body.mailboxes.length>256) throw new Error('INVALID_BROWSER_ACCESS');
        const results=[];
        for(const m of body.mailboxes) {
          try { results.push({id:m.id,...store.browserAccess.mail(m.id,m.token,null,'list')}); }
          catch { /* A revoked or unknown capability cannot disclose another inbox. */ }
        }
        json(request,response,200,{results});return;
      }
      const accessMail = pathname.match(/^\/api\/browser-access\/([A-Za-z0-9_-]{43})(?:\/([a-f0-9-]{36}))?$/i);
      if (accessMail && ['GET','POST','DELETE','PUT'].includes(request.method)) {
        if (!allowRequest(request, 'browser-access', 90)) { json(request,response,429,{error:'请求过于频繁',code:'RATE_LIMITED'}); return; }
        try {
          const [,mailbox,id] = accessMail;
          const body = ['POST','PUT'].includes(request.method) ? JSON.parse((await readBody(request, 1050000)).toString('utf8')) : undefined;
          const action = request.method === 'GET' ? (id ? 'status' : 'list') : request.method === 'POST' ? 'create' : request.method === 'PUT' ? 'approve' : 'cancel';
          if (!id && action !== 'list') throw new Error('INVALID_BROWSER_ACCESS');
          json(request,response,200,store.browserAccess.mail(mailbox,bearerToken(request),id,action,body));
        } catch(error) { const code=publicErrorCode(error); json(request,response,code==='UNAUTHORIZED'?401:code==='ACCESS_EXPIRED'?410:400,{error:'浏览器接入请求不可用',code}); }
        return;
      }
      const spaceCapacity = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/browser-access-capacity$`));
      if (spaceCapacity && request.method === 'POST') {
        if (!allowRequest(request, 'space-access', 90)) { json(request,response,429,{error:'请求过于频繁',code:'RATE_LIMITED'}); return; }
        try {
          const body = JSON.parse((await readBody(request, 20000)).toString('utf8'));
          json(request, response, 200, await store.browserAccess.capacity(spaceCapacity[1], body));
        } catch (error) {
          const code = publicErrorCode(error);
          json(request, response, code === 'UNAUTHORIZED' ? 401 : 400, { error: '无法确认此空间的设备数量', code });
        }
        return;
      }
      const spaceAccess = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/browser-access(?:/(${ID_PATTERN}))?$`));
      if (spaceAccess && ['GET','POST','DELETE'].includes(request.method)) {
        if (!allowRequest(request, 'space-access', 90)) { json(request,response,429,{error:'请求过于频繁',code:'RATE_LIMITED'}); return; }
        try {
          const [,roomId,id] = spaceAccess;
          let result;
          if (request.method==='POST' && !id) {
            const body=JSON.parse((await readBody(request,100000)).toString('utf8'));
            if (!validatePublicBundle(body.proof?.request?.target)) throw new Error('INVALID_BROWSER_ACCESS');
            result=await store.browserAccess.create(roomId,body.proof,bearerToken(request),body.deviceName,body.capabilities);
            if (result.status==='pending') void notifyOtherDevices(roomId,body.proof.certificate.sourceDeviceId);
          } else if(request.method==='GET') {
            result=id ? store.browserAccess.status(roomId,id,bearerToken(request)) : store.browserAccess.list(roomId,requireActiveDevice(request,roomId).deviceId);
          } else if(request.method==='DELETE' && id) {
            const peer=store.authenticatedDevice(roomId,bearerToken(request));
            result=store.browserAccess.dismiss(roomId,id,peer?.deviceId,bearerToken(request));
          } else throw new Error('INVALID_BROWSER_ACCESS');
          json(request,response,200,result);
        } catch(error) { const code=publicErrorCode(error); json(request,response,code==='UNAUTHORIZED'?401:code==='ACCESS_EXPIRED'?410:409,{error:code==='DEVICE_LIMIT'?'此空间已达到三台设备上限':code==='PEER_NOT_READY'?'请等待对方完成空间建立':'空间授权请求未完成',code}); }
        return;
      }

      const ownDirectory = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/(own-directory|own-admission)$`));
      if (ownDirectory && ['GET','PUT'].includes(request.method)) {
        if (!allowRequest(request,'own-directory',900)) { response.setHeader('Retry-After','60'); json(request,response,429,{error:'请稍后同步密室目录'}); return; }
        try {
          const device = requireActiveDevice(request,ownDirectory[1]);
          if (!allowRequest(request,`own-directory:${ownDirectory[1]}:${device.deviceId}`,120)) { response.setHeader('Retry-After','60'); json(request,response,429,{error:'请稍后同步密室目录'}); return; }
          const token = bearerToken(request);
          const mailbox = ownDirectory[2] === 'own-admission' ? store.ownDeviceAdmission : store.ownSpaceDirectory;
          const result = request.method === 'GET' ? mailbox.read(ownDirectory[1],token)
            : mailbox.save(ownDirectory[1],token,JSON.parse((await readBody(request,2200000)).toString('utf8')));
          json(request,response,200,result);
        } catch (error) {
          const code = publicErrorCode(error);
          json(request,response,code === 'UNAUTHORIZED' ? 401 : code === 'DIRECTORY_CONFLICT' ? 409 : 400,{error:'本人密室目录暂不可用',code});
        }
        return;
      }
      const directory = pathname.match(/^\/api\/(?:space-directories|browser-access-catalogs)\/([A-Za-z0-9_-]{22})$/);
      if (directory && ['GET', 'PUT', 'PATCH'].includes(request.method)) {
        // Six endpoints behind one home IP can poll their two own catalogs.
        // Keep writes/recovery separately bounded so polling cannot starve them.
        const catalogRead = request.method === 'GET' && pathname.startsWith('/api/browser-access-catalogs/');
        if (!allowRequest(request, catalogRead ? 'browser-catalog-read' : 'space-directories', catalogRead ? 240 : 60)) { response.setHeader('Retry-After', '60'); json(request, response, 429, { error: '请稍后重试' }); return; }
        try {
          const token = bearerToken(request);
          const catalog = pathname.startsWith('/api/browser-access-catalogs/');
          const directoryStore = catalog ? store.browserCatalogs : store.spaceDirectories;
          let result;
          if (request.method === 'PATCH') {
            directoryStore.requireWriteCapability(directory[1], token);
            const body = JSON.parse((await readBody(request, 4300000)).toString('utf8'));
            result = directoryStore.updateExisting(directory[1], token, body);
          } else if (request.method === 'PUT') {
            if (!store.hasActiveDeviceToken(token)) throw new Error('UNAUTHORIZED');
            const body = JSON.parse((await readBody(request, catalog ? 4300000 : 2200000)).toString('utf8'));
            requireActiveDevice(request, body.roomId);
            result = directoryStore.save(directory[1], token, body);
          } else result = directoryStore.fetch(directory[1], token);
          json(request, response, 200, result);
        } catch (error) {
          const code = publicErrorCode(error);
          const status = code === 'BACKUP_UNAVAILABLE' ? 404 : code === 'UNAUTHORIZED' ? 401 : code === 'BACKUP_CONFLICT' ? 409 : code === 'BACKUP_QUOTA' ? 413 : 400;
          json(request, response, status, { error: '空间目录暂不可用', code });
        }
        return;
      }

      const backupPreference = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/backup-preference$`));
      if (backupPreference && ['GET', 'PUT'].includes(request.method)) {
        if (!allowRequest(request, 'backup-preference', 120)) {
          json(request, response, 429, { error: '请稍后重试' }); return;
        }
        try {
          requireActiveDevice(request, backupPreference[1]);
          const change = request.method === 'PUT' ? await readJson(request) : undefined;
          json(request, response, 200, store.cloudBackups.preference(backupPreference[1], bearerToken(request), change));
        } catch (error) {
          const code = publicErrorCode(error);
          if (!/^(INVALID_BACKUP|BACKUP_|UNAUTHORIZED)/.test(code) && !(error instanceof SyntaxError)) throw error;
          json(request, response, code === 'UNAUTHORIZED' ? 401 : code.includes('CONFLICT') ? 409 : 400, { code, error: '设置未保存，请重试' });
        }
        return;
      }
      const backupWrite = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/backup$`));
      const archiveWrite = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/archives/([A-Za-z0-9_-]{43})/([A-Za-z0-9_-]{43})$`));
      const backupRead = pathname.match(/^\/api\/recovery-backups\/([A-Za-z0-9_-]{22})$/);
      const archiveRead = pathname.match(/^\/api\/history-archives\/([A-Za-z0-9_-]{43})\/([A-Za-z0-9_-]{43})$/);
      const archiveBatchRead = pathname.match(/^\/api\/history-archives\/([A-Za-z0-9_-]{43})\/batch$/);
      if ((request.method === 'PUT' && (backupWrite || archiveWrite)) || (request.method === 'GET' && (backupRead || archiveRead || archiveBatchRead))) {
        if (!allowRequest(request, 'cloud-backups', 120)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '备份请求过于频繁', code: 'RATE_LIMITED' }); return;
        }
        try {
          const token = bearerToken(request);
          let result;
          if (backupWrite || archiveWrite) {
            const roomId = (backupWrite ?? archiveWrite)[1];
            requireActiveDevice(request, roomId);
            if (store.chamberInvitations.exists(roomId)) throw new Error('INVALID_BACKUP');
            const body = JSON.parse((await readBody(request, 2 * 1024 * 1024)).toString('utf8'));
            result = backupWrite ? store.cloudBackups.save(roomId, token, body)
              : store.cloudBackups.putPart(roomId, token, archiveWrite[2], archiveWrite[3], body);
          } else result = backupRead ? store.cloudBackups.fetch(backupRead[1], token)
            : archiveBatchRead ? store.cloudBackups.getParts(archiveBatchRead[1], (url.searchParams.get('parts') ?? '').split(','), token)
            : store.cloudBackups.getPart(archiveRead[1], archiveRead[2], token);
          json(request, response, 200, result);
        } catch (error) {
          const code = publicErrorCode(error);
          if (/^(INVALID_BACKUP|BACKUP_|UNAUTHORIZED)/.test(code) || error instanceof SyntaxError) {
            const status = code === 'BACKUP_UNAVAILABLE' || code === 'UNAUTHORIZED' ? 401 : code.includes('CONFLICT') ? 409 : code === 'BACKUP_QUOTA' ? 413 : 400;
            json(request, response, status, { error: status === 401 ? '备份不存在、已停用或凭据不正确' : '备份保存失败，请重试', code });
          } else throw error;
        }
        return;
      }

      if (request.method === 'GET' && pathname === '/api/health') {
        const health = await store.healthCheck();
        json(request, response, health.ok ? 200 : 503, health);
        return;
      }

      if (request.method === 'GET' && pathname === '/api/push/public-key') {
        json(request, response, 200, { enabled: pushService.enabled, publicKey: pushService.publicKey });
        return;
      }

      if (request.method === 'POST' && pathname === '/api/rooms') {
        if (!allowRequest(request, 'create-room', 20)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        const body = await readJson(request);
        if (
          !validatePublicBundle(body.creatorBundle) ||
          typeof body.accessToken !== 'string' ||
          body.accessToken.length < 32 ||
          body.accessToken.length > 512 ||
          (body.roomId !== undefined && (!body.personalBinding && !body.capabilities?.includes('room-archive-v2') || typeof body.roomId !== 'string' || !new RegExp(`^${ID_PATTERN}$`).test(body.roomId))) ||
          (body.inviteToken !== undefined && (typeof body.inviteToken !== 'string' || body.inviteToken.length < 32 || body.inviteToken.length > 512)) ||
          ((body.deviceName !== undefined || body.capabilities !== undefined) &&
            !validDeviceMetadata(body.deviceName ?? '此设备', body.capabilities ?? []))
        ) {
          json(request, response, 400, { error: 'INVALID_ROOM_REQUEST' });
          return;
        }
        if (body.personalBinding !== undefined && !await verifyPersonalDeviceBinding(body.personalBinding, body.creatorBundle)) throw new Error('INVALID_JSON');
        const room = store.createRoom(
          body.creatorBundle,
          body.accessToken,
          body.inviteToken ?? body.accessToken,
          body.deviceName ?? '此设备',
          body.capabilities ?? [],
          body.personalBinding,
          body.roomId,
        );
        json(request, response, 201, room);
        return;
      }

      const pendingDeletion = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/pending-deletion$`));
      if (request.method === 'POST' && pendingDeletion) {
        if (!allowRequest(request, 'delete-waiting-room', 30)) { json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return; }
        try {
          const catalogId = request.headers['x-catalog-id'];
          if (typeof catalogId !== 'string') throw new Error('UNAUTHORIZED');
          try { store.browserCatalogs.fetch(catalogId, bearerToken(request)); } catch { throw new Error('UNAUTHORIZED'); }
          const body = JSON.parse((await readBody(request, 4300000)).toString('utf8'));
          if (!body || body.catalog?.id !== catalogId || Object.keys(body).sort().join(',') !== 'catalog,proof') throw new Error('INVALID_JSON');
          const result = await store.deletePendingRoom(pendingDeletion[1], body.proof, body.catalog);
          await store.cleanupDeletedRooms().catch(() => console.error('Deleted room file cleanup pending'));
          json(request, response, 200, result);
        } catch (cause) {
          const code = publicErrorCode(cause);
          json(request, response, code === 'UNAUTHORIZED' ? 401 : ['ROOM_SEALED', 'BACKUP_CONFLICT'].includes(code) ? 409 : 400,
            { error: code === 'ROOM_SEALED' ? '对方已经加入，这个空间不能再销毁' : '空间未能删除，请刷新后重试', code });
        }
        return;
      }

      const roomMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})$`));
      if (request.method === 'DELETE' && roomMatch) {
        const roomId = roomMatch[1];
        if (!isUuid(roomId)) {
          json(request, response, 400, { error: 'INVALID_ROOM_ID' });
          return;
        }
        requireActiveDevice(request, roomId);
        if (!allowRequest(request, 'delete-waiting-room', 30)) {
          json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return;
        }
        const raw = (await readBody(request, 4300000)).toString('utf8');
        let body;
        try { body = raw ? JSON.parse(raw) : {}; }
        catch { throw new Error('INVALID_JSON'); }
        if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(key => key !== 'catalog')) throw new Error('INVALID_JSON');
        try {
          const result = store.deleteRoom(roomId, bearerToken(request), body.catalog);
          await store.cleanupDeletedRooms().catch(() => console.error('Deleted room file cleanup pending'));
          json(request, response, 200, result);
        } catch (cause) {
          if (cause instanceof Error && cause.message === 'BACKUP_CONFLICT') {
            json(request, response, 409, { error: '空间目录正在更新，请重试', code: 'BACKUP_CONFLICT' });
          } else throw cause;
        }
        return;
      }
      if (request.method === 'GET' && roomMatch) {
        const roomId = roomMatch[1];
        if(store.consumedChamberInvite(roomId,bearerToken(request)))throw new Error('INVITATION_CLAIMED');
        const token = bearerToken(request);
        const state = isUuid(roomId) ? store.roomState(roomId) : null;
        const authorized = state && (
          store.authenticatedDevice(roomId, token) ||
          (!state.sealedAt && store.authenticateInvite(roomId, token))
        );
        if (!authorized) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        json(request, response, 200, publicState(state));
        return;
      }

      const personalIdentityMatch = pathname.match(/^\/api\/chamber\/identities\/([A-Za-z0-9_-]{43})\/(challenge|directory)$/);
      if (personalIdentityMatch && request.method === 'POST') {
        if (!allowRequest(request, 'personal-identity', 30)) { json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return; }
        const [, identityId, action] = personalIdentityMatch, body = await readJson(request);
        if (action === 'challenge') json(request, response, 200, store.personalDirectory.challenge(identityId, body));
        else {
          if (body?.proof?.identityId !== identityId) throw new Error('UNAUTHORIZED');
          json(request, response, 200, store.personalDirectory.read(body.proof, body.signature));
        }
        return;
      }
      const personalDevicesMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/personal-devices(?:/(${ID_PATTERN}))?$`));
      if (personalDevicesMatch) {
        const [, roomId, requestId] = personalDevicesMatch;
        if (!allowRequest(request, 'personal-devices', 60)) { json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return; }
        if (request.method === 'GET' && requestId) json(request, response, 200, store.personalDevices.status(roomId, requestId, bearerToken(request)));
        else if (request.method === 'GET') {
          const member = requireActiveDevice(request, roomId);
          json(request, response, 200, store.personalDevices.list(roomId, member.deviceId));
        } else if (request.method === 'POST' && !requestId) {
          const body = await readJson(request);
          json(request, response, 200, await store.personalDevices.create(roomId, body.request, body.token));
        } else throw new Error('INVALID_JSON');
        return;
      }

      const lifecycleMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/chamber-lifecycle$`));
      if (lifecycleMatch) {
        const roomId=lifecycleMatch[1],token=bearerToken(request);
        if(!allowRequest(request,`chamber-lifecycle:${roomId}`,60)){json(request,response,429,{code:'RATE_LIMITED',error:'请稍后重试'});return;}
        let result;
        if(request.method==='GET') {store.chamberLifecycle.deviceForToken(roomId,token);result=store.chamberLifecycle.state(roomId);}
        else if(request.method==='POST') {
          const body=await readJson(request);
          if(body.action==='inspect')result=store.chamberLifecycle.inspect(roomId,body.input);
          else if(body.action==='close') {
            const deviceId=store.chamberLifecycle.deviceForToken(roomId,token);
            result=store.chamberLifecycle.close(roomId,deviceId,body.input);
            for(const socket of clientsByRoom.get(roomId)??[]) {send(socket,{type:'chamberClosed',lifecycle:result});socket.close(4403,'Room closed');}
            callService.sweep();broadcastPresence(roomId);
          } else if(body.action==='offer')result=await store.chamberLifecycle.offer(roomId,body.input);
          else if(body.action==='status')result=store.chamberLifecycle.status(roomId,token);
          else if(body.action==='propose')result=await store.chamberLifecycle.propose(roomId,token,body.input);
          else if(body.action==='cancel')result=store.chamberLifecycle.cancel(roomId,token,body.input);
          else if(body.action==='approve') {
            result=store.chamberLifecycle.approve(roomId,token,body.input);
            if(result.result) {
              const active=new Set(store.roomState(roomId).members.filter(m=>m.status==='active').map(m=>m.deviceId));
              for(const socket of clientsByRoom.get(roomId)??[])if(!active.has(socketSessions.get(socket)?.deviceId))socket.terminate();
              callService.sweep();broadcastPresence(roomId);
            }
          }
          else throw new Error('INVALID_JSON');
        } else throw new Error('INVALID_JSON');
        json(request,response,200,result);return;
      }

      const personalDirectoryMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/personal-directory$`));
      if (personalDirectoryMatch) {
        const roomId = personalDirectoryMatch[1], member = requireActiveDevice(request, roomId);
        if (!allowRequest(request, `personal-directory:${roomId}`, 60)) { json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return; }
        if (request.method === 'GET') json(request, response, 200, { revision: store.personalDirectory.revision(roomId, member.deviceId) });
        else if (request.method === 'PUT') json(request, response, 200, await store.personalDirectory.save(roomId, member.deviceId, JSON.parse((await readBody(request, 3_000_000)).toString('utf8'))));
        else throw new Error('INVALID_JSON');
        return;
      }

      const newInvitation=pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/new-invitation$`));
      if(newInvitation&&request.method==='POST'){
        const member=requireActiveDevice(request,newInvitation[1]);if(member.role!=='creator'||!member.capabilities?.includes('room-archive-v2'))throw new Error('UNAUTHORIZED');
        if(!allowRequest(request,`new-invitation:${newInvitation[1]}`,30)){json(request,response,429,{code:'RATE_LIMITED',error:'请稍后重试'});return;}
        const body=await readJson(request);const expiresAt=store.rotateNewRoomInvitation(newInvitation[1],body.previousToken,body.token);json(request,response,200,{saved:true,expiresAt});return;
      }
      const shortInviteWrite=pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/short-invites/([A-Za-z0-9_-]{22})$`));
      if(shortInviteWrite&&request.method==='PUT'){
        const member=requireActiveDevice(request,shortInviteWrite[1]);
        if(!member.capabilities?.includes('room-archive-v2'))throw new Error('UNAUTHORIZED');
        if(!allowRequest(request,`short-invite:${shortInviteWrite[1]}`,30)){json(request,response,429,{code:'RATE_LIMITED',error:'请稍后重试'});return;}
        store.shortInvites.put(shortInviteWrite[1],member.deviceId,shortInviteWrite[2],JSON.parse((await readBody(request,8192)).toString('utf8')));json(request,response,200,{saved:true});return;
      }
      const shortInviteRead=pathname.match(/^\/api\/short-invites\/([A-Za-z0-9_-]{22})$/);
      if(shortInviteRead&&request.method==='GET'){
        if(!allowRequest(request,'short-invite-read',90)){json(request,response,429,{code:'RATE_LIMITED',error:'请稍后重试'});return;}
        response.setHeader('Cache-Control','no-store');json(request,response,200,store.shortInvites.get(shortInviteRead[1]));return;
      }

      const archiveAccess = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/private-archives/([A-Za-z0-9_-]{43})/access$`));
      if(archiveAccess){
        const [,roomId,id]=archiveAccess,member=requireActiveDevice(request,roomId);
        if(request.method!=='PUT'||!member.capabilities?.includes('room-archive-v2'))throw new Error('UNAUTHORIZED');
        if(!allowRequest(request,`archive-access:${roomId}`,20)){json(request,response,429,{code:'RATE_LIMITED',error:'请稍后重试'});return;}
        const body=JSON.parse((await readBody(request,4096)).toString('utf8'));
        store.roomArchives.rotateAccess(roomId,member.deviceId,id,body.expected,body.next,body.proof);
        json(request,response,200,{saved:true});return;
      }
      const privateArchiveWrite = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/private-archives/([A-Za-z0-9_-]{43})(?:/([0-9a-f-]{36}))?$`));
      if (privateArchiveWrite) {
        const [,roomId,archiveId,objectId] = privateArchiveWrite;
        const member = requireActiveDevice(request,roomId);
        if (!member.capabilities?.includes('room-archive-v2')) throw new Error('UNAUTHORIZED');
        if (!allowRequest(request, `private-archive-write:${roomId}`, 120)) {response.setHeader('Retry-After','15');json(request,response,429,{code:'RATE_LIMITED',error:'备份稍后会继续'});return;}
        if (request.method !== 'PUT') throw new Error('INVALID_JSON');
        const body = JSON.parse((await readBody(request, objectId ? 4_300_000 : 4096)).toString('utf8'));
        if (objectId) { if(body.id!==objectId)throw new Error('INVALID_BACKUP');store.roomArchives.put(roomId,member.deviceId,archiveId,body); }
        else { if(body.descriptor?.id!==archiveId)throw new Error('INVALID_BACKUP');store.roomArchives.register(roomId,member.deviceId,body.descriptor,member.role,body.proof); }
        json(request,response,200,{saved:true});return;
      }
      const privateArchiveRead = pathname.match(/^\/api\/private-archives\/([A-Za-z0-9_-]{43})(?:\/([0-9a-f-]{36}))?$/);
      if (privateArchiveRead) {
        if(request.method!=='GET')throw new Error('INVALID_JSON');
        const [,archiveId,objectId]=privateArchiveRead;
        if(!allowRequest(request,`private-archive-read:${archiveId}`,600)){response.setHeader('Retry-After','15');json(request,response,429,{code:'RATE_LIMITED',error:'归档读取稍后会继续'});return;}
        const header=request.headers.authorization??'', token=header.startsWith('Bearer ')?header.slice(7):'';
        const value=objectId ? store.roomArchives.read(archiveId,token,objectId)
          : url.searchParams.has('after') ? store.roomArchives.list(archiveId,token,Number(url.searchParams.get('after')),Number(url.searchParams.get('end')))
          : store.roomArchives.snapshot(archiveId,token);
        response.setHeader('Cache-Control','no-store');json(request,response,200,value);return;
      }

      const chamberRestoreMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/chamber-history-recovery(?:/(${ID_PATTERN}))?$`));
      if (chamberRestoreMatch) {
        const [,roomId,requestId] = chamberRestoreMatch, member = requireActiveDevice(request,roomId);
        if (!allowRequest(request, `chamber-history-recovery:${roomId}`, 120)) { json(request,response,429,{code:'RATE_LIMITED',error:'请稍后重试'}); return; }
        if (request.method === 'GET') json(request,response,200,requestId ? url.searchParams.get('manifest') === '1' ? store.chamberHistoryRecovery.manifest(roomId,requestId,member.deviceId) : store.chamberHistoryRecovery.page(roomId,requestId,member.deviceId,Number(url.searchParams.get('after') ?? 0)) : store.chamberHistoryRecovery.list(roomId,member.deviceId));
        else if (request.method === 'POST') {
          const body = JSON.parse((await readBody(request,requestId ? 8192 : 8 * 1024 ** 2)).toString('utf8'));
          json(request,response,200,requestId ? store.chamberHistoryRecovery.release(roomId,requestId,member.deviceId,body) : store.chamberHistoryRecovery.create(roomId,member.deviceId,body));
        } else throw new Error('INVALID_JSON');
        return;
      }

      const chamberHeadsMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/chamber-history-heads$`));
      if (chamberHeadsMatch) {
        const roomId = chamberHeadsMatch[1], member = requireActiveDevice(request, roomId);
        if (!allowRequest(request, `chamber-heads:${roomId}`, 120)) { json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return; }
        if (request.method === 'PUT') json(request, response, 200, await store.chamberHistory.saveHead(roomId, member.deviceId, await readJson(request)));
        else if (request.method === 'GET') {
          const state = store.chamberInvitations.state(roomId), owner = member.role === 'creator' ? state?.creatorBinding.identity : state?.joinerBinding?.identity;
          if (!owner) throw new Error('UNAUTHORIZED');
          json(request, response, 200, store.chamberHistory.heads(roomId, owner.id, Number(url.searchParams.get('after') ?? 0)));
        } else throw new Error('INVALID_JSON');
        return;
      }

      const chamberHistoryMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/chamber-history(?:/([A-Za-z0-9_-]{1,128}))?$`));
      if (chamberHistoryMatch) {
        const roomId = chamberHistoryMatch[1], unitId = chamberHistoryMatch[2];
        const member = requireActiveDevice(request, roomId);
        if (!allowRequest(request, `chamber-history:${roomId}`, 120)) { json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return; }
        if (request.method === 'PUT' && unitId) {
          const body = JSON.parse((await readBody(request, 4_300_000)).toString('utf8'));
          if (body?.id !== unitId) throw new Error('INVALID_BACKUP');
          json(request, response, 200, await store.chamberHistory.save(roomId, member.deviceId, body)); return;
        }
        if (request.method === 'GET') {
          if (unitId) json(request, response, 200, store.chamberHistory.read(roomId, unitId));
          else {
            const state = store.chamberInvitations.state(roomId), owner = member.role === 'creator' ? state?.creatorBinding.identity : state?.joinerBinding?.identity;
            if (!owner) throw new Error('UNAUTHORIZED');
            json(request, response, 200, store.chamberHistory.list(roomId, owner.id, Number(url.searchParams.get('after') ?? 0)));
          }
          return;
        }
        throw new Error('INVALID_BACKUP');
      }

      const chamberInviteMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/chamber-invitation$`));
      if (chamberInviteMatch) {
        const roomId = chamberInviteMatch[1], token = bearerToken(request);
        if (!allowRequest(request, 'chamber-invite', 90)) { json(request, response, 429, { error: '请稍后重试', code: 'RATE_LIMITED' }); return; }
        const device = store.authenticatedDevice(roomId, token);
        if (request.method === 'GET' && device?.role === 'creator') {
          json(request, response, 200, store.chamberInvitations.state(roomId, true)); return;
        }
        if (request.method !== 'POST') throw new Error('UNAUTHORIZED');
        const body = await readJson(request);
        if (body.action === 'rotate' && device?.role === 'creator') {
          json(request, response, 200, store.rotateChamberInvitation(roomId, body.inviteToken)); return;
        }
        if (!store.authenticateInvite(roomId, token) || !store.chamberInvitations.exists(roomId)) throw new Error('UNAUTHORIZED');
        if (body.action === 'claim') {
          json(request, response, 200, store.chamberInvitations.claim(roomId, body.secret)); return;
        }
        if (body.action === 'refresh-code') {
          json(request, response, 200, store.chamberInvitations.refreshCode(roomId, body.secret, body)); return;
        }
        if (body.action === 'ready' && validatePublicBundle(body.bundle) && typeof body.proof === 'string' && body.proof.length <= 512 &&
          await verifyPersonalDeviceBinding(body.binding, body.bundle)) {
          json(request, response, 200, store.chamberInvitations.ready(roomId, body.secret, { bundle: body.bundle, proof: body.proof, binding: body.binding })); return;
        }
        throw new Error('INVALID_JSON');
      }

      const joinMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/join$`));
      if (request.method === 'POST' && joinMatch) {
        const roomId = joinMatch[1];
        if (!isUuid(roomId) || !store.authenticateInvite(roomId, bearerToken(request))) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        if (!allowRequest(request, 'join', 30)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        const body = await readJson(request);
        if (
          !validatePublicBundle(body.bundle) ||
          typeof body.proof !== 'string' || body.proof.length > 512 ||
          (body.deviceAccessToken !== undefined && (
            typeof body.deviceAccessToken !== 'string' || body.deviceAccessToken.length < 32 || body.deviceAccessToken.length > 512
          )) ||
          !validDeviceMetadata(body.deviceName ?? '此设备', body.capabilities ?? [])
        ) {
          json(request, response, 400, { error: 'INVALID_JOIN_REQUEST' });
          return;
        }
        if (store.chamberInvitations.exists(roomId) && !await verifyPersonalDeviceBinding(body.chamber?.binding, body.bundle)) throw new Error('INVALID_JSON');
        let state;
        try { state = store.joinRoom(
          roomId,
          body.bundle,
          body.proof,
          body.deviceAccessToken,
          body.deviceName ?? '此设备',
          body.capabilities ?? [],
          body.chamber,
          bearerToken(request),
        ); } catch (cause) {
          if (cause instanceof Error && cause.message === 'INVITATION_CODE_INVALID') store.chamberInvitations.recordWrongCode(roomId, body.chamber?.secret);
          throw cause;
        }
        broadcast(roomId, { type: 'membership', state: publicState(state) });
        broadcastPresence(roomId);
        json(request, response, 201, publicState(state));
        return;
      }

      const callConfigMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/call-config$`));
      if (callConfigMatch && request.method === 'GET') {
        const roomId = callConfigMatch[1];
        requireActiveDevice(request, roomId);
        if (!allowRequest(request, `call-config:${roomId}`, 30)) {
          json(request, response, 429, { error: '通话请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        json(request, response, 200, { ...callIceConfiguration(options), callIdentities: callIdentitiesForRoom(roomId) });
        return;
      }

      const deviceLinksMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/device-links$`));
      if (deviceLinksMatch && (request.method === 'GET' || request.method === 'POST')) {
        const roomId = deviceLinksMatch[1];
        const device = store.authenticatedDevice(roomId, bearerToken(request));
        if (!device) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        if (request.method === 'GET') {
          json(request, response, 200, {
            links: store.deviceLinksForRoom(roomId, device.deviceId),
            state: publicState(store.roomState(roomId)),
          });
          return;
        }
        if (!allowRequest(request, `device-link:${roomId}`, 12)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        const body = await readJson(request);
        if (
          !isUuid(body.linkId) ||
          body.authorizerId !== device.deviceId ||
          typeof body.secret !== 'string' || body.secret.length < 32 || body.secret.length > 512 ||
          typeof body.expiresAt !== 'string'
        ) {
          json(request, response, 400, { error: 'INVALID_DEVICE_LINK' });
          return;
        }
        requireActiveDevice(request, roomId, device.deviceId);
        json(request, response, 201, store.createDeviceLink(
          roomId,
          device.deviceId,
          body.linkId,
          body.secret,
          body.expiresAt,
        ));
        return;
      }

      const claimDeviceLinkMatch = pathname.match(new RegExp(`^/api/device-links/(${ID_PATTERN})/claim$`));
      if (request.method === 'POST' && claimDeviceLinkMatch) {
        if (!allowRequest(request, 'claim-device-link', 20)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        const body = await readJson(request);
        if (
          typeof body.secret !== 'string' || body.secret.length < 32 || body.secret.length > 512 ||
          !validatePublicBundle(body.bundle) ||
          !body.bundle.mlsKeyPackage ||
          typeof body.deviceAccessToken !== 'string' || body.deviceAccessToken.length < 32 || body.deviceAccessToken.length > 512 ||
          !validDeviceMetadata(body.deviceName, body.capabilities ?? []) ||
          (body.candidateProof !== undefined && (typeof body.candidateProof !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(body.candidateProof)))
        ) {
          json(request, response, 400, { error: 'INVALID_DEVICE_LINK' });
          return;
        }
        const claimed = store.claimDeviceLink(
          claimDeviceLinkMatch[1],
          body.secret,
          body.bundle,
          body.deviceAccessToken,
          body.deviceName.trim(),
          body.capabilities ?? [],
          body.candidateProof,
        );
        broadcast(claimed.link.roomId, { type: 'membership', state: publicState(claimed.state) });
        broadcastPresence(claimed.link.roomId);
        json(request, response, 201, { link: claimed.link, state: publicState(claimed.state) });
        return;
      }

      const repairLinksMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/repair-links$`));
      if (repairLinksMatch && request.method === 'POST') {
        const roomId = repairLinksMatch[1];
        const device = store.authenticatedDevice(roomId, bearerToken(request));
        if (!device) { json(request, response, 401, { error: 'UNAUTHORIZED' }); return; }
        const body = await readJson(request);
        if (!isUuid(body.linkId) || body.initiatorId && body.initiatorId !== device.deviceId || !isUuid(body.sourceDeviceId) ||
          typeof body.secret !== 'string' || body.secret.length < 32 || body.secret.length > 512 || typeof body.expiresAt !== 'string') {
          json(request, response, 400, { error: 'INVALID_REPAIR_LINK' }); return;
        }
        requireActiveDevice(request, roomId, device.deviceId);
        json(request, response, 201, store.createRepairLink(roomId, device.deviceId, body.sourceDeviceId, body.linkId, body.secret, body.expiresAt));
        return;
      }
      const claimRepairLinkMatch = pathname.match(new RegExp(`^/api/repair-links/(${ID_PATTERN})/claim$`));
      if (request.method === 'POST' && claimRepairLinkMatch) {
        const body = await readJson(request);
        if (body.candidateProof!==undefined&&(typeof body.candidateProof!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(body.candidateProof)))throw new Error('INVALID_REPAIR_LINK');
        if (typeof body.secret !== 'string' || body.secret.length < 32 || body.secret.length > 512 || !validatePublicBundle(body.bundle) || !body.bundle.mlsKeyPackage || typeof body.deviceAccessToken !== 'string' || body.deviceAccessToken.length < 32 || !validDeviceMetadata(body.deviceName, body.capabilities ?? [])) {
          json(request, response, 400, { error: 'INVALID_REPAIR_LINK' }); return;
        }
        const claimed = store.claimRepairLink(claimRepairLinkMatch[1], body.secret, body.bundle, body.deviceAccessToken, body.deviceName.trim(), body.capabilities ?? [], body.candidateProof);
        broadcast(claimed.link.roomId, { type: 'membership', state: publicState(claimed.state) });
        broadcastPresence(claimed.link.roomId);
        json(request, response, 201, { link: claimed.link, state: publicState(claimed.state) });
        return;
      }
      const repairLinkStatusMatch = pathname.match(new RegExp(`^/api/repair-links/(${ID_PATTERN})/status$`));
      if (request.method === 'POST' && repairLinkStatusMatch) {
        const body = await readJson(request);
        const result = store.repairLinkStatus(repairLinkStatusMatch[1], body.secret);
        if (result.link.usedAt && (!result.link.claimedDeviceId || !store.authenticatedDevice(result.link.roomId, bearerToken(request), result.link.claimedDeviceId))) { json(request, response, 401, { error: 'UNAUTHORIZED' }); return; }
        json(request, response, 200, { link: result.link, state: publicState(result.state) });
        return;
      }

      const deviceLinkStatusMatch = pathname.match(new RegExp(`^/api/device-links/(${ID_PATTERN})/status$`));
      if (request.method === 'POST' && deviceLinkStatusMatch) {
        const body = await readJson(request);
        const result = store.deviceLinkStatus(deviceLinkStatusMatch[1], body.secret);
        if (
          result.link.usedAt &&
          (!result.link.claimedDeviceId || !store.authenticatedDevice(
            result.link.roomId,
            bearerToken(request),
            result.link.claimedDeviceId,
          ))
        ) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        json(request, response, 200, { link: result.link, state: publicState(result.state) });
        return;
      }

      const preparationMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/preparation$`));
      if (request.method === 'POST' && preparationMatch) {
        if (!allowRequest(request, 'preparation', 60)) { json(request, response, 429, { error: 'RATE_LIMITED' }); return; }
        const roomId = preparationMatch[1], device = requireActiveDevice(request, roomId);
        const body = await readJson(request);
        if (typeof body.saved !== 'boolean') { json(request, response, 400, { error: 'INVALID_REQUEST' }); return; }
        store.saveRecoveryPreparation(roomId, device.deviceId, body.saved);
        broadcast(roomId, { type: 'membership', state: publicState(store.roomState(roomId)) });
        json(request, response, 200, { ok: true }); return;
      }
      const invitationProgressMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/invitation-progress$`));
      if (request.method === 'POST' && invitationProgressMatch) {
        if (!allowRequest(request, 'invitation-progress', 60)) { json(request, response, 429, { error: 'RATE_LIMITED' }); return; }
        const roomId = invitationProgressMatch[1], state = store.roomState(roomId);
        if (!state || state.sealedAt || !store.authenticateInvite(roomId, bearerToken(request))) throw new Error('UNAUTHORIZED');
        const body = await readJson(request);
        if (!['opened', 'setting'].includes(body.stage)) { json(request, response, 400, { error: 'INVALID_REQUEST' }); return; }
        store.saveInvitationProgress(roomId, body.stage);
        broadcast(roomId, { type: 'membership', state: publicState(store.roomState(roomId)) });
        json(request, response, 200, { ok: true }); return;
      }

      const jointCatchUp = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/joint-recovery/(${ID_PATTERN})/catch-up$`));
      if (request.method === 'GET' && jointCatchUp) {
        if (!allowRequest(request, 'joint-catch-up', 120)) { json(request, response, 429, { error: 'RATE_LIMITED' }); return; }
        const device = requireActiveDevice(request, jointCatchUp[1]);
        json(request, response, 200, { messages: store.jointRecovery.catchUp(jointCatchUp[1], jointCatchUp[2], device.deviceId, Number(url.searchParams.get('after'))) }); return;
      }

      const jointMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/joint-recovery(?:/(${ID_PATTERN}))?$`));
      if (jointMatch) {
        if(store.chamberInvitations.exists(jointMatch[1]))throw new Error('PERSONAL_IDENTITY_REQUIRED');
        if (!allowRequest(request, 'joint-recovery', 120)) {
          json(request, response, 429, { error: '恢复请求过于频繁', code: 'RATE_LIMITED' }); return;
        }
        const [, roomId, requestId] = jointMatch;
        const capability = bearerToken(request);
        let result;
        if (request.method === 'GET' && requestId) result = store.jointRecovery.status(roomId, requestId, capability);
        else if (request.method === 'POST') {
          const body = await readJson(request);
          if (!requestId && body.offer?.roomId === roomId) result = await store.jointRecovery.create(body.offer, capability);
          else if (requestId && body.action === 'participate') result = await store.jointRecovery.participate(roomId, requestId, capability, body.offer);
          else if (requestId && body.action === 'propose') result = await store.jointRecovery.propose(roomId, requestId, capability, body.proposal);
          else if (requestId && body.action === 'cancel') result = await store.jointRecovery.cancel(roomId, requestId, capability, body.approval);
          else if (requestId && body.action === 'approve') result = await store.jointRecovery.approve(roomId, requestId, capability, body.approval);
        }
        if (!result) { json(request, response, 400, { error: '恢复请求格式不正确' }); return; }
        if (result.result) {
          // Every old token was revoked atomically. Never let an existing socket
          // retain a stale in-memory authentication after the quorum reset.
          const active = new Set(result.state.members.filter(member => member.status === 'active').map(member => member.deviceId));
          for (const socket of clientsByRoom.get(roomId) ?? []) if (!active.has(socketSessions.get(socket)?.deviceId)) socket.terminate();
          callService.sweep(); broadcastPresence(roomId);
        }
        json(request, response, 200, result); return;
      }

      const recoveryMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/recovery$`));
      if (recoveryMatch && request.method === 'POST') {
        const roomId = recoveryMatch[1];
        if (!allowRequest(request, 'recover-device', 10)) {
          json(request, response, 429, { error: '恢复请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        const body = await readJson(request);
        const proof = body.request;
        const source = validateRecoveryRequestShape(proof, roomId) && store.getMember(roomId, proof.sourceDeviceId);
        if (!source || !validCapabilities(body.capabilities) || typeof body.deviceName !== 'string' ||
          !body.deviceName.trim() || body.deviceName.length > 80 || !(await verifyEnvelopeSignature(proof, source.signingKey))) {
          json(request, response, 400, { error: '恢复凭证验证失败', code: 'INVALID_RECOVERY_REQUEST' });
          return;
        }
        const state = store.createRecoveryRequest(roomId, proof, body.accessToken, body.deviceName.trim(), body.capabilities);
        callService.sweep();
        // Fence old sockets before broadcasting the pending replacement. Every
        // subsequent write is checked again at the durable store boundary.
        for (const socket of clientsByRoom.get(roomId) ?? []) {
          if (socketSessions.get(socket)?.deviceId === proof.sourceDeviceId) socket.terminate();
        }
        broadcast(roomId, { type: 'membership', state: publicState(state) });
        broadcastPresence(roomId);
        json(request, response, 200, { state: publicState(state) });
        return;
      }
      const recoveryStatusMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/recovery/(${ID_PATTERN})$`));
      if (recoveryStatusMatch && request.method === 'GET') {
        const [, roomId, requestId] = recoveryStatusMatch;
        json(request, response, 200, { state: publicState(store.recoveryStatus(roomId, requestId, bearerToken(request))) });
        return;
      }

      const windowSyncMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/window-sync$`));
      if (windowSyncMatch && request.method === 'GET') {
        const roomId = windowSyncMatch[1];
        const device = store.authenticatedDevice(roomId, bearerToken(request));
        if (!device) { json(request, response, 401, { error: 'UNAUTHORIZED' }); return; }
        const after = Number(url.searchParams.get('after') ?? 0);
        if (!Number.isSafeInteger(after) || after < 0) throw new Error('INVALID_MESSAGE');
        const bytePages = url.searchParams.get('syncProtocol') === 'byte-pages-v1';
        const page = store.messagePage(roomId, after, device.deviceId, bytePages ? 1024 ** 2 : SOCKET_LIMITS.outputPerSocket - 256);
        if (!bytePages && page.hasMore && page.messages.length < 500) {
          json(request, response, 409, { error: '积压消息超过旧版同步容量，请刷新页面', code: 'SYNC_UPGRADE_REQUIRED' }); return;
        }
        json(request, response, 200, bytePages ? page : { messages: page.messages });
        return;
      }

      const mlsEventsMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/mls-events$`));
      if (mlsEventsMatch && request.method === 'PUT') {
        if (!allowWrite(request, response, 'mls-events')) return;
        const roomId = mlsEventsMatch[1];
        const device = store.authenticatedDevice(roomId, bearerToken(request));
        if (!device) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        if (!allowWrite(request, response, 'mls-events', roomId, device.deviceId)) return;
        const body = await readJson(request);
        const envelope = body.event;
        if (
          !validateMlsMembershipShape(envelope, roomId) ||
          envelope.senderId !== device.deviceId ||
          !(await verifyEnvelopeSignature(envelope, device.signingKey)) ||
          mlsPublicMessageEpoch(envelope.commit) !== envelope.previousEventSeq - (store.roomState(roomId).mlsEpochOffset ?? 0) + 1
        ) {
          json(request, response, 400, { error: 'INVALID_MLS_EVENT' });
          return;
        }
        requireActiveDevice(request, roomId, device.deviceId);
        if (envelope.personalAccess) await store.personalDevices.verifyAuthorization(roomId, envelope);
        const storedEvent = store.saveMlsEvent(roomId, envelope);
        const state = publicState(store.roomState(roomId));
        if (!storedEvent.duplicate) {
          broadcast(roomId, { type: 'membership', state });
          broadcastPresence(roomId);
        }
        json(request, response, 200, { event: storedEvent, state });
        return;
      }

      const unreadMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/unread/(${ID_PATTERN})$`));
      if (unreadMatch && (request.method === 'GET' || request.method === 'POST')) {
        const [, roomId, deviceId] = unreadMatch;
        if (!allowRequest(request, `unread:${request.method}`, 240)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        if (request.method === 'GET' && url.searchParams.has('positionsAfter')) {
          requireActiveDevice(request, roomId, deviceId);
          const after = Number(url.searchParams.get('positionsAfter'));
          if (!Number.isSafeInteger(after) || after < 0) throw new Error('INVALID_UNREAD_OBSERVER');
          json(request, response, 200, { positions: store.unreadPositions(roomId, deviceId, after) });
          return;
        }
        if (request.method === 'GET') {
          // This route deliberately does not accept a normal device credential.
          json(request, response, 200, store.unreadCount(roomId, deviceId, bearerToken(request)));
          return;
        }
        requireActiveDevice(request, roomId, deviceId);
        const body = await readJson(request);
        if (!body || typeof body !== 'object' || Array.isArray(body) ||
          Object.keys(body).some((key) => key !== 'token' && key !== 'readSeq') ||
          (body.token === undefined && body.readSeq === undefined)) throw new Error('INVALID_UNREAD_OBSERVER');
        // Recheck after reading a potentially slow body: recovery can revoke
        // the device while the request is still arriving.
        requireActiveDevice(request, roomId, deviceId);
        json(request, response, 200, store.saveUnreadObserver(roomId, deviceId, body));
        return;
      }

      const pushMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/push/(${ID_PATTERN})$`));
      if (pushMatch && ['GET', 'PUT', 'DELETE'].includes(request.method)) {
        if (request.method === 'DELETE' && !allowWrite(request, response, 'push-delete')) return;
        const [, roomId, deviceId] = pushMatch;
        if (!store.authenticatedDevice(roomId, bearerToken(request), deviceId)) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        const member = store.getMember(roomId, deviceId);
        if (!member) {
          json(request, response, 404, { error: 'MEMBER_NOT_FOUND' });
          return;
        }
        if (request.method === 'GET') {
          requireActiveDevice(request, roomId, deviceId);
          json(request, response, 200, store.pushSubscriptionStatus(roomId, deviceId));
          return;
        }
        if (request.method === 'DELETE' && !allowWrite(request, response, 'push-delete', roomId, deviceId)) return;
        const body = await readJson(request);
        if (request.method === 'DELETE') {
          const endpoint = typeof body.authorization?.endpoint === 'string' ? body.authorization.endpoint : '';
          if (
            !validatePushAuthorization(body.authorization, roomId, deviceId, 'unsubscribe', endpoint) ||
            !(await verifyEnvelopeSignature(body.authorization, member.signingKey))
          ) {
            json(request, response, 400, { error: 'INVALID_PUSH_AUTHORIZATION' });
            return;
          }
          requireActiveDevice(request, roomId, deviceId);
          store.deletePushSubscription(roomId, deviceId);
          json(request, response, 200, { removed: true });
          return;
        }
        if (!pushService.enabled) {
          json(request, response, 503, { error: '后台通知尚未配置', code: 'PUSH_UNAVAILABLE' });
          return;
        }
        if (!allowRequest(request, `push:${roomId}`, 12)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        if (
          !validatePushSubscription(body.subscription, { allowedHosts: pushService.allowedHosts }) ||
          !validatePushAuthorization(
            body.authorization,
            roomId,
            deviceId,
            'subscribe',
            body.subscription?.endpoint,
          ) ||
          !(await verifyEnvelopeSignature(body.authorization, member.signingKey))
        ) {
          json(request, response, 400, { error: 'INVALID_PUSH_SUBSCRIPTION' });
          return;
        }
        requireActiveDevice(request, roomId, deviceId);
        json(request, response, 200, store.savePushSubscription(roomId, deviceId, body.subscription));
        return;
      }

      const mlsWelcomeMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/mls-welcome$`));
      if (request.method === 'PUT' && mlsWelcomeMatch) {
        if (!allowWrite(request, response, 'mls-welcome')) return;
        const roomId = mlsWelcomeMatch[1];
        const authenticated = store.authenticatedDevice(roomId, bearerToken(request));
        if (!authenticated) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        if (!allowWrite(request, response, 'mls-welcome', roomId, authenticated.deviceId)) return;
        const body = await readJson(request);
        const envelope = body.welcome;
        if (store.roomState(roomId)?.protocol !== 'mls-rfc9420') {
          json(request, response, 409, { error: 'PROTOCOL_MISMATCH' });
          return;
        }
        const sender = validateMlsWelcomeShape(envelope, roomId) && store.getMember(roomId, envelope.senderId);
        const recipient = validateMlsWelcomeShape(envelope, roomId) && store.getMember(roomId, envelope.recipientId);
        if (
          !sender || sender.role !== 'creator' ||
          sender.deviceId !== authenticated.deviceId ||
          !recipient || recipient.role !== 'joiner' ||
          !(await verifyEnvelopeSignature(envelope, sender.signingKey))
        ) {
          json(request, response, 400, { error: 'INVALID_MLS_WELCOME' });
          return;
        }
        requireActiveDevice(request, roomId, authenticated.deviceId);
        const state = store.saveMlsWelcome(roomId, envelope);
        broadcast(roomId, { type: 'membership', state: publicState(state) });
        broadcastPresence(roomId);
        json(request, response, 200, publicState(state));
        return;
      }

      const reserveBlobMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/blobs$`));
      if (request.method === 'POST' && reserveBlobMatch) {
        const roomId = reserveBlobMatch[1];
        if (!store.authenticatedDevice(roomId, bearerToken(request))) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        if (!allowRequest(request, `blob:${roomId}`, 30)) {
          response.setHeader('Retry-After', '60');
          json(request, response, 429, { error: '请求过于频繁', code: 'RATE_LIMITED' });
          return;
        }
        const body = await readJson(request);
        if (
          !isUuid(body.blobId) ||
          !Number.isInteger(body.chunkCount) ||
          body.chunkCount < 1 ||
          body.chunkCount > 1024 ||
          !Number.isSafeInteger(body.encryptedSize) ||
          body.encryptedSize < 17 ||
          body.encryptedSize > MAX_BLOB_BYTES
        ) {
          json(request, response, 400, { error: 'INVALID_BLOB_REQUEST' });
          return;
        }
        const actor = requireActiveDevice(request, roomId);
        faultStage = 'upload.reserve';
        const blob = store.createBlob(roomId, body.blobId, body.chunkCount, body.encryptedSize, actor.deviceId);
        json(request, response, 201, blob);
        return;
      }

      const transferMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/blobs/(${ID_PATTERN})/transfer(?:/(complete|done|chunks/(\\d+)))?$`));
      if (transferMatch) {
        const [, roomId, blobId, action, rawIndex] = transferMatch;
        if (request.method === 'POST' && !action) {
          if (!allowWrite(request, response, 'blob-transfer')) return;
          const actor = requireActiveDevice(request, roomId);
          if (!allowRequest(request, `blob-transfer:${roomId}:${actor.deviceId}`, 20)) { json(request,response,429,{error:'RATE_LIMITED'}); return; }
          const body = await readJson(request);
          if (!body || Object.keys(body).some(key => key !== 'direction') || !['upload','download'].includes(body.direction)) { json(request,response,400,{error:'INVALID_TRANSFER'}); return; }
          const grant = blobTransfers.issue({ roomId, blobId, deviceId: actor.deviceId, direction: body.direction });
          json(request,response,201,grant); return;
        }
        const token = /^Transfer ([A-Za-z0-9_-]{43})$/.exec(request.headers.authorization ?? '')?.[1];
        const direction = request.method === 'PUT' || action === 'complete' ? 'upload' : request.headers['x-transfer-direction'];
        if (!token || !['upload','download'].includes(direction)) { json(request,response,401,{error:'UNAUTHORIZED'}); return; }
        const grant = blobTransfers.read(token,roomId,blobId,direction);
        if (request.method === 'POST' && action === 'done') {
          if(!allowWrite(request,response,'blob-transfer-done',roomId,grant.deviceId))return;
          blobTransfers.revoke(token);json(request,response,200,{ok:true});return;
        }
        if (request.method === 'DELETE' && !action) { blobTransfers.revoke(token); json(request,response,200,{ok:true}); return; }
        if (!action && request.method === 'GET') { json(request,response,200,store.blobStatus(roomId,blobId)); return; }
        if (action === 'complete' && request.method === 'POST') {
          if (!allowWrite(request,response,'blob-complete',roomId,grant.deviceId)) return;
          faultStage = 'upload.complete';
          const completed = await store.completeBlob(roomId,blobId,grant.deviceId);
          blobTransfers.read(token,roomId,blobId,'upload'); json(request,response,200,completed); return;
        }
        if (rawIndex !== undefined && ['GET','PUT'].includes(request.method)) {
          const index = Number(rawIndex);
          if (!Number.isSafeInteger(index) || index < 0 || index >= store.blobStatus(roomId,blobId).chunkCount) { json(request,response,400,{error:'INVALID_CHUNK_INDEX'}); return; }
          if (request.method === 'PUT') {
            if (!allowWrite(request,response,'blob-transfer-chunk',roomId,grant.deviceId)) return;
            faultStage = 'upload.write';
            const bytes = await readBody(request,MAX_CHUNK_BYTES);
            blobTransfers.read(token,roomId,blobId,'upload');
            await store.putBlobChunk(roomId,blobId,index,bytes,grant.deviceId);
            json(request,response,200,{stored:true,index}); return;
          }
          if (direction !== 'download') { json(request,response,401,{error:'UNAUTHORIZED'}); return; }
          const bytes = await store.getBlobChunk(roomId,blobId,index);
          blobTransfers.read(token,roomId,blobId,'download');
          applySecurityHeaders(request,response);
          response.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store'});
          response.end(bytes); return;
        }
        json(request,response,405,{error:'METHOD_NOT_ALLOWED'}); return;
      }

      const blobStatusMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/blobs/(${ID_PATTERN})$`));
      if (request.method === 'GET' && blobStatusMatch) {
        const [, roomId, blobId] = blobStatusMatch;
        if (!store.authenticatedDevice(roomId, bearerToken(request))) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        json(request, response, 200, store.blobStatus(roomId, blobId));
        return;
      }

      const blobChunkMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/blobs/(${ID_PATTERN})/chunks/(\\d+)$`));
      if (blobChunkMatch && (request.method === 'PUT' || request.method === 'GET')) {
        const [, roomId, blobId, rawIndex] = blobChunkMatch;
        if (!store.authenticatedDevice(roomId, bearerToken(request))) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        const index = Number(rawIndex);
        if (!Number.isSafeInteger(index) || index < 0) {
          json(request, response, 400, { error: 'INVALID_CHUNK_INDEX' });
          return;
        }
        if (request.method === 'PUT') {
          if (!allowRequest(request, `chunk-write:${roomId}`, 600)) {
            response.setHeader('Retry-After', '60');
            json(request, response, 429, { error: '图片分块请求过于频繁', code: 'RATE_LIMITED' });
            return;
          }
          const bytes = await readBody(request, MAX_CHUNK_BYTES);
          const actor = requireActiveDevice(request, roomId);
          faultStage = 'upload.write';
          await store.putBlobChunk(roomId, blobId, index, bytes, actor.deviceId);
          json(request, response, 200, { stored: true, index });
        } else {
          const bytes = await store.getBlobChunk(roomId, blobId, index);
          requireActiveDevice(request, roomId);
          applySecurityHeaders(request, response);
          response.writeHead(200, {
            'Content-Type': 'application/octet-stream',
            'Content-Length': bytes.length,
            'Cache-Control': 'private, max-age=31536000, immutable',
          });
          response.end(bytes);
        }
        return;
      }

      const completeBlobMatch = pathname.match(new RegExp(`^/api/rooms/(${ID_PATTERN})/blobs/(${ID_PATTERN})/complete$`));
      if (request.method === 'POST' && completeBlobMatch) {
        if (!allowWrite(request, response, 'blob-complete')) return;
        const [, roomId, blobId] = completeBlobMatch;
        if (!store.authenticatedDevice(roomId, bearerToken(request))) {
          json(request, response, 401, { error: 'UNAUTHORIZED' });
          return;
        }
        const actor = requireActiveDevice(request, roomId);
        if (!allowWrite(request, response, 'blob-complete', roomId, actor.deviceId)) return;
        faultStage = 'upload.complete';
        const completed = await store.completeBlob(roomId, blobId, actor.deviceId);
        json(request, response, 200, completed);
        return;
      }

      if (pathname.startsWith('/api/')) {
        json(request, response, 404, { error: 'NOT_FOUND' });
        return;
      }

      const relative = pathname === '/' ? 'index.html' : pathname.slice(1);
      let target = path.resolve(staticDir, relative);
      if (!target.startsWith(`${staticDir}${path.sep}`) && target !== path.join(staticDir, 'index.html')) {
        json(request, response, 404, { error: 'NOT_FOUND' });
        return;
      }
      let bytes;
      try {
        const info = await stat(target);
        if (info.isDirectory()) target = path.join(target, 'index.html');
        bytes = await readFile(target);
      } catch (error) {
        if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
        if (/^\/(assets|space-avatars)(?:\/|$)/.test(pathname) || path.extname(pathname)) {
          json(request, response, 404, { error: 'NOT_FOUND' });
          return;
        }
        target = path.join(staticDir, 'index.html');
        bytes = await readFile(target);
      }
      const isApp = target === path.join(staticDir, 'index.html');
      applySecurityHeaders(request, response, isApp ? publicPixel?.collector : null, isApp,
        target === path.join(staticDir, 'sw.js'), isApp && Boolean(lookupXPost || lookupYouTube));
      response.writeHead(200, {
        'Content-Type': MIME_TYPES.get(path.extname(target)) ?? 'application/octet-stream',
        'Cache-Control': ['index.html', 'sw.js', 'manifest.webmanifest', 'release.json'].includes(path.basename(target))
          ? 'no-cache'
          : 'public, max-age=31536000, immutable',
      });
      response.end(bytes);
    } catch (error) {
      const [status, message, code] = normalizeError(error);
      const faultId = faultStage && faults?.server(faultStage,error,request.headers['x-client-release']);
      if (faultId) response.setHeader('X-Fault-Id',faultId);
      if (status === 500 && !faultStage) console.error('Request failed:', code);
      json(request, response, status, { error: message, code: faultStage && status === 500 ? 'INTERNAL_ERROR' : code });
    }
  });

  const connectionsBySource = new Map();
  const maxConnectionsPerSource = numericOption(options.maxConnectionsPerSource, 32);
  const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: MAX_JSON_BYTES });
  httpServer.on('upgrade', (request, socket, head) => {
    let url;
    try {
      url = new URL(request.url ?? '/', 'http://localhost');
    } catch {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
      return;
    }
    const origin = request.headers.origin;
    const expectedHost = request.headers.host;
    const originAllowed = !origin || (() => {
      try {
        return new URL(origin).host === expectedHost;
      } catch {
        return false;
      }
    })();
    const source = clientAddress(request);
    if (request.headers.host === new URL(adminOrigin).host || url.pathname !== '/ws' || !originAllowed ||
        webSocketServer.clients.size >= maxConnectionsTotal || (connectionsBySource.get(source) ?? 0) >= maxConnectionsPerSource) {
      socket.destroy();
      return;
    }
    webSocketServer.handleUpgrade(request, socket, head, ws => {
      connectionsBySource.set(source, (connectionsBySource.get(source) ?? 0) + 1);
      ws.once('close', () => {
        const remaining = connectionsBySource.get(source) - 1;
        if (remaining > 0) connectionsBySource.set(source, remaining);
        else connectionsBySource.delete(source);
      });
      webSocketServer.emit('connection', ws, request);
    });
  });

  webSocketServer.on('connection', (socket) => {
    let session = null;
    let processing = Promise.resolve();
    let frameWindowStartedAt = Date.now();
    let frameCount = 0;
    socket.isAlive = true;
    socket.on('pong', () => {
      socket.isAlive = true;
      if (socket.readyState === WebSocket.OPEN) recordChatPresence(session, 30_000);
    });
    const authTimeout = setTimeout(() => socket.close(4401, 'Authentication required'), 5000);

    socket.on('message', (raw) => {
      const now = Date.now();
      if (now - frameWindowStartedAt >= 60_000) {
        frameWindowStartedAt = now;
        frameCount = 0;
      }
      frameCount += 1;
      if (frameCount > 300) {
        socket.close(4429, 'Rate limit exceeded');
        return;
      }
      const releaseInput = transportBudget.reserveInput(socket, raw.length);
      if (!releaseInput) { closeOverloaded(socket, true); return; }
      processing = processing.then(async () => {
        if (socket.readyState !== WebSocket.OPEN) return;
        let rejectedClientMsgId, persistingMessage = false;
        try {
          const message = JSON.parse(raw.toString());
          if (message.type === 'send' && isUuid(message.envelope?.clientMsgId)) rejectedClientMsgId = message.envelope.clientMsgId;
          if (!session) {
            const hasValidCapabilities = message.type === 'auth' &&
              (message.capabilities === undefined || validCapabilities(message.capabilities));
            const device = message.type === 'auth' && isUuid(message.roomId) && isUuid(message.deviceId) && hasValidCapabilities
              ? store.authenticatedDevice(message.roomId, message.accessToken, message.deviceId)
              : null;
            if (!device) {
              socket.close(4401, 'Authentication failed');
              return;
            }
            if (message.callIdentity !== undefined) {
              if (!callIdentityMatchesDevice(message.callIdentity, message.roomId, device) ||
                  !(await verifyEnvelopeSignature(message.callIdentity, device.signingKey))) {
                socket.close(4401, 'Invalid call identity');
                return;
              }
              // Signature verification yields: a device may be revoked/replaced
              // or its transport closed before its attestation is registered.
              const current = store.authenticatedDevice(message.roomId, message.accessToken, message.deviceId);
              if (socket.readyState !== WebSocket.OPEN || !current ||
                  !callIdentityMatchesDevice(message.callIdentity, message.roomId, current)) {
                socket.close(4401, 'Authentication failed');
                return;
              }
            }
            if (store.roomState(message.roomId).messageWindow?.enabled && !message.capabilities?.includes('message-window-v1')) {
              send(socket, { type: 'error', code: 'MESSAGE_WINDOW_UPGRADE_REQUIRED', message: '此会话已启用新版消息同步，请刷新页面后重新连接' });
              socket.close(4403, 'Client upgrade required'); return;
            }
            clearTimeout(authTimeout);
            const offeredCapabilities = Array.isArray(message.capabilities) ? message.capabilities : null;
            const capabilitiesChanged = offeredCapabilities !== null &&
              JSON.stringify(device.capabilities ?? []) !== JSON.stringify([...new Set(offeredCapabilities)]);
            if (capabilitiesChanged) store.updateMemberCapabilities(message.roomId, device.deviceId, offeredCapabilities);
            session = { release: clientVersion(message.release), bytePages: message.syncProtocol === 'byte-pages-v1', roomId: message.roomId, deviceId: device.deviceId, role: device.role, view: 'away',
              ...(isUuid(message.callPageKey) ? { callPageKey: message.callPageKey } : {}),
              ...(message.callIdentity ? { callIdentity: message.callIdentity } : {}) };
            if ((clientsByRoom.get(session.roomId)?.size ?? 0) >= maxConnectionsPerRoom) {
              socket.close(4429, 'Room connection limit exceeded');
              return;
            }
            registerSocket(session, socket);
            // Keep an in-flight call alive across a short WebSocket transport
            // flap for the same authenticated device and page.
            const state = store.roomState(session.roomId);
            send(socket, { type: 'ready', state: publicState(state) });
            callService.rebind(socket, session);
            sendSync(socket, session, Number.isSafeInteger(message.afterSeq) && message.afterSeq >= 0 ? message.afterSeq : 0);
            sendReceiptSync(socket, session, Number.isSafeInteger(message.afterReceiptSeq) && message.afterReceiptSeq >= 0 ? message.afterReceiptSeq : 0);
            send(socket, presenceFrame(session.roomId));
            if (capabilitiesChanged) broadcast(session.roomId, { type: 'membership', state: publicState(state) });
            return;
          }

          if (store.getMember(session.roomId, session.deviceId)?.status !== 'active' || store.deviceRecoveryPending(session.roomId, session.deviceId)) {
            socket.close(4403, 'Device no longer active');
            return;
          }

          if (message.type === 'call') {
            await callService.handle(socket, session, message);
            return;
          }

          if (message.type === 'ping') {
            send(socket, { type: 'pong', at: Date.now() });
            return;
          }

          if (message.type === 'presence') {
            if (!validPresenceFrame(message)) {
              send(socket, { type: 'error', code: 'INVALID_PRESENCE', message: '聊天页面状态格式不正确' });
              return;
            }
            if (session.view !== message.view) {
              recordChatPresence(session);
              session.view = message.view;
              recordChatPresence(session);
              broadcastPresence(session.roomId);
            }
            return;
          }

          if (message.type === 'sync') {
            sendSync(socket, session, Number.isSafeInteger(message.afterSeq) && message.afterSeq >= 0 ? message.afterSeq : 0);
            return;
          }
          if (message.type === 'receiptSync') {
            sendReceiptSync(socket, session, Number.isSafeInteger(message.afterReceiptSeq) && message.afterReceiptSeq >= 0 ? message.afterReceiptSeq : 0);
            return;
          }

          if (message.type === 'receipt') {
            if (!validateReceiptShape(message.receipt, session.roomId) || message.receipt.receiverId !== session.deviceId) {
              send(socket, { type: 'error', code: 'INVALID_RECEIPT', message: '送达回执格式不正确' });
              return;
            }
            const receiver = store.getMember(session.roomId, message.receipt.receiverId);
            if (!receiver || !(await verifyReceiptSignature(message.receipt, receiver.signingKey))) {
              send(socket, { type: 'error', code: 'INVALID_RECEIPT_SIGNATURE', message: '送达回执签名验证失败' });
              return;
            }
            const storedReceipt = store.insertReceipt(session.roomId, message.receipt);
            send(socket, {
              type: 'receiptAck',
              clientMsgId: storedReceipt.receipt.clientMsgId,
              receiptSeq: storedReceipt.receiptSeq,
            });
            if (!storedReceipt.duplicate) {
              const frame = {
                type: 'receipt',
                receiptSeq: storedReceipt.receiptSeq,
                receipt: storedReceipt.receipt,
                acceptedAt: storedReceipt.acceptedAt,
              };
              broadcast(session.roomId, frame, (member) =>
                storedReceipt.receipt.seq <= (member.joinSeq ?? 0)
                  ? {
                      type: 'receipt',
                      receiptSeq: storedReceipt.receiptSeq,
                      skipped: true,
                      acceptedAt: storedReceipt.acceptedAt,
                    }
                  : frame);
            }
            return;
          }

          if (message.type !== 'send' || !validateEnvelopeShape(message.envelope, session.roomId) ||
            (message.countUnread !== undefined && typeof message.countUnread !== 'boolean')) {
            send(socket, { type: 'error', code: 'INVALID_MESSAGE', message: '消息格式不正确' });
            return;
          }
          const sender = store.getMember(session.roomId, message.envelope.senderId);
          const memberIds = store.roomState(session.roomId).members
            .filter((member) => member.status === 'active')
            .map((member) => member.deviceId)
            .sort();
          const recipientIds = message.envelope.v === 1
            ? message.envelope.recipients.map((recipient) => recipient.deviceId).sort()
            : memberIds;
          if (JSON.stringify(memberIds) !== JSON.stringify(recipientIds)) {
            send(socket, { type: 'error', code: 'INVALID_RECIPIENTS', message: '消息收件人与会话成员不一致' });
            return;
          }
          if (!sender || sender.status !== 'active' || sender.deviceId !== session.deviceId || !(await verifyEnvelopeSignature(message.envelope, sender.signingKey))) {
            send(socket, { type: 'error', code: 'INVALID_SIGNATURE', message: '消息签名验证失败' });
            return;
          }
          if (socket.readyState !== WebSocket.OPEN) return;
          if (store.getMember(session.roomId, session.deviceId)?.status !== 'active' || store.deviceRecoveryPending(session.roomId, session.deviceId)) {
            socket.close(4403, 'Device no longer active'); return;
          }
          // A reconnect may replay an envelope that the server accepted before
          // the sender durably removed its local outbox row. A later membership
          // event makes that original MLS epoch stale, but an exact stored
          // duplicate is already committed work and must be acknowledged before
          // evaluating the current epoch. The same logical ID with different
          // authenticated bytes remains a hard conflict.
          const existingMessage = store.getMessageByClientId(session.roomId, message.envelope.clientMsgId);
          if (existingMessage) {
            if (existingMessage.senderId !== message.envelope.senderId ||
              canonicalStringify(existingMessage.envelope) !== canonicalStringify(message.envelope)) {
              send(socket, {
                type: 'error',
                code: 'MESSAGE_CONFLICT',
                clientMsgId: message.envelope.clientMsgId,
                message: '消息标识与已存消息冲突',
              });
              return;
            }
            send(socket, { type: 'ack', clientMsgId: message.envelope.clientMsgId, seq: existingMessage.seq });
            return;
          }
          store.assertFreshWindowSend(session.roomId, message.envelope);
          if (message.envelope.v === 2) {
            const messageEpoch = mlsPrivateMessageEpoch(message.envelope.ciphertext);
            if (messageEpoch === null) {
              send(socket, {
                type: 'error',
                code: 'INVALID_MESSAGE',
                clientMsgId: message.envelope.clientMsgId,
                message: 'MLS 密文格式不正确',
              });
              return;
            }
            if (messageEpoch !== store.currentMlsEpoch(session.roomId)) {
              send(socket, { type: 'membership', state: publicState(store.roomState(session.roomId)) });
              send(socket, {
                type: 'error',
                code: 'MLS_EPOCH_STALE',
                clientMsgId: message.envelope.clientMsgId,
                message: '加密设备状态已更新，消息正在使用新密钥重新加密',
              });
              return;
            }
          }
          // This authenticated transport hint conveys countability only; it is
          // never used to validate or interpret the end-to-end encrypted payload.
          persistingMessage = true;
          const stored = store.insertMessage(session.roomId, message.envelope, message.countUnread ?? true);
          persistingMessage = false;
          send(socket, { type: 'ack', clientMsgId: message.envelope.clientMsgId, seq: stored.seq });
          if (!stored.duplicate) {
            broadcast(session.roomId, {
              type: 'message',
              seq: stored.seq,
              envelope: stored.envelope,
              acceptedAt: stored.acceptedAt,
            });
            if (message.countUnread !== false) void notifyOtherDevices(session.roomId, message.envelope.senderId);
          }
        } catch (error) {
          const [failureStatus, message, code] = normalizeError(error);
          const faultId = persistingMessage ? faults?.server('send.store',error,session?.release) : undefined;
          send(socket, { type: 'error', code: persistingMessage && failureStatus === 500 ? 'INTERNAL_ERROR' : code, message, ...(faultId ? {faultId} : {}), ...(rejectedClientMsgId ? { clientMsgId: rejectedClientMsgId } : {}) });
        }
      }).finally(releaseInput);
    });

    socket.on('close', () => clearTimeout(authTimeout));
    socket.on('error', () => clearTimeout(authTimeout));
  });

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, resolve);
  });
  const webSocketHeartbeatTimer = setInterval(() => {
    for (const socket of webSocketServer.clients) {
      if (socket.readyState !== WebSocket.OPEN) continue;
      if (socket.isAlive === false) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, webSocketHeartbeatMs);
  webSocketHeartbeatTimer.unref?.();
  const address = httpServer.address();
  const resolvedPort = typeof address === 'object' && address ? address.port : port;
  if (!options.quiet) console.log(`Quiet Room listening on http://${host}:${resolvedPort}`);

  const cleanupTimer = setInterval(() => {
    try { faults?.sweep(); } catch { console.error('Fault retention sweep failed'); }
    void store.cleanupDeletedRooms().catch(() => console.error('Deleted room file cleanup pending'));
    const cutoff = new Date(Date.now() - incompleteBlobTtlMs).toISOString();
    try {

      store.cleanupExpiredDeviceLinks();
      store.browserAccess.sweep();
      store.cleanupExpiredRecoveryRequests();
    } catch (error) {
      console.error('Expired device-link cleanup failed:', error instanceof Error ? error.message : 'unknown');
    }
    void store.cleanupExpiredBlobs(cutoff).catch((error) => {
      console.error('Incomplete blob cleanup failed:', error instanceof Error ? error.message : 'unknown');
    });
    const orphanCutoff = new Date(Date.now() - orphanRoomTtlMs).toISOString();
    const unjoinedCutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    try {
      store.cleanupOrphanRooms(unjoinedCutoff);
      store.cleanupOrphanRooms(orphanCutoff);
      void store.cleanupDeletedRooms().catch(() => console.error('Deleted room file cleanup pending'));
    } catch (error) {
      console.error('Orphan room cleanup failed:', error instanceof Error ? error.message : 'unknown');
    }
  }, Math.min(incompleteBlobTtlMs, 60 * 60 * 1000));
  cleanupTimer.unref?.();
  const orphanTimer = setInterval(() => {
    try {
      store.cleanupOrphanRooms(new Date(Date.now() - orphanRoomTtlMs).toISOString());
      void store.cleanupDeletedRooms().catch(() => console.error('Deleted room file cleanup pending'));
    }
    catch (error) { console.error('Orphan room cleanup failed:', error instanceof Error ? error.message : 'unknown'); }
  }, 60_000);
  orphanTimer.unref?.();

  return {
    host,
    port: resolvedPort,
    store,
    close: async () => {
      clearInterval(cleanupTimer);
      clearInterval(orphanTimer);
      clearInterval(webSocketHeartbeatTimer);
      callService.close();
      for (const clients of clientsByRoom.values()) {
        for (const socket of clients) socket.close(1001, 'Server shutting down');
      }
      await new Promise((resolve) => webSocketServer.close(resolve));
      await new Promise((resolve) => httpServer.close(resolve));
      await memes.close();
      faults?.close();
      store.close();
    },
  };
}

function canonicalPair(values) {
  return values.length === 2 ? `${values[0]}:${values[1]}` : '';
}

const directRun = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (directRun) {
  startServer()
    .then((instance) => {
      let stopping = false;
      const stop = async () => {
        if (stopping) return;
        stopping = true;
        await instance.close();
      };
      process.once('SIGTERM', () => void stop());
      process.once('SIGINT', () => void stop());
    })
    .catch((error) => {
      console.error('Failed to start Quiet Room:', error);
      process.exitCode = 1;
    });
}
