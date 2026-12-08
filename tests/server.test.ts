import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RoomSocket } from '../src/lib/api';
import WebSocket from 'ws';
import { lookupFault } from '../server/faults.mjs';
import { startServer } from '../server/index.mjs';
import { randomBase64Url } from '../src/lib/base64';
import {
  bundleFingerprint,
  createDeliveryReceipt,
  createJoinProof,
  encryptMessage,
  generateIdentity,
} from '../src/lib/crypto';
import type { RoomMember, Vault } from '../src/lib/types';

const cleanup: Array<() => Promise<void>> = [];

afterEach(async () => {
  await Promise.all(cleanup.splice(0).map((operation) => operation()));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

class FrameClient {
  readonly socket: WebSocket;
  private frames: any[] = [];
  private waiters: Array<{ predicate: (frame: any) => boolean; resolve: (frame: any) => void }> = [];

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.on('message', (raw) => {
      const frame = JSON.parse(raw.toString());
      const index = this.waiters.findIndex((waiter) => waiter.predicate(frame));
      if (index >= 0) this.waiters.splice(index, 1)[0]!.resolve(frame);
      else this.frames.push(frame);
    });
  }

  static async connect(url: string, options: { autoPong?: boolean } = {}): Promise<FrameClient> {
    const socket = new WebSocket(url, options);
    await new Promise<void>((resolve, reject) => {
      socket.once('open', resolve);
      socket.once('error', reject);
    });
    return new FrameClient(socket);
  }

  send(frame: unknown): void {
    this.socket.send(JSON.stringify(frame));
  }

  waitFor(predicate: (frame: any) => boolean): Promise<any> {
    const index = this.frames.findIndex(predicate);
    if (index >= 0) return Promise.resolve(this.frames.splice(index, 1)[0]);
    return new Promise((resolve, reject) => {
      const waiter = { predicate, resolve };
      this.waiters.push(waiter);
      setTimeout(() => {
        const pending = this.waiters.indexOf(waiter);
        if (pending >= 0) this.waiters.splice(pending, 1);
        reject(new Error('Timed out waiting for WebSocket frame'));
      }, 3000);
    });
  }

  close(): void {
    this.socket.close();
  }
}

async function request(url: string, options: RequestInit = {}) {
  const response = await fetch(url, options);
  const body = await response.json();
  if (!response.ok) throw new Error(`${response.status}: ${JSON.stringify(body)}`);
  return body;
}

describe('HTTP and WebSocket integration', () => {
  it('releases the source connection slot when the transport closes', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'quiet-room-source-cap-'));
    const server = await startServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true, maxConnectionsPerSource: 1 });
    cleanup.push(async () => { await server.close(); await rm(dataDir, { recursive: true, force: true }); });
    const url = 'ws://127.0.0.1:' + server.port + '/ws';
    const first = await FrameClient.connect(url);
    try { await expect(FrameClient.connect(url)).rejects.toThrow(); }
    finally {
      const closed = new Promise<void>(resolve => first.socket.once('close', resolve));
      first.socket.close();
      await closed;
    }
    const next = await FrameClient.connect(url);
    next.socket.close();
  });

  it('validates directory write credentials before parsing the body', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'quiet-room-directory-auth-'));
    const server = await startServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true });
    cleanup.push(async () => { await server.close(); await rm(dataDir, { recursive: true, force: true }); });
    for (const method of ['PUT', 'PATCH']) {
      const result = await fetch('http://127.0.0.1:' + server.port + '/api/browser-access-catalogs/' + 'a'.repeat(22), {
        method, body: 'unparsed fixture',
      });
      expect(result.status).toBe(401);
      expect((await result.json()).code).toBe('UNAUTHORIZED');
    }
  });

  it('stops an overloaded legacy sender with an upgrade while modern senders may reconnect', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'quiet-room-legacy-ingress-'));
    const server = await startServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true });
    cleanup.push(async () => { await server.close(); await rm(dataDir, { recursive: true, force: true }); });
    const identity = await generateIdentity(), deviceId = identity.publicBundle.deviceId, accessToken = randomBase64Url(32);
    const { roomId } = server.store.createRoom(identity.publicBundle, accessToken);
    for (const modern of [false, true]) {
      const client = await FrameClient.connect(`ws://127.0.0.1:${server.port}/ws`);
      const closed = new Promise<number>(resolve => client.socket.once('close', code => resolve(code)));
      client.send({ type: 'auth', roomId, accessToken, deviceId, ...(modern ? { syncProtocol: 'byte-pages-v1' } : {}) });
      await client.waitFor(frame => frame.type === 'ready');
      // Hold real asynchronous admission while frames arrive. TCP may split a
      // burst differently on Linux/macOS, so coalescing alone cannot prove a
      // full pending-input queue. The held signature always rejects and writes nothing.
      let entered = false, release!: () => void;
      const held = new Promise<void>(resolve => { release = resolve; });
      const verify = vi.spyOn(crypto.subtle, 'verify').mockImplementation(async () => { entered = true; await held; return false; });
      try {
        client.send({ type: 'receipt', receipt: { v: 1, roomId, clientMsgId: crypto.randomUUID(), seq: 1,
          receiverId: deviceId, receivedAt: new Date().toISOString(), signature: 'a'.repeat(86) } });
        await vi.waitFor(() => expect(entered).toBe(true), { timeout: 3000 });
        for (let index = 0; index < 40; index++) client.send({ type: 'ping', at: index });
        if (!modern) expect(await client.waitFor(frame => frame.type === 'error')).toMatchObject({ code: 'SYNC_UPGRADE_REQUIRED' });
        expect(await closed).toBe(modern ? 4413 : 4403);
      } finally { release(); verify.mockRestore(); client.close(); }
    }
  });
  it('returns a durable server fault number for a failed authenticated message write', async () => {
    const dir = await mkdtemp(path.join(tmpdir(),'room-send-fault-'));
    const server = await startServer({port:0, dataDir:dir, quiet:true});
    cleanup.push(async()=>{await server.close();await rm(dir,{recursive:true,force:true});});
    const [creator,peer] = await Promise.all([generateIdentity(),generateIdentity()]);
    const token=randomBase64Url(32),secret=randomBase64Url(32);
    const {roomId}=server.store.createRoom(creator.publicBundle,token,randomBase64Url(32));
    const state=server.store.joinRoom(roomId,peer.publicBundle,await createJoinProof(secret,peer.publicBundle),randomBase64Url(32));
    const vault:Vault={v:1,roomId,pairingSecret:secret,role:'creator',identity:creator,accessToken:token,members:state.members,
      createdAt:new Date().toISOString(),creatorFingerprint:await bundleFingerprint(creator.publicBundle),lastSeq:0};
    const envelope=await encryptMessage(vault,{v:1,kind:'text',text:'synthetic',sentAt:new Date().toISOString()});
    const transport=await FrameClient.connect(`ws://127.0.0.1:${server.port}/ws`);
    try {
      transport.send({type:'auth',roomId,deviceId:creator.publicBundle.deviceId,accessToken:token,release:'2026.11.03.2'});
      await transport.waitFor(frame=>frame.type==='ready');
      vi.spyOn(server.store,'insertMessage').mockImplementation(()=>{throw Object.assign(new Error('private fixture'),{code:'EIO'});});
      transport.send({type:'send',envelope});
      const response=await transport.waitFor(frame=>frame.type==='error');
      expect(response.code).toBe('INTERNAL_ERROR');
      expect(lookupFault(dir,response.faultId)).toMatchObject({stage:'send.store',source:'server',reason:'EIO',client_version:'2026.11.03.2'});
    } finally {transport.close();}
  });
  it('drains 40 signed outbox messages and their receipts without exceeding ingress capacity', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'quiet-room-bulk-replay-'));
    const server = await startServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true });
    cleanup.push(async () => { await server.close(); await rm(dataDir, { recursive: true, force: true }); });
    const [creator, joiner] = await Promise.all([generateIdentity(), generateIdentity()]);
    const creatorToken = randomBase64Url(32), joinerToken = randomBase64Url(32), secret = randomBase64Url(32);
    const { roomId } = server.store.createRoom(creator.publicBundle, creatorToken, randomBase64Url(32));
    const state = server.store.joinRoom(roomId, joiner.publicBundle, await createJoinProof(secret, joiner.publicBundle), joinerToken);
    const common = { v: 1 as const, roomId, pairingSecret: secret, members: state.members,
      creatorFingerprint: await bundleFingerprint(creator.publicBundle), lastSeq: 0, createdAt: new Date().toISOString() };
    const creatorVault: Vault = { ...common, accessToken: creatorToken, role: 'creator', identity: creator };
    const joinerVault: Vault = { ...common, accessToken: joinerToken, role: 'joiner', identity: joiner };
    const envelopes = await Promise.all(Array.from({ length: 40 }, (_, index) => encryptMessage(creatorVault,
      { v: 1, kind: 'text', text: `durable bulk ${index}`, sentAt: new Date().toISOString() })));
    const outbox = new Map(envelopes.map(envelope => [envelope.clientMsgId, envelope]));
    const receipts = new Map<string, Awaited<ReturnType<typeof createDeliveryReceipt>>>();
    const errors: string[] = [], connections: string[] = [];
    vi.stubGlobal('location', { protocol: 'http:', host: `127.0.0.1:${server.port}` });
    vi.stubGlobal('window', { setTimeout, clearTimeout, setInterval, clearInterval }); vi.stubGlobal('WebSocket', WebSocket);
    const callbacks = { connection: (value: string) => connections.push(value), presence: () => undefined,
      membership: () => undefined, message: () => undefined, sync: () => undefined, receipt: () => undefined,
      receiptSync: () => undefined, ack: () => undefined, receiptAck: () => undefined,
      error: (_message: string, code?: string) => { errors.push(code ?? 'unknown'); } };
    const sendMessages = () => { for (const envelope of outbox.values()) creatorSocket.sendEnvelope(envelope); };
    const sendReceipts = () => { for (const receipt of receipts.values()) joinerSocket.sendReceipt(receipt); };
    const creatorSocket = new RoomSocket(roomId, creatorToken, () => 0, () => 0, { ...callbacks,
      ready: sendMessages, writable: sendMessages, ack: id => { outbox.delete(id); },
    }, creator.publicBundle.deviceId);
    const joinerSocket = new RoomSocket(roomId, joinerToken, () => 0, () => 0, { ...callbacks,
      ready: () => undefined, writable: sendReceipts, receiptAck: id => { receipts.delete(id); },
      message: async message => { const receipt = await createDeliveryReceipt(joinerVault, message); receipts.set(receipt.clientMsgId, receipt); sendReceipts(); },
    }, joiner.publicBundle.deviceId);
    cleanup.unshift(async () => { creatorSocket.close(); joinerSocket.close(); });
    joinerSocket.connect(); await vi.waitFor(() => expect(connections).toContain('connected'));
    creatorSocket.connect();
    await vi.waitFor(() => {
      expect(outbox.size).toBe(0); expect(receipts.size).toBe(0);
      expect(server.store.roomState(roomId)).toMatchObject({ nextSeq: 40, nextReceiptSeq: 40 });
    }, { timeout: 10_000 });
    expect(connections).not.toContain('disconnected'); expect(errors).toEqual([]);
  });
  it('negotiates byte pages and stops oversized legacy backlog with an explicit upgrade', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'quiet-room-byte-sync-'));
    const server = await startServer({ port: 0, host: '127.0.0.1', dataDir, quiet: true });
    cleanup.push(async () => { await server.close(); await rm(dataDir, { recursive: true, force: true }); });
    const deviceId = crypto.randomUUID(), accessToken = randomBase64Url(32);
    const { roomId } = server.store.createRoom({ deviceId, encryptionKey: {}, signingKey: {} }, accessToken);
    for (let index = 0; index < 100; index++) server.store.insertMessage(roomId,
      { v: 1, roomId, senderId: deviceId, clientMsgId: crypto.randomUUID(), ciphertext: 'a'.repeat(128 * 1024) });
    const base = `http://127.0.0.1:${server.port}`;
    const page = await request(`${base}/api/rooms/${roomId}/window-sync?syncProtocol=byte-pages-v1`, { headers: { Authorization: `Bearer ${accessToken}` } });
    expect(page.hasMore).toBe(true); expect(page.messages.length).toBeLessThan(100);
    expect(Buffer.byteLength(JSON.stringify({ type: 'sync', ...page }))).toBeLessThanOrEqual(1024 ** 2);
    const legacyHttp = await fetch(`${base}/api/rooms/${roomId}/window-sync`, { headers: { Authorization: `Bearer ${accessToken}` } });
    expect(legacyHttp.status).toBe(409); expect(await legacyHttp.json()).toMatchObject({ code: 'SYNC_UPGRADE_REQUIRED' });
    const modern = await FrameClient.connect(`ws://127.0.0.1:${server.port}/ws`);
    modern.send({ type: 'auth', roomId, accessToken, deviceId, syncProtocol: 'byte-pages-v1' });
    await modern.waitFor(frame => frame.type === 'ready');
    const first = await modern.waitFor(frame => frame.type === 'sync');
    expect(first).toMatchObject({ hasMore: true, nextSeq: first.messages.at(-1).seq });
    modern.send({ type: 'sync', afterSeq: first.nextSeq });
    const next = await modern.waitFor(frame => frame.type === 'sync');
    expect(next.messages[0].seq).toBe(first.nextSeq + 1);
    modern.close();
    const legacy = await FrameClient.connect(`ws://127.0.0.1:${server.port}/ws`);
    const closed = new Promise<number>(resolve => legacy.socket.once('close', code => resolve(code)));
    legacy.send({ type: 'auth', roomId, accessToken, deviceId });
    expect(await legacy.waitFor(frame => frame.type === 'error')).toMatchObject({ code: 'SYNC_UPGRADE_REQUIRED' });
    expect(await closed).toBe(4403);
  });
  it('pairs two participants with device-bound credentials, verifies signed ciphertext, and commits a total order', async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'quiet-room-server-'));
    const server = await startServer({
      port: 0,
      host: '127.0.0.1',
      dataDir,
      quiet: true,
      webSocketHeartbeatMs: 500,
    });
    cleanup.push(async () => {
      await server.close();
      await rm(dataDir, { recursive: true, force: true });
    });
    const baseUrl = `http://127.0.0.1:${server.port}`;
    const wsUrl = `ws://127.0.0.1:${server.port}/ws`;
    const shell = await fetch(`${baseUrl}/`);
    expect(shell.status).toBe(200);
    expect(shell.headers.get('content-security-policy')).toContain(`ws://127.0.0.1:${server.port}`);
    expect(shell.headers.get('content-security-policy')).toContain("media-src 'self' blob:");
    expect(shell.headers.get('permissions-policy')).toContain('microphone=(self)');
    expect(shell.headers.get('permissions-policy')).toContain('camera=(self)');
    for (const missing of ['/assets/removed.js', '/assets/missing', '/space-avatars/missing', '/missing.css']) {
      const response = await fetch(baseUrl + missing);
      expect(response.status).toBe(404);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
    const navigation = await fetch(baseUrl + '/unlisted-client-route');
    expect(navigation.status).toBe(200);
    expect(navigation.headers.get('content-type')).toContain('text/html');
    await expect(request(`${baseUrl}/api/health`)).resolves.toMatchObject({ ok: true, database: true, storage: true });
    const creatorToken = randomBase64Url(32);
    const inviteToken = randomBase64Url(32);
    const joinerToken = randomBase64Url(32);
    const pairingSecret = randomBase64Url(32);
    const [creatorIdentity, joinerIdentity] = await Promise.all([generateIdentity(), generateIdentity()]);
    const capabilities = ['message-read-v1', ...Array.from({ length: 12 }, (_, index) => `cap-${index}`)];
    await expect(request(`${baseUrl}/api/rooms`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creatorBundle: creatorIdentity.publicBundle, accessToken: creatorToken, inviteToken,
        capabilities: Array.from({ length: 33 }, (_, index) => `cap-${index}`) }),
    })).rejects.toThrow('INVALID_ROOM_REQUEST');
    const room = await request(`${baseUrl}/api/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creatorBundle: creatorIdentity.publicBundle,
        accessToken: creatorToken,
        inviteToken,
        deviceName: 'Creator test device',
        capabilities,
      }),
    });
    const proof = await createJoinProof(pairingSecret, joinerIdentity.publicBundle);
    const joined = await request(`${baseUrl}/api/rooms/${room.roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${inviteToken}` },
      body: JSON.stringify({
        bundle: joinerIdentity.publicBundle,
        proof,
        deviceAccessToken: joinerToken,
        deviceName: 'Joiner test device',
      }),
    });
    expect(joined.members).toHaveLength(2);
    const joinedAgain = await request(`${baseUrl}/api/rooms/${room.roomId}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${inviteToken}` },
      body: JSON.stringify({
        bundle: joinerIdentity.publicBundle,
        proof,
        deviceAccessToken: joinerToken,
        deviceName: 'Joiner test device',
      }),
    });
    expect(joinedAgain.members).toHaveLength(2);

    const creatorMember: RoomMember = joined.members.find((member: RoomMember) => member.role === 'creator');
    const joinerMember: RoomMember = joined.members.find((member: RoomMember) => member.role === 'joiner');
    const common = {
      v: 1 as const,
      roomId: room.roomId,
      pairingSecret,
      creatorFingerprint: await bundleFingerprint(creatorIdentity.publicBundle),
      members: [creatorMember, joinerMember],
      lastSeq: 0,
      createdAt: new Date().toISOString(),
    };
    const creatorVault: Vault = { ...common, accessToken: creatorToken, role: 'creator', identity: creatorIdentity };
    const joinerVault: Vault = { ...common, accessToken: joinerToken, role: 'joiner', identity: joinerIdentity };
    const creatorClient = await FrameClient.connect(wsUrl);
    const joinerClient = await FrameClient.connect(wsUrl);
    cleanup.unshift(async () => {
      creatorClient.close();
      joinerClient.close();
    });
    creatorClient.send({
      type: 'auth', roomId: room.roomId, accessToken: creatorToken,
      deviceId: creatorIdentity.publicBundle.deviceId, afterSeq: 0, afterReceiptSeq: 0,
    });
    joinerClient.send({
      type: 'auth', roomId: room.roomId, accessToken: joinerToken,
      deviceId: joinerIdentity.publicBundle.deviceId, afterSeq: 0, afterReceiptSeq: 0,
    });
    await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'ready'),
      joinerClient.waitFor((frame) => frame.type === 'ready'),
    ]);

    const [creatorInitialPresence, joinerInitialPresence] = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(creatorInitialPresence.roles).toEqual({ creator: false, joiner: false });
    expect(joinerInitialPresence.roles).toEqual({ creator: false, joiner: false });

    creatorClient.send({ type: 'presence', view: 'chat' });
    const creatorEntered = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(creatorEntered.every((frame) => frame.roles.creator && !frame.roles.joiner)).toBe(true);

    joinerClient.send({ type: 'presence', view: 'chat' });
    const bothEntered = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(bothEntered.every((frame) => frame.roles.creator && frame.roles.joiner)).toBe(true);

    creatorClient.send({ type: 'presence', view: 'chat', role: 'joiner' });
    const invalidPresence = await creatorClient.waitFor((frame) => frame.type === 'error' && frame.code === 'INVALID_PRESENCE');
    expect(invalidPresence.message).toBe('聊天页面状态格式不正确');

    creatorClient.send({ type: 'presence', view: 'away' });
    const creatorLeft = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(creatorLeft.every((frame) => !frame.roles.creator && frame.roles.joiner)).toBe(true);
    expect(creatorLeft[0].lastSeen.creator).toBeGreaterThan(Date.now() - 5000);
    expect(creatorLeft[0].lastSeen.joiner).toBeGreaterThan(Date.now() - 5000);
    expect(creatorLeft[1].lastSeen.creator).toBe(creatorLeft[0].lastSeen.creator);

    const secretText = 'SERVER_MUST_NEVER_SEE_THIS_PLAINTEXT';
    const firstEnvelope = await encryptMessage(creatorVault, {
      v: 1,
      kind: 'text',
      text: secretText,
      sentAt: new Date().toISOString(),
    });
    creatorClient.send({ type: 'send', envelope: firstEnvelope });
    const [firstAck, firstDelivery] = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'ack' && frame.clientMsgId === firstEnvelope.clientMsgId),
      joinerClient.waitFor((frame) => frame.type === 'message' && frame.envelope.clientMsgId === firstEnvelope.clientMsgId),
    ]);
    expect(firstAck.seq).toBe(1);
    expect(firstDelivery.seq).toBe(1);

    creatorClient.send({ type: 'presence', view: 'chat' });
    const creatorReturned = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(creatorReturned.every((frame) => frame.roles.creator && frame.roles.joiner)).toBe(true);

    const receipt = await createDeliveryReceipt(joinerVault, firstDelivery);
    joinerClient.send({ type: 'receipt', receipt });
    const [receiptAck, deliveredReceipt] = await Promise.all([
      joinerClient.waitFor((frame) => frame.type === 'receiptAck' && frame.clientMsgId === firstEnvelope.clientMsgId),
      creatorClient.waitFor((frame) => frame.type === 'receipt' && frame.receipt.clientMsgId === firstEnvelope.clientMsgId),
    ]);
    expect(receiptAck.receiptSeq).toBe(1);
    expect(deliveredReceipt.receiptSeq).toBe(1);
    joinerClient.send({ type: 'receipt', receipt });
    const duplicateReceiptAck = await joinerClient.waitFor(
      (frame) => frame.type === 'receiptAck' && frame.clientMsgId === firstEnvelope.clientMsgId,
    );
    expect(duplicateReceiptAck.receiptSeq).toBe(1);

    creatorClient.send({ type: 'send', envelope: firstEnvelope });
    const duplicateAck = await creatorClient.waitFor((frame) => frame.type === 'ack' && frame.clientMsgId === firstEnvelope.clientMsgId);
    expect(duplicateAck.seq).toBe(1);

    const secondEnvelope = await encryptMessage(joinerVault, {
      v: 1,
      kind: 'text',
      text: 'reply',
      sentAt: new Date().toISOString(),
    });
    joinerClient.send({ type: 'send', envelope: secondEnvelope });
    const secondDelivery = await creatorClient.waitFor((frame) => frame.type === 'message' && frame.envelope.clientMsgId === secondEnvelope.clientMsgId);
    expect(secondDelivery.seq).toBe(2);

    const thirdEnvelope = await encryptMessage(joinerVault, {
      v: 1,
      kind: 'text',
      text: 'third',
      sentAt: new Date().toISOString(),
    });
    const fourthEnvelope = await encryptMessage(joinerVault, {
      v: 1,
      kind: 'text',
      text: 'fourth',
      sentAt: new Date().toISOString(),
    });
    joinerClient.send({ type: 'send', envelope: thirdEnvelope });
    joinerClient.send({ type: 'send', envelope: fourthEnvelope });
    const thirdDelivery = await creatorClient.waitFor((frame) => frame.type === 'message' && frame.envelope.clientMsgId === thirdEnvelope.clientMsgId);
    const fourthDelivery = await creatorClient.waitFor((frame) => frame.type === 'message' && frame.envelope.clientMsgId === fourthEnvelope.clientMsgId);
    expect([thirdDelivery.seq, fourthDelivery.seq]).toEqual([3, 4]);

    const reconnectClient = await FrameClient.connect(wsUrl);
    cleanup.unshift(async () => reconnectClient.close());
    reconnectClient.send({
      type: 'auth',
      roomId: room.roomId,
      accessToken: joinerToken,
      deviceId: joinerIdentity.publicBundle.deviceId,
      afterSeq: 1,
      afterReceiptSeq: 0,
    });
    const [resumedMessages, resumedReceipts] = await Promise.all([
      reconnectClient.waitFor((frame) => frame.type === 'sync'),
      reconnectClient.waitFor((frame) => frame.type === 'receiptSync'),
    ]);
    expect(resumedMessages.messages.map((message: { seq: number }) => message.seq)).toEqual([2, 3, 4]);
    expect(resumedReceipts.receipts).toHaveLength(1);
    expect(new Set(resumedMessages.messages.map((message: { envelope: { clientMsgId: string } }) => message.envelope.clientMsgId)).size).toBe(3);
    const reconnectPresence = await reconnectClient.waitFor((frame) => frame.type === 'presence');
    expect(reconnectPresence.roles).toEqual({ creator: true, joiner: true });

    reconnectClient.send({ type: 'presence', view: 'chat' });
    const bothJoinerSocketsEntered = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
      reconnectClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(bothJoinerSocketsEntered.every((frame) => frame.roles.creator && frame.roles.joiner)).toBe(true);

    joinerClient.send({ type: 'presence', view: 'away' });
    const oneJoinerSocketRemains = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
      reconnectClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(oneJoinerSocketRemains.every((frame) => frame.roles.creator && frame.roles.joiner)).toBe(true);

    reconnectClient.send({ type: 'presence', view: 'away' });
    const allJoinerSocketsLeft = await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence'),
      joinerClient.waitFor((frame) => frame.type === 'presence'),
      reconnectClient.waitFor((frame) => frame.type === 'presence'),
    ]);
    expect(allJoinerSocketsLeft.every((frame) => frame.roles.creator && !frame.roles.joiner)).toBe(true);

    joinerClient.send({ type: 'presence', view: 'chat' });
    await Promise.all([
      creatorClient.waitFor((frame) => frame.type === 'presence' && frame.roles.creator && frame.roles.joiner),
      joinerClient.waitFor((frame) => frame.type === 'presence' && frame.roles.creator && frame.roles.joiner),
      reconnectClient.waitFor((frame) => frame.type === 'presence' && frame.roles.creator && frame.roles.joiner),
    ]);

    const database = await readFile(path.join(dataDir, 'quiet-room.sqlite'));
    const wal = await readFile(path.join(dataDir, 'quiet-room.sqlite-wal')).catch(() => Buffer.alloc(0));
    const persisted = Buffer.concat([database, wal]);
    expect(persisted.includes(Buffer.from(secretText))).toBe(false);
    expect(persisted.includes(Buffer.from(creatorToken))).toBe(false);
    expect(persisted.includes(Buffer.from(inviteToken))).toBe(false);
    expect(persisted.includes(Buffer.from(joinerToken))).toBe(false);

    creatorClient.close();
    const creatorDisconnected = await Promise.all([
      joinerClient.waitFor((frame) => frame.type === 'presence' && !frame.roles.creator),
      reconnectClient.waitFor((frame) => frame.type === 'presence' && !frame.roles.creator),
    ]);
    expect(creatorDisconnected.every((frame) => frame.roles.joiner)).toBe(true);

    joinerClient.send({ type: 'presence', view: 'away' });
    await Promise.all([
      joinerClient.waitFor((frame) => frame.type === 'presence' && !frame.roles.creator && !frame.roles.joiner),
      reconnectClient.waitFor((frame) => frame.type === 'presence' && !frame.roles.creator && !frame.roles.joiner),
    ]);

    const unresponsiveClient = await FrameClient.connect(wsUrl, { autoPong: false });
    cleanup.unshift(async () => unresponsiveClient.close());
    unresponsiveClient.send({
      type: 'auth',
      roomId: room.roomId,
      accessToken: joinerToken,
      deviceId: joinerIdentity.publicBundle.deviceId,
      afterSeq: 4,
      afterReceiptSeq: 1,
    });
    await unresponsiveClient.waitFor((frame) => frame.type === 'ready');
    expect((await unresponsiveClient.waitFor((frame) => frame.type === 'presence')).roles).toEqual({
      creator: false,
      joiner: false,
    });
    unresponsiveClient.send({ type: 'presence', view: 'chat' });
    await Promise.all([
      joinerClient.waitFor((frame) => frame.type === 'presence' && frame.roles.joiner),
      reconnectClient.waitFor((frame) => frame.type === 'presence' && frame.roles.joiner),
    ]);
    const heartbeatExpired = await Promise.all([
      joinerClient.waitFor((frame) => frame.type === 'presence' && !frame.roles.joiner),
      reconnectClient.waitFor((frame) => frame.type === 'presence' && !frame.roles.joiner),
    ]);
    expect(heartbeatExpired.every((frame) => !frame.roles.creator)).toBe(true);
  });
});
