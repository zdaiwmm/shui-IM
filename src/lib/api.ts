import { uiLiteral, uiTemplate } from './language';
import { CallSignalQueue } from './call-signal-queue';
import { validateCallConfiguration } from './call-configuration';
import { boundedOperation, networkDelay, NetworkOperationError } from './network-operation';
import type {
  DeliveryReceipt,
  MessageEnvelope,
  MlsMembershipEnvelope,
  MlsWelcomeEnvelope,
  PublicBundle,
  RecoveryRequest,
  RepairRequest,
  RoomState,
  ServerMessage,
  ServerMlsMembershipEvent,
  ServerReceipt,
} from './types';
import type { CallEnvelope, CallIceConfiguration, CallServerEvent } from './call-types';
import type { CallIdentityAttestation } from './call-membership';

export type DeviceLinkRecord = {
  linkId: string;
  roomId: string;
  authorizerId: string;
  role: 'creator' | 'joiner';
  expiresAt: string;
  claimedDeviceId: string | null;
  createdAt: string;
  claimedAt: string | null;
  usedAt: string | null;
};

export type DeviceLinkState = { link: DeviceLinkRecord; state: RoomState };
export type RepairLinkRecord = {
  candidateProof?: string;
  linkId: string; roomId: string; initiatorId: string; sourceDeviceId: string;
  expiresAt: string; claimedDeviceId: string | null; createdAt: string;
  claimedAt: string | null; usedAt: string | null;
};
export type RepairLinkState = { link: RepairLinkRecord; state: RoomState };

import { validFaultId } from './fault-report';
import { currentRelease } from './release-update';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryAfterMs = 0,
    readonly faultId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get retryable(): boolean {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

export function responseRetryAfterMs(response: Response): number {
  const value = response.headers.get('Retry-After')?.trim() ?? '';
  const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(delay) ? Math.max(0, delay) : 1000;
}

export async function responseError(response: Response): Promise<ApiError> {
  try {
    const body = await response.json() as { error?: string; code?: string };
    return new ApiError(body.error || uiTemplate`请求失败（${response.status}）`, response.status, body.code ?? 'REQUEST_FAILED', responseRetryAfterMs(response), validFaultId(response.headers.get('X-Fault-Id')) ? response.headers.get('X-Fault-Id')! : undefined);
  } catch {
    return new ApiError(uiTemplate`请求失败（${response.status}）`, response.status, 'REQUEST_FAILED', responseRetryAfterMs(response));
  }
}

export async function authorizedFetch(path: string, accessToken: string, init: RequestInit = {}): Promise<Response> {
  const response = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(path.includes('/blobs') && init.method ? {'X-Client-Release':currentRelease.id} : {}),
      ...init.headers,
    },
  });
  if (!response.ok) throw await responseError(response);
  return response;
}

function boundedSignal(signal: AbortSignal | undefined, milliseconds: number): AbortSignal {
  const timeout = AbortSignal.timeout(milliseconds);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export async function createRoom(
  creatorBundle: unknown,
  accessToken: string,
  inviteToken = accessToken,
  deviceName = (uiLiteral('此设备') as string),
  capabilities: string[] = [],
  personalBinding?: import('./personal-device-binding').PersonalDeviceBinding,
  roomId?: string,
  signal?: AbortSignal,
): Promise<{ roomId: string; createdAt: string; protocol: 'legacy-v1' | 'mls-rfc9420' }> {
  const response = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creatorBundle, accessToken, inviteToken, deviceName, capabilities, personalBinding, roomId }),
    signal: boundedSignal(signal, 15_000),
  });
  if (!response.ok) throw await responseError(response);
  return response.json();
}

export async function deleteRoom(roomId: string, accessToken: string): Promise<void> {
  await authorizedFetch(`/api/rooms/${roomId}`, accessToken, { method: 'DELETE' });
}

export async function getRoomState(roomId: string, accessToken: string, signal?: AbortSignal): Promise<RoomState> {
  const response = await authorizedFetch(`/api/rooms/${roomId}`, accessToken, { signal });
  return response.json();
}

export async function getUnreadPositions(roomId: string, deviceId: string, token: string, after: number, signal: AbortSignal): Promise<number[]> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/unread/${deviceId}?positionsAfter=${after}`, token,
    { signal: boundedSignal(signal, 4000), cache: 'no-store' });
  const { positions } = await response.json();
  if (!Array.isArray(positions) || positions.length > 64 || !positions.every((seq, index) =>
    Number.isSafeInteger(seq) && seq > (index ? positions[index - 1] : after))) throw new Error('INVALID_UNREAD_POSITIONS');
  return positions;
}

export async function getWindowMessagePage(roomId: string, accessToken: string, after: number, signal?: AbortSignal): Promise<{ messages: ServerMessage[]; hasMore: boolean }> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/window-sync?after=${after}&syncProtocol=byte-pages-v1`, accessToken, { signal: boundedSignal(signal, 15_000), cache: 'no-store' });
  const page = await response.json() as { messages: ServerMessage[]; hasMore?: boolean };
  const hasMore = typeof page.hasMore === 'boolean' ? page.hasMore : page.messages?.length === 500;
  let previous = after;
  if (!Array.isArray(page.messages) || (hasMore && !page.messages.length) || page.messages.some(message => {
    if (!Number.isSafeInteger(message.seq) || message.seq <= previous) return true;
    previous = message.seq; return false;
  })) throw new Error(uiLiteral('收到无法识别的实时数据'));
  return { messages: page.messages, hasMore };
}

export async function getWindowMessages(roomId: string, accessToken: string, after: number, signal?: AbortSignal): Promise<ServerMessage[]> {
  return (await getWindowMessagePage(roomId, accessToken, after, signal)).messages;
}

export async function getCallConfiguration(roomId: string, accessToken: string, signal?: AbortSignal): Promise<CallIceConfiguration> {
  // Four attempts, including the initial request. Each deadline includes body decoding.
  for (let attempt = 0; ; attempt += 1) {
    signal?.throwIfAborted();
    try {
      return await boundedOperation(async requestSignal => {
        const response = await authorizedFetch(`/api/rooms/${roomId}/call-config`, accessToken, { signal: requestSignal, cache: 'no-store' });
        let body: unknown;
        try { body = await response.json(); } catch (error) {
          requestSignal.throwIfAborted();
          if (error instanceof SyntaxError) throw new NetworkOperationError('CALL_CONFIG_INVALID', uiLiteral('通话网络配置无效'));
          throw error;
        }
        return validateCallConfiguration(body);
      }, 4000, 'CALL_CONFIG_TIMEOUT', signal);
    } catch (error) {
      const retryable = error instanceof TypeError || (error instanceof ApiError && error.retryable) || (error instanceof NetworkOperationError && error.code === 'CALL_CONFIG_TIMEOUT');
      if (signal?.aborted || !retryable || attempt >= 3) throw error;
      await networkDelay([250, 500, 1000][attempt]!, signal);
    }
  }
}

export async function requestRecovery(
  roomId: string,
  request: RecoveryRequest,
  accessToken: string,
  deviceName: string,
  capabilities: string[],
  signal?: AbortSignal,
): Promise<{ state: RoomState }> {
  const response = await fetch(`/api/rooms/${roomId}/recovery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ request, accessToken, deviceName, capabilities }),
    signal,
  });
  if (!response.ok) throw await responseError(response);
  return response.json();
}

export async function recoveryStatus(
  roomId: string,
  requestId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<{ state: RoomState }> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/recovery/${requestId}`, accessToken, { signal });
  return response.json();
}

export async function joinRoom(
  roomId: string,
  accessToken: string,
  bundle: unknown,
  proof: string,
  deviceAccessToken?: string,
  deviceName = (uiLiteral('此设备') as string),
  capabilities: string[] = [],
  chamber?: { secret: string; code: string; codeRevision?: number; binding: import('./personal-device-binding').PersonalDeviceBinding },
): Promise<RoomState> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/join`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bundle, proof, deviceAccessToken, deviceName, capabilities, chamber }),
  });
  return response.json();
}

export async function createDeviceLink(
  roomId: string,
  accessToken: string,
  authorizerId: string,
  linkId: string,
  secret: string,
  expiresAt: string,
  signal?: AbortSignal,
): Promise<DeviceLinkRecord> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/device-links`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authorizerId, linkId, secret, expiresAt }),
    signal,
  });
  return response.json();
}

export async function listDeviceLinks(
  roomId: string,
  accessToken: string,
  signal?: AbortSignal,
): Promise<{ links: DeviceLinkRecord[]; state: RoomState }> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/device-links`, accessToken, { signal, cache: 'no-store' });
  return response.json();
}

export async function claimDeviceLink(
  linkId: string,
  secret: string,
  bundle: PublicBundle,
  deviceAccessToken: string,
  deviceName: string,
  capabilities: string[],
  signal?: AbortSignal,
  candidateProof?: string,
): Promise<DeviceLinkState> {
  const response = await fetch(`/api/device-links/${linkId}/claim`, {
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000),
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, bundle, deviceAccessToken, deviceName, capabilities, ...(candidateProof?{candidateProof}:{}), }),
  });
  if (!response.ok) throw await responseError(response);
  return response.json();
}

export async function getDeviceLinkStatus(
  linkId: string,
  secret: string,
  deviceAccessToken?: string,
  signal?: AbortSignal,
): Promise<DeviceLinkState> {
  const response = await fetch(`/api/device-links/${linkId}/status`, {
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(deviceAccessToken ? { Authorization: `Bearer ${deviceAccessToken}` } : {}),
    },
    body: JSON.stringify({ secret }),
  });
  if (!response.ok) throw await responseError(response);
  return response.json();
}

export async function createRepairLink(roomId: string, accessToken: string, body: {
  linkId: string; secret: string; expiresAt: string; sourceDeviceId: string;
}): Promise<RepairLinkRecord> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/repair-links`, accessToken, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return response.json();
}

export async function claimRepairLink(linkId: string, secret: string, bundle: PublicBundle, deviceAccessToken: string, deviceName: string, capabilities: string[], candidateProof?: string): Promise<RepairLinkState> {
  const response = await fetch(`/api/repair-links/${linkId}/claim`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, bundle, deviceAccessToken, deviceName, capabilities, candidateProof }),
  });
  if (!response.ok) throw await responseError(response);
  return response.json();
}

export async function getRepairLinkStatus(linkId: string, secret: string, deviceAccessToken?: string): Promise<RepairLinkState> {
  const response = await fetch(`/api/repair-links/${linkId}/status`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(deviceAccessToken ? { Authorization: `Bearer ${deviceAccessToken}` } : {}) },
    body: JSON.stringify({ secret }),
  });
  if (!response.ok) throw await responseError(response);
  return response.json();
}

export async function publishMlsMembership(
  roomId: string,
  accessToken: string,
  event: MlsMembershipEnvelope,
  signal?: AbortSignal,
): Promise<{ event: ServerMlsMembershipEvent; state: RoomState }> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/mls-events`, accessToken, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event }),
    signal,
  });
  return response.json();
}

export async function publishMlsWelcome(
  roomId: string,
  accessToken: string,
  welcome: MlsWelcomeEnvelope,
): Promise<RoomState> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/mls-welcome`, accessToken, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ welcome }),
  });
  return response.json();
}

export async function reserveBlob(
  roomId: string,
  accessToken: string,
  blobId: string,
  chunkCount: number,
  encryptedSize: number,
  signal?: AbortSignal,
): Promise<void> {
  await authorizedFetch(`/api/rooms/${roomId}/blobs`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ blobId, chunkCount, encryptedSize }),
    signal: boundedSignal(signal, 20_000),
  });
}

export async function getBlobStatus(
  roomId: string,
  accessToken: string,
  blobId: string,
  signal?: AbortSignal,
): Promise<{ uploadedIndexes: number[]; completed: boolean; chunkCount: number; expectedBytes: number }> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/blobs/${blobId}`, accessToken, { signal: boundedSignal(signal, 15_000) });
  return response.json();
}

export async function uploadBlobChunk(
  roomId: string,
  accessToken: string,
  blobId: string,
  index: number,
  bytes: ArrayBuffer,
  signal?: AbortSignal,
): Promise<void> {
  await authorizedFetch(`/api/rooms/${roomId}/blobs/${blobId}/chunks/${index}`, accessToken, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: bytes,
    signal: boundedSignal(signal, 45_000),
  });
}

export async function completeBlob(roomId: string, accessToken: string, blobId: string, signal?: AbortSignal): Promise<void> {
  await authorizedFetch(`/api/rooms/${roomId}/blobs/${blobId}/complete`, accessToken, { method: 'POST', signal: boundedSignal(signal, 20_000) });
}

export async function fetchBlobChunk(
  roomId: string,
  accessToken: string,
  blobId: string,
  index: number,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const response = await authorizedFetch(`/api/rooms/${roomId}/blobs/${blobId}/chunks/${index}`, accessToken, { signal });
  return response.arrayBuffer();
}

type AsyncSocketHandler = void | Promise<void>;

export type RoomPresence = {
  creator: boolean;
  joiner: boolean;
};

function isRoomPresence(value: unknown): value is RoomPresence {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const roles = value as Record<string, unknown>;
  return Object.keys(roles).length === 2 &&
    typeof roles.creator === 'boolean' &&
    typeof roles.joiner === 'boolean';
}

type SocketHandlers = {
  chamberClosed?: (lifecycle: import('./chamber-lifecycle').ChamberLifecycle) => AsyncSocketHandler;
  accessFailure?: (reason: 'denied' | 'upgrade' | 'space-unavailable') => void;
  call?: (envelope: CallEnvelope) => AsyncSocketHandler;
  callTransport?: (code: string) => void;
  callState?: (event: CallServerEvent) => AsyncSocketHandler;
  connection: (state: 'connecting' | 'connected' | 'disconnected') => void;
  presence: (roles: RoomPresence, lastSeen: { creator: number | null; joiner: number | null }) => void;
  ready: (state: RoomState) => AsyncSocketHandler;
  membership: (state: RoomState) => AsyncSocketHandler;
  message: (message: ServerMessage) => AsyncSocketHandler;
  sync: (messages: ServerMessage[], hasMore: boolean) => AsyncSocketHandler;
  receipt: (receipt: ServerReceipt) => AsyncSocketHandler;
  receiptSync: (receipts: ServerReceipt[], hasMore: boolean) => AsyncSocketHandler;
  ack: (clientMsgId: string, seq: number) => AsyncSocketHandler;
  receiptAck: (clientMsgId: string, receiptSeq: number) => AsyncSocketHandler;
  writable?: () => void;
  ackTimeout?: (clientMsgId: string) => void;
  // false retains application retry/backoff ownership after a failed repair.
  error: (message: string, code?: string, clientMsgId?: string, rejectedEnvelope?: MessageEnvelope, faultId?: string) => void | boolean | Promise<void | boolean>;
};

export class RoomSocket {
  // Transport reconnects reuse this instance. Other pages and unlock sessions get a fresh key.
  private readonly callPageKey = crypto.randomUUID();
  private socket: WebSocket | null = null;
  private connectionDeadline: ReturnType<typeof setTimeout> | null = null;
  private readonly callSignals = new CallSignalQueue(envelope => {
    if (!this.authenticated || this.socket?.readyState !== WebSocket.OPEN) return false;
    if (this.socket.bufferedAmount > 512 * 1024) { this.handlers.callTransport?.('WS_BACKPRESSURE'); return false; }
    this.socket.send(JSON.stringify({ type: 'call', envelope }));
    return true;
  });
  private reconnectTimer: number | null = null;
  private retry = 0;
  private closed = false;
  private heartbeatTimer: number | null = null;
  private lastPongAt = 0;
  private membershipBarrier: Promise<void> = Promise.resolve();
  private queuedFrameBytes = 0;
  private queuedFrames = 0;
  private syncRequestInFlight = false;
  private syncResponsesPending = 0;
  private queuedSyncAfter: number | null = null;
  private desiredPresenceView: 'chat' | 'away' = 'away';
  private authenticated = false;
  private lastSentPresenceView: 'chat' | 'away' | null = null;
  /**
   * The server identifies a rejected send by clientMsgId, while retries may
   * reuse that ID. Retain the FIFO of exact envelopes written to the socket so
   * an MLS stale response can only replace the generation it actually
   * rejected, never a newer re-encryption of the same logical message.
   */
  private sentEnvelopes = new Map<string, MessageEnvelope[]>();
  // Durable queues belong to the vault. Only retain a small acknowledged-send
  // window here, leaving room in the server input budget for control frames.
  private pendingSends = new Map<string, { bytes: number; deadline: ReturnType<typeof setTimeout>; envelope?: MessageEnvelope }>();
  private pendingSendBytes = 0;

  constructor(
    private readonly roomId: string,
    private readonly accessToken: string,
    private readonly afterSeq: () => number,
    private readonly afterReceiptSeq: () => number,
    private readonly handlers: SocketHandlers,
    private readonly deviceId = '',
    private readonly capabilities?: readonly string[],
    private readonly callIdentity?: CallIdentityAttestation,
  ) {}

  connect(): void {
    if (this.closed || this.socket?.readyState === WebSocket.OPEN || this.socket?.readyState === WebSocket.CONNECTING) return;
    this.resetSyncRequests();
    this.handlers.connection('connecting');
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = this.socket = new WebSocket(`${scheme}//${location.host}/ws`);
    this.armConnectionDeadline(socket, 'WS_CONNECT_TIMEOUT');
    this.socket.addEventListener('open', () => {
      if (this.socket !== socket || this.closed) return;
      this.armConnectionDeadline(socket, 'WS_AUTH_TIMEOUT');
      this.authenticated = false;
      this.lastSentPresenceView = null;
      this.socket?.send(JSON.stringify({
        type: 'auth',
        release: currentRelease.id,
        syncProtocol: 'byte-pages-v1',
        roomId: this.roomId,
        accessToken: this.accessToken,
        deviceId: this.deviceId,
        callPageKey: this.callPageKey,
        ...(this.capabilities ? { capabilities: this.capabilities } : {}),
        ...(this.callIdentity ? { callIdentity: this.callIdentity } : {}),
        afterSeq: this.afterSeq(),
        afterReceiptSeq: this.afterReceiptSeq(),
      }));
    });
    this.socket.addEventListener('message', (event) => { if (this.socket === socket && !this.closed) this.handleFrame(String(event.data)); });
    this.socket.addEventListener('close', (event) => {
      if (this.socket !== socket) return;
      if (this.connectionDeadline) clearTimeout(this.connectionDeadline);
      this.connectionDeadline = null;
      // A suspended page can miss the initial authentication window. This is
      // a connection timeout, not evidence that its device was removed.
      const authenticationTimeout = event.code === 4401 && event.reason === 'Authentication required' && !this.authenticated;
      if ([4401, 4403].includes(event.code) && !authenticationTimeout) {
        this.closed = true;
        this.callSignals.close();
        // Transport feedback is not a signed membership event. Never infer who
        // removed/replaced a device, or change local keys/roster from this text.
        this.handlers.accessFailure?.(event.reason === 'Room removed' ? 'space-unavailable'
          : event.reason === 'Client upgrade required' || event.reason === 'Client upgrade required: capacity exceeded' ? 'upgrade' : 'denied');
        this.handlers.callTransport?.('WS_AUTH_FAILED');
      }
      this.stopHeartbeat();
      this.clearPendingSends();
      this.sentEnvelopes.clear();
      this.resetSyncRequests();
      this.authenticated = false;
      this.lastSentPresenceView = null;
      this.socket = null;
      this.handlers.connection('disconnected');
      if (!this.closed) this.scheduleReconnect();
    });
    this.socket.addEventListener('error', () => this.socket?.close());
  }

  private handleFrame(raw: string): void {
    try {
      const frame = JSON.parse(raw) as Record<string, unknown>;
      const frameBytes = new TextEncoder().encode(raw).byteLength;
      if (frame.type === 'ready') {
        if (this.connectionDeadline) clearTimeout(this.connectionDeadline);
        this.connectionDeadline = null;
        this.retry = 0;
        this.startHeartbeat();
        this.authenticated = true;
        this.handlers.connection('connected');
        this.flushChatPresence();
        this.callSignals.flush(true);
        this.queueMembershipUpdate(() => this.handlers.ready(frame.state as RoomState), frameBytes);
      } else if (frame.type === 'chamberClosed') {
        this.close();
        void Promise.resolve(this.handlers.chamberClosed?.(frame.lifecycle as import('./chamber-lifecycle').ChamberLifecycle)).catch(() => undefined);
      } else if (frame.type === 'membership') {
        this.queueMembershipUpdate(() => this.handlers.membership(frame.state as RoomState), frameBytes);
      } else if (frame.type === 'presence') {
        if (!isRoomPresence(frame.roles)) throw new Error('Invalid presence frame');
        const rawLastSeen = frame.lastSeen as Record<string, unknown> | undefined;
        const timestamp = (role: string) => {
          const value = rawLastSeen?.[role];
          return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= Date.now() + 60_000 ? value : null;
        };
        this.handlers.presence(frame.roles, { creator: timestamp('creator'), joiner: timestamp('joiner') });
      } else if (frame.type === 'message') {
        this.runAfterMembershipUpdate(() => this.handlers.message(frame as unknown as ServerMessage & { type: string }), frameBytes);
      } else if (frame.type === 'sync') {
        const generation = this.socket;
        this.syncRequestInFlight = false;
        this.syncResponsesPending += 1;
        this.runAfterMembershipUpdate(async () => {
          try {
            await this.handlers.sync((frame.messages ?? []) as ServerMessage[], typeof frame.hasMore === 'boolean' ? frame.hasMore : (frame.messages as unknown[])?.length === 500);
          } finally {
            if (!this.closed && this.socket === generation) {
              this.syncResponsesPending -= 1;
              const after = this.queuedSyncAfter;
              if (!this.syncResponsesPending && !this.syncRequestInFlight && after !== null) {
                this.queuedSyncAfter = null;
                // ACKs may have requested the same old page while it was
                // decrypting. Resume at the contiguous durable cursor only.
                this.requestSync(this.afterSeq());
              }
            }
          }
        }, frameBytes);
      } else if (frame.type === 'receipt') {
        this.runAfterMembershipUpdate(() => this.handlers.receipt(frame as unknown as ServerReceipt), frameBytes);
      } else if (frame.type === 'receiptSync') {
        this.runAfterMembershipUpdate(() => this.handlers.receiptSync((frame.receipts ?? []) as ServerReceipt[], typeof frame.hasMore === 'boolean' ? frame.hasMore : (frame.receipts as unknown[])?.length === 500), frameBytes);
      } else if (frame.type === 'ack') {
        const clientMsgId = String(frame.clientMsgId);
        this.sentEnvelopes.delete(clientMsgId);
        this.completeSend(`message:${clientMsgId}`, () => this.handlers.ack(clientMsgId, Number(frame.seq)));
      } else if (frame.type === 'receiptAck') {
        const clientMsgId = String(frame.clientMsgId);
        this.completeSend(`receipt:${clientMsgId}`, () => this.handlers.receiptAck(clientMsgId, Number(frame.receiptSeq)));
      } else if (frame.type === 'pong') {
        this.lastPongAt = Date.now();
      } else if (frame.type === 'call') {
        this.runAfterMembershipUpdate(() => this.handlers.call?.(frame.envelope as CallEnvelope), frameBytes);
      } else if (frame.type === 'call-ack') {
        if (typeof frame.callId === 'string' && typeof frame.eventId === 'string') this.callSignals.acknowledge(frame.callId, frame.eventId);
      } else if (frame.type === 'call-state') {
        if (frame.state === 'error' && typeof frame.callId === 'string' && typeof frame.eventId === 'string' && typeof frame.code === 'string') this.callSignals.reject(frame.callId, frame.eventId, frame.code);
        this.runAfterMembershipUpdate(() => this.handlers.callState?.(frame as CallServerEvent), frameBytes);
      } else if (frame.type === 'error') {
        const clientMsgId = typeof frame.clientMsgId === 'string' ? frame.clientMsgId : undefined;
        const sent = clientMsgId ? this.sentEnvelopes.get(clientMsgId) : undefined;
        const rejectedEnvelope = sent?.shift();
        if (clientMsgId && sent?.length === 0) this.sentEnvelopes.delete(clientMsgId);
        const key = `message:${clientMsgId}`, generation = this.socket;
        const reservation = this.pendingSends.get(key);
        const pending = reservation?.envelope === rejectedEnvelope ? reservation : undefined;
        if (pending) clearTimeout(pending.deadline);
        this.runAfterMembershipUpdate(async () => {
          let repaired = false;
          try {
            const result = await this.handlers.error(
              String(frame.message ?? uiLiteral('实时连接发生错误')),
              String(frame.code ?? 'SOCKET_ERROR'), clientMsgId, rejectedEnvelope, ...(validFaultId(frame.faultId) ? [frame.faultId] : []),
            );
            repaired = result !== false && (frame.code === 'MLS_EPOCH_STALE' || frame.code === 'MLS_UPDATE_REQUIRED');
          } finally {
            // Membership can refill the outbox while a rejection waits for
            // its durable re-encryption. Keep this exact send reserved until
            // that result settles, and never release a later generation.
            if (pending && !this.closed && this.socket === generation && this.pendingSends.get(key) === pending) this.releaseSend(key, repaired);
          }
        });
      }
    } catch {
      this.runAfterMembershipUpdate(async () => { await this.handlers.error(uiLiteral('收到无法识别的实时数据'), 'INVALID_SERVER_FRAME'); });
    }
  }

  private reserveFrame(operation: () => AsyncSocketHandler, bytes: number): (() => Promise<void>) | null {
    if (this.queuedFrameBytes + bytes > 20 * 1024 ** 2 || this.queuedFrames >= 128) {
      this.reconnectForBackpressure(); return null;
    }
    const generation = this.socket;
    this.queuedFrameBytes += bytes; this.queuedFrames++;
    return async () => {
      try { if (!this.closed && this.socket === generation && generation?.readyState === WebSocket.OPEN) await operation(); }
      finally { this.queuedFrameBytes -= bytes; this.queuedFrames--; }
    };
  }

  private queueMembershipUpdate(operation: () => AsyncSocketHandler, bytes = 0): void {
    const run = this.reserveFrame(operation, bytes);
    if (!run) return;
    this.membershipBarrier = this.membershipBarrier.then(run, cause => { this.reportHandlerFailure(cause); return run(); })
      .catch(cause => this.reportHandlerFailure(cause));
  }

  private runAfterMembershipUpdate(operation: () => AsyncSocketHandler, bytes = 0): void {
    const run = this.reserveFrame(operation, bytes);
    if (run) void this.membershipBarrier.then(run, run).catch(cause => this.reportHandlerFailure(cause));
  }

  reconnectForBackpressure(): void {
    this.socket?.close(4413, 'Receive capacity exceeded');
  }

  private reportHandlerFailure(cause: unknown): void {
    const message = cause instanceof Error && cause.message
      ? cause.message
      : uiLiteral('会话成员状态处理失败');
    this.handlers.error(message, 'INVALID_CLIENT_STATE');
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    const ceiling = Math.min(1000 * 2 ** Math.min(this.retry, 4), 15000);
    const delay = ceiling * (0.75 + Math.random() * 0.25);
    this.retry += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  setChatPresence(inChat: boolean): void {
    this.desiredPresenceView = inChat ? 'chat' : 'away';
    this.flushChatPresence();
  }

  sendCall(envelope: CallEnvelope): Promise<void> {
    if (this.closed) return Promise.reject(new NetworkOperationError('WS_CLOSED', uiLiteral('通话连接已关闭')));
    return this.callSignals.send(envelope);
  }
  cancelCallSignals(callId: string) { this.callSignals.cancel(callId); }
  private armConnectionDeadline(socket: WebSocket, code: string) {
    if (this.connectionDeadline) clearTimeout(this.connectionDeadline);
    this.connectionDeadline = setTimeout(() => {
      this.connectionDeadline = null;
      if (this.socket !== socket || this.closed) return;
      this.handlers.callTransport?.(code);
      socket.close(4000, 'Connection timeout');
    }, code === 'WS_CONNECT_TIMEOUT' ? 8000 : 10_000);
  }

  private flushChatPresence(): void {
    if (
      !this.authenticated ||
      this.socket?.readyState !== WebSocket.OPEN ||
      this.lastSentPresenceView === this.desiredPresenceView
    ) return;
    this.socket.send(JSON.stringify({ type: 'presence', view: this.desiredPresenceView }));
    this.lastSentPresenceView = this.desiredPresenceView;
  }

  sendEnvelope(envelope: MessageEnvelope, countUnread = true): boolean {
    const key = `message:${envelope.clientMsgId}`;
    if (this.pendingSends.has(key)) return true;
    if (!this.sendDurable(key, { type: 'send', envelope, countUnread })) return false;
    const sent = this.sentEnvelopes.get(envelope.clientMsgId) ?? [];
    const written = structuredClone(envelope);
    sent.push(written);
    this.sentEnvelopes.set(envelope.clientMsgId, sent);
    const pending = this.pendingSends.get(key);
    if (pending) pending.envelope = written;
    return true;
  }

  sendReceipt(receipt: DeliveryReceipt): boolean {
    return this.sendDurable(`receipt:${receipt.clientMsgId}`, { type: 'receipt', receipt });
  }

  private sendDurable(key: string, frame: unknown): boolean {
    const socket = this.socket;
    if (socket?.readyState !== WebSocket.OPEN) throw new Error(uiLiteral('实时连接尚未恢复'));
    if (this.pendingSends.has(key)) return true;
    const serialized = JSON.stringify(frame);
    const bytes = new TextEncoder().encode(serialized).byteLength;
    if (this.pendingSends.size >= 8 || this.pendingSendBytes + bytes > 512 * 1024
      || socket.bufferedAmount > 512 * 1024) return false;
    const deadline = setTimeout(() => {
      if (this.socket === socket && this.pendingSends.has(key)) {
        socket.close(4000, 'Send acknowledgement timeout');
        if(key.startsWith('message:')) this.handlers.ackTimeout?.(key.slice(8));
      }
    }, 15_000);
    this.pendingSends.set(key, { bytes, deadline }); this.pendingSendBytes += bytes;
    try { socket.send(serialized); }
    catch (cause) { this.releaseSend(key, false); throw cause; }
    return true;
  }

  private releaseSend(key: string, notify = true): void {
    const pending = this.pendingSends.get(key);
    if (!pending) return;
    clearTimeout(pending.deadline); this.pendingSends.delete(key); this.pendingSendBytes -= pending.bytes;
    // Refill after the ACK handler has had a turn to reconcile the durable
    // queue; never create a second transport-owned backlog.
    if (notify) {
      const generation = this.socket;
      queueMicrotask(() => {
        if (!this.closed && this.socket === generation && generation?.readyState === WebSocket.OPEN) this.handlers.writable?.();
      });
    }
  }

  private completeSend(key: string, operation: () => AsyncSocketHandler): void {
    const generation = this.socket;
    const pending = this.pendingSends.get(key);
    if (pending) clearTimeout(pending.deadline);
    void Promise.resolve().then(() => {
      if (!this.closed && this.socket === generation) return operation();
    }).catch(cause => this.reportHandlerFailure(cause)).finally(() => {
      if (!this.closed && this.socket === generation) this.releaseSend(key);
    });
  }

  private clearPendingSends(): void {
    for (const pending of this.pendingSends.values()) clearTimeout(pending.deadline);
    this.pendingSends.clear(); this.pendingSendBytes = 0;
  }

  requestSync(afterSeq: number): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      if (this.syncRequestInFlight || this.syncResponsesPending) {
        this.queuedSyncAfter = this.queuedSyncAfter === null ? afterSeq : Math.min(afterSeq, this.queuedSyncAfter);
        return;
      }
      this.syncRequestInFlight = true;
      try { this.socket.send(JSON.stringify({ type: 'sync', afterSeq })); }
      catch (cause) { this.syncRequestInFlight = false; throw cause; }
    }
  }

  private resetSyncRequests(): void {
    this.syncRequestInFlight = false;
    this.syncResponsesPending = 0;
    this.queuedSyncAfter = null;
  }

  requestReceiptSync(afterReceiptSeq: number): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type: 'receiptSync', afterReceiptSeq }));
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.lastPongAt = Date.now();
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
      if (Date.now() - this.lastPongAt > 45_000) {
        this.socket.close(4000, 'Heartbeat timeout');
        return;
      }
      this.socket.send(JSON.stringify({ type: 'ping', at: Date.now() }));
    }, 15_000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;
  }

  get connected(): boolean {
    return !this.closed && this.authenticated && this.socket?.readyState === WebSocket.OPEN;
  }

  close(): void {
    this.desiredPresenceView = 'away';
    this.flushChatPresence();
    this.closed = true;
    this.resetSyncRequests();
    this.callSignals.close();
    if (this.connectionDeadline) clearTimeout(this.connectionDeadline);
    this.connectionDeadline = null;
    this.sentEnvelopes.clear();
    this.clearPendingSends();
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    this.socket?.close(1000, 'Locked');
  }
}
