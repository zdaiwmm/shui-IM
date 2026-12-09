import { isLinkPreview, type LinkPreview } from './link-preview-data';
import { isArchiveCheckpointRef, type ArchiveCheckpoint } from './archive-checkpoint';
import { archiveObjectHash, type ArchiveObject } from './room-archive-crypto';
import type { RoomArchiveState } from './room-archive';
import { uiLiteral, uiTemplate } from './language';
import { cancelCipherTransfer } from './cipher-transfer';
import { recoverDatabaseRead } from './database-recovery';
import { sha256 } from '@noble/hashes/sha2.js';
import { compareOutboxItems } from './outbox-order';
import { isWindowMessage, expiredMessage, retentionBoundary, validRetentionBoundary, MLS_WINDOW_MESSAGES } from './message-window';
import { mergeHistoryProjection } from './history-projection';
import { mediaCacheBudget, mediaCacheEvictions, MEDIA_CACHE_FILE_BYTES, type MediaCacheEntry } from './media-cache-policy';
import { attachmentBlobIds, staleMediaActivity } from './media-retention';
import { argon2id } from 'hash-wasm';
import { derivePasswordCredential, isPasswordCredential, validPasswordKdf, wrapPasswordMaster, unwrapPasswordMaster, type LocalCredentialResult } from './password-protection';
import { fromBase64Url, toBase64Url } from './base64';
import { canonicalStringify } from './canonical';
import { clearDraftCheckpoints, openDraftCheckpoint, type DraftSubmission } from './draft-checkpoint';
import { normalizeMemeIndex, MAX_MEME_FAVORITES, MAX_MEME_LIBRARY_BYTES, MAX_MEME_BYTES, MEME_TYPES, type MemeFavorite } from './meme-media';
import { MAX_PACK_BYTES, MAX_PACK_ITEMS, MAX_PACK_LIBRARY_BYTES, MAX_STICKER_PACKS, type StickerPack } from './sticker-library';
import { downloadBlob } from './download';
import { encryptMessage, generateIdentity } from './crypto';
import { createRecoveryRequest } from './mls';
import { isMessagePayload, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES } from './message-payload';
import { isGalleryMediaPayload, isVideoFile } from './video-media';
import { galleryCurationKey, normalizeGalleryCurationRecords, type GalleryCurationRecord } from './gallery-curation';
import { normalizeAttachmentFavorites, type AttachmentFavorite } from './attachment-favorites';
import type { CloudRecoveryBundle } from './backup-types';
import { parseCloudRecoveryCode } from './backup-crypto';
import {
  createPlatformCredential,
  isPlatformVaultCancellation,
  unlockPlatformCredential,
  UnlockStageError,
  takeBrowserAccessPrf,
  type PlatformCredentialResult,
} from './platform-vault';
import type {
  DecryptedMessage,
  DeliveryReceipt,
  ImageUploadPlan,
  LegacyStoredVault,
  OutboxItem,
  PlatformCredentialRecord,
  RecoveryExport,
  StoredPlatformVault,
  StoredPasswordVault,
  StoredRecoveryVault,
  StoredVault,
  Vault,
  VaultKdf,
} from './types';

const DB_NAME = 'quiet-room';
const DB_VERSION = 18;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const PLATFORM_PAYLOAD_AAD = encoder.encode('quiet-room-vault-payload-v2');
const MAX_LEGACY_VAULT_CIPHERTEXT_LENGTH = 2 * 1024 * 1024;
// A crash-safe archive checkpoint can contain one full 2 MiB attachment chunk,
// encoded and encrypted again inside the vault (~5 MiB of base64url). Leave
// bounded room for its manifest, MLS state and other existing vault metadata.
const MAX_VAULT_PAYLOAD_CIPHERTEXT_LENGTH = 8 * 1024 * 1024;

const SPACE_SELECTION = 'quiet-room:space';
function savedSpace(): string {
  try { return sessionStorage.getItem(SPACE_SELECTION) || localStorage.getItem(SPACE_SELECTION) || 'current'; }
  catch { return 'current'; }
}
let selectedSpace = savedSpace();
export function currentSpaceId(): string { return selectedSpace; }
export function vaultSpaceId(stored: StoredVault): string { return stored.spaceId ?? 'current'; }
export async function selectLocalSpace(id: string): Promise<void> {
  if (id !== 'current' && !/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error(uiLiteral('密室编号不正确'));
  await withVaultLifecycle(async () => { selectedSpace = id; });
}
function rememberSpace(id: string): void {
  try { sessionStorage.setItem(SPACE_SELECTION, id); } catch { /* Try the durable selection independently. */ }
  try { localStorage.setItem(SPACE_SELECTION, id); } catch { /* This tab retains its own selection. */ }
}
export async function localSpaceExists(id: string): Promise<boolean> {
  return (await transaction('vault', 'readonly', store => store.get(id))) !== undefined;
}


export type VaultSession = {
  /** Ephemeral, client-only rendezvous material from this native unlock. */
  browserAccessPrf?: Uint8Array<ArrayBuffer>;
  vault: Vault;
  key: CryptoKey;
  stored: StoredVault;
};

/** A lease for one complete read/derive/write operation, never for a DB put alone. */
export type VaultMutation = { readonly session: VaultSession; readonly id: symbol };
let vaultLifecycle: Promise<unknown> = Promise.resolve();
let activeVaultMutation: VaultMutation | undefined;
const deviceCredentials = new WeakMap<VaultSession, { record: PlatformCredentialRecord; proof: Uint8Array<ArrayBuffer> }>();

function retainDeviceCredential(session: VaultSession, record: PlatformCredentialRecord, proof: Uint8Array<ArrayBuffer>): void {
  const previous = deviceCredentials.get(session);
  previous?.proof.fill(0);
  deviceCredentials.set(session, { record, proof });
}

/** Copy of the passkey proof that opened this session. The stored copy stays usable. */
export function cloneDeviceCredential(session: VaultSession): PlatformCredentialResult | null {
  const held = deviceCredentials.get(session);
  return held ? { record: held.record, prfOutput: held.proof.slice(), browserAccessPrf: session.browserAccessPrf?.slice() } : null;
}

export function releaseDeviceCredential(session: VaultSession): void {
  const held = deviceCredentials.get(session);
  if (!held) return;
  held.proof.fill(0);
  deviceCredentials.delete(session);
}

// Serialize read/derive/commit across tabs. Each session keeps its immutable slot;
// changing this tab's selection never changes an existing session's write target.
function withVaultLifecycle<T>(operation: () => Promise<T>): Promise<T> {
  const next = vaultLifecycle.catch(() => undefined).then(async () =>
    typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request('quiet-room:vault:current', operation)
      : operation());
  vaultLifecycle = next;
  return next;
}

function sameStoredVault(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function staleVaultError(): Error {
  return new Error(uiLiteral('本机会话已在其它窗口或设备流程中更新，请锁定后重新解锁'));
}

function putCurrentVault(tx: IDBTransaction, next: StoredVault, expected?: StoredVault): void {
  const store = tx.objectStore('vault');
  const id = expected ? vaultSpaceId(expected) : next.spaceId ?? selectedSpace;
  next.spaceId = id;
  if (!expected) { store.put(next, id); return; }
  const request = store.get(id);
  request.onsuccess = () => {
    if (!sameStoredVault(request.result, expected)) { tx.abort(); return; }
    store.put(next, id);
  };
}

async function installStoredVault(next: StoredVault, expected?: StoredVault, roomProtectionRevision?: string,
  guards: StoredVault[] = [], isActive: () => boolean = () => true, signal?: AbortSignal): Promise<void> {
  if (!validateStoredVault(next)) throw new Error(uiLiteral('本机保险库格式不受支持，本次更改未保存'));
  const database = await openDatabase();
  if (!isActive() || signal?.aborted) { database.close(); throw new DOMException(uiLiteral('保险库创建流程已经结束'), 'AbortError'); }
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(roomProtectionRevision ? ['vault', 'security'] : ['vault'], 'readwrite');
    const abort = () => { try { tx.abort(); } catch { /* Already committed. */ } };
    const release = () => { signal?.removeEventListener('abort', abort); database.close(); };
    signal?.addEventListener('abort', abort, { once: true });
    for (const guard of guards) {
      const request = tx.objectStore('vault').get(vaultSpaceId(guard));
      request.onsuccess = () => { if (!isActive() || !sameStoredVault(request.result, guard)) tx.abort(); };
    }
    if (roomProtectionRevision) {
      const request = tx.objectStore('security').get('room-protection-v2');
      request.onsuccess = () => {
        if (!isActive() || request.result?.revision !== roomProtectionRevision) { tx.abort(); return; }
        putCurrentVault(tx, next, expected);
      };
    } else putCurrentVault(tx, next, expected);
    tx.oncomplete = () => { release(); resolve(); };
    tx.onabort = () => { release(); reject(signal?.reason ?? tx.error ?? staleVaultError()); };
    tx.onerror = () => { release(); reject(signal?.reason ?? tx.error ?? new Error(uiLiteral('保险库写入失败'))); };
  });
}

export async function withVaultMutation<T>(
  session: VaultSession,
  operation: (mutation: VaultMutation) => Promise<T>,
): Promise<T> {
  return withVaultLifecycle(async () => {
    if (!sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(session.stored)), session.stored)) throw staleVaultError();
    const mutation: VaultMutation = { session, id: Symbol('vault-mutation') };
    activeVaultMutation = mutation;
    try {
      return await operation(mutation);
    } finally {
      activeVaultMutation = undefined;
    }
  });
}

function ownsVaultMutation(session: VaultSession, mutation?: VaultMutation): boolean {
  return Boolean(mutation && mutation.session === session && activeVaultMutation === mutation);
}

type StoredHistory = {
  id: string;
  roomId: string;
  seq: number;
  iv: string;
  ciphertext: string;
};

type StoredLocalRecord = {
  id: string;
  roomId: string;
  iv: string;
  ciphertext: string;
};

type StoredMediaChunk = {
  id: string;
  roomId: string;
  blobKey: string;
  blobId: string;
  index: number;
  bytes: ArrayBuffer;
  cachedAt: number;
  iv?: Uint8Array<ArrayBuffer>;
  mimeType?: string;
};

type LocalStore = 'linkVideos' | 'linkVideoParts' | 'privateCatalog' | 'privateArchiveStaging' | 'privateMedia' | 'privateArchive' | 'outbox' | 'receiptOutbox' | 'uploads' | 'preferences' | 'memeFavorites';

export type ChatScrollAnchor = {
  clientMsgId: string;
  seq: number;
  offset: number;
  pinnedToBottom: boolean;
};

export type UiPreferences = {
  composerDraft?: string;
  chatAnchor?: ChatScrollAnchor;
  chatVisibleThrough?: number;
  privateArchiveAnchor?: {id:string;offset:number};
  recoveryReminderDismissed?: boolean;
  entranceCardDismissed?: boolean;
  hiddenAlbumHintDismissed?: boolean;
  historyImportDismissed?: boolean;
  recoveryShieldHintSeen?: boolean;
  /** Device-local chat projection; it never mutates encrypted room history. */
  hiddenChatMessageIds?: string[];
  /** GIFs sent without expressionKind still use the GIF box on this device. */
  gifChatMessageIds?: string[];
  /** Device-local Safe ordering/removal projection. */
  galleryCuration?: GalleryCurationRecord[];
  attachmentFavorites?: AttachmentFavorite[];
};

type UnlockThrottle = {
  failures: number;
  nextAllowedAt: number;
};

function openDatabase(): Promise<IDBDatabase> {
  return recoverDatabaseRead(() => openDatabaseOnce());
}

function openDatabaseOnce(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    let blocked=false;
    let upgrading=false;
    request.onblocked=()=>{blocked=true;reject(new Error(uiLiteral('请关闭或刷新其他标签页后重试，本机数据仍保留')));};
    request.onupgradeneeded = () => {
      upgrading=true;
      const database = request.result;
      if (!database.objectStoreNames.contains('restoredGallery')) {
        const gallery = database.createObjectStore('restoredGallery', { keyPath: 'id' });
        gallery.createIndex('roomId', 'roomId', { unique: false });
        gallery.createIndex('roomSeq', ['roomId', 'seq'], { unique: false });
      }
      if (!database.objectStoreNames.contains('galleryHistory')) {
        const galleryHistory = database.createObjectStore('galleryHistory', { keyPath: 'id' });
        galleryHistory.createIndex('roomId', 'roomId', { unique: false });
        galleryHistory.createIndex('roomSeq', ['roomId', 'seq'], { unique: false });
      }
      if (!database.objectStoreNames.contains('vault')) database.createObjectStore('vault');
      if (!database.objectStoreNames.contains('spaces')) database.createObjectStore('spaces');
      if (!database.objectStoreNames.contains('history')) {
        const history = database.createObjectStore('history', { keyPath: 'id' });
        history.createIndex('roomId', 'roomId', { unique: false });
        history.createIndex('roomSeq', ['roomId', 'seq'], { unique: false });
      } else {
        const history = request.transaction!.objectStore('history');
        if (!history.indexNames.contains('roomSeq')) history.createIndex('roomSeq', ['roomId', 'seq'], { unique: false });
      }
      if (!database.objectStoreNames.contains('mediaChunks')) {
        const mediaChunks = database.createObjectStore('mediaChunks', { keyPath: 'id' });
        mediaChunks.createIndex('roomId', 'roomId', { unique: false });
        mediaChunks.createIndex('blobKey', 'blobKey', { unique: false });
      }
      if (!database.objectStoreNames.contains('mediaCacheEntries')) {
        const entries = database.createObjectStore('mediaCacheEntries', { keyPath: 'id' });
        entries.createIndex('roomId', 'roomId', { unique: false });
        const grouped = new Map<string, MediaCacheEntry>();
        const scan = request.transaction!.objectStore('mediaChunks').openCursor();
        scan.onsuccess = () => {
          const cursor = scan.result;
          if (!cursor) {
            let total = [...grouped.values()].reduce((sum, entry) => sum + entry.bytes, 0);
            for (const entry of [...grouped.values()].sort((a, b) => a.usedAt - b.usedAt)) {
              if (total <= 1024 ** 3) { entries.put(entry); continue; }
              total -= entry.bytes;
              const old = request.transaction!.objectStore('mediaChunks');
              const remove = old.index('blobKey').openKeyCursor(IDBKeyRange.only(entry.id));
              remove.onsuccess = () => { const item = remove.result; if (item) { old.delete(item.primaryKey); item.continue(); } };
            }
            return;
          }
          const record = cursor.value as StoredMediaChunk;
          const entry = grouped.get(record.blobKey) ?? { id: record.blobKey, roomId: record.roomId, bytes: 0, usedAt: 0 };
          entry.bytes += record.bytes?.byteLength ?? 0;
          entry.usedAt = Math.max(entry.usedAt, record.cachedAt || 0);
          grouped.set(entry.id, entry); cursor.continue();
        };
      }
      for (const storeName of ['outbox', 'receiptOutbox', 'uploads', 'preferences', 'memeFavorites', 'privateArchive', 'privateMedia', 'privateArchiveStaging', 'privateCatalog', 'linkVideos', 'linkVideoParts'] as const) {
        if (!database.objectStoreNames.contains(storeName)) {
          const store = database.createObjectStore(storeName, { keyPath: 'id' });
          store.createIndex('roomId', 'roomId', { unique: false });
        }
      }
      if (!database.objectStoreNames.contains('security')) database.createObjectStore('security');
    };
    // Schema changes can write. Never replay an upgrade after an uncertain abort.
    request.onerror = () => {
      if (request.error?.name === 'VersionError') {
        reject(new DOMException(uiLiteral('本机数据已由新版密室更新。请刷新页面，或使用最新版应用重新打开。'), 'VersionError'));
      } else {
        reject(upgrading ? new Error(request.error?.message ?? 'Database upgrade failed', { cause: request.error }) : request.error);
      }
    };
    request.onsuccess = () => { if(blocked){request.result.close();return;}request.result.onversionchange = () => request.result.close(); resolve(request.result); };
  });
}

/** Probe an atomic temporary write before offering new local protection. */
export async function assertPasswordProtectionEnvironment(): Promise<void> {
  if (!window.isSecureContext) throw new Error(uiLiteral('请通过浏览器信任的安全连接打开此页面'));
  if (!globalThis.crypto?.subtle || typeof globalThis.crypto.getRandomValues !== 'function' || typeof globalThis.crypto.randomUUID !== 'function') throw new Error(uiLiteral('此浏览器无法使用所需的本机加密，请换用支持的浏览器'));
  if (typeof indexedDB === 'undefined') throw new Error(uiLiteral('此浏览器无法保存本机加密数据，请检查存储权限'));
  try {
    const database = await openDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction('vault', 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error ?? new Error(uiLiteral('无法保存本机数据')));
        try {
          const store = tx.objectStore('vault'), key = `quiet-room:storage-probe:${crypto.randomUUID()}`;
          store.put(1, key); store.delete(key);
        } catch (cause) { tx.abort(); reject(cause); }
      });
    } finally { database.close(); }
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'VersionError') throw cause;
    throw new Error(uiLiteral('此浏览器暂时无法保存本机加密数据，请检查存储权限或可用容量后重试'));
  }
}

async function transaction<T>(
  storeName: 'spaces' | 'vault' | 'history' | 'galleryHistory' | 'restoredGallery' | 'mediaChunks' | 'mediaCacheEntries' | 'security' | LocalStore,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
  expectedVault?: StoredVault | (() => StoredVault),
): Promise<T> {
  const execute = async (): Promise<T> => {
    const database = await (mode === 'readonly' ? openDatabaseOnce() : openDatabase());
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = database.transaction(expectedVault ? [storeName, 'vault'] : storeName, mode);
        let stale = false;
        if (expectedVault) {
          const snapshot = () => typeof expectedVault === 'function' ? expectedVault() : expectedVault;
          const current = tx.objectStore('vault').get(vaultSpaceId(snapshot()));
          current.onsuccess = () => { if (!sameStoredVault(current.result, snapshot())) { stale = true; tx.abort(); } };
        }
        let request: IDBRequest<T>;
        try { request = action(tx.objectStore(storeName)); }
        catch (cause) { tx.abort(); reject(cause); return; }
        // A stale-session abort also aborts requests. Report the actual owner error.
        tx.onabort = () => reject(stale ? staleVaultError() : tx.error ?? request.error ?? new Error(uiLiteral('本机数据读取失败')));
        tx.oncomplete = () => resolve(request.result);
      });
    } finally { database.close(); }
  };
  // A fresh read can safely restart from durable data. Writes execute once.
  return mode === 'readonly' ? recoverDatabaseRead(execute) : execute();
}

/** New-room browser key is separate from legacy personal roots and never exported. */
export async function readRoomProtection(): Promise<import('./browser-room-key').RoomProtection | null> {
  return (await transaction<import('./browser-room-key').RoomProtection | undefined>('security', 'readonly', store => store.get('room-protection-v2'))) ?? null;
}
export async function replaceRoomProtection(expected: import('./browser-room-key').RoomProtection | null, next: import('./browser-room-key').RoomProtection): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction('security', 'readwrite'), store = tx.objectStore('security');
    const current = store.get('room-protection-v2');
    current.onsuccess = () => { if (canonicalStringify(current.result ?? null) !== canonicalStringify(expected)) tx.abort(); else store.put(next, 'room-protection-v2'); };
    tx.oncomplete = () => { database.close(); resolve(); };
    tx.onabort = () => { database.close(); reject(new Error(uiLiteral('另一页面已修改本机保护，请重试'))); };
    tx.onerror = () => { database.close(); reject(tx.error); };
  });
}

/** Explicit destructive reset from the locked help dialog; never an unlock or
 * password reset. A single transaction removes every local room and its keys. */
export async function clearAllRoomBrowserData(expected: import('./browser-room-key').RoomProtection): Promise<void> {
  await withVaultLifecycle(async () => {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const names = [...database.objectStoreNames], tx = database.transaction(names, 'readwrite');
      const request = tx.objectStore('security').get('room-protection-v2');
      request.onsuccess = () => {
        if (canonicalStringify(request.result ?? null) !== canonicalStringify(expected)) { tx.abort(); return; }
        for (const name of names) tx.objectStore(name).clear();
      };
      tx.oncomplete = () => { database.close(); resolve(); };
      tx.onabort = () => { database.close(); reject(tx.error ?? new Error(uiLiteral('本机保护已改变，请重新打开后再清除'))); };
    });
    selectedSpace = 'current';
    for (const name of ['localStorage', 'sessionStorage'] as const) {
      try {
        const storage = window[name];
        for (let index = storage.length - 1; index >= 0; index--) {
          const key = storage.key(index); if (key?.startsWith('quiet-room:')) storage.removeItem(key);
        }
      } catch { /* The committed key/data deletion remains authoritative. */ }
    }
    try { localStorage.setItem('quiet-room:room-data-cleared', crypto.randomUUID()); } catch { /* Vault CAS still rejects stale writes. */ }
  });
}

/** Personal roots are deliberately outside room vaults and all cloud checkpoint serializers. */
export async function readPersonalIdentity(id?: string): Promise<import('./personal-identity-vault').StoredPersonalIdentity | null> {
  const { validStoredPersonalIdentity } = await import('./personal-identity-vault');
  const selected = id ?? await transaction<string | undefined>('security', 'readonly', store => store.get('chamber:personal-current'));
  if (!selected) return null;
  const stored = await transaction('security', 'readonly', store => store.get(`chamber:personal:${selected}`));
  if (!validStoredPersonalIdentity(stored) || stored.identity.id !== selected) throw new Error(uiLiteral('本机身份保管数据损坏，请保留数据并使用自己的助记词恢复'));
  return stored;
}

/** Insert only: never overwrite another tab's identity or replace its encryption wrapper. */
export async function saveNewPersonalIdentity(stored: import('./personal-identity-vault').StoredPersonalIdentity): Promise<void> {
  const { validStoredPersonalIdentity } = await import('./personal-identity-vault');
  if (!validStoredPersonalIdentity(stored)) throw new Error(uiLiteral('身份保管数据不正确'));
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction('security', 'readwrite'), store = tx.objectStore('security');
    let conflict = false;
    tx.oncomplete = () => { database.close(); resolve(); };
    tx.onabort = () => { database.close(); reject(conflict ? new Error(uiLiteral('另一页面已经创建身份，请重新打开并使用已有身份')) : tx.error ?? new Error(uiLiteral('身份未能保存'))); };
    const current = store.get('chamber:personal-current');
    current.onsuccess = () => {
      if (current.result) { conflict = true; tx.abort(); return; }
      store.add(stored, `chamber:personal:${stored.identity.id}`);
      store.add(stored.identity.id, 'chamber:personal-current');
    };
  });
  const readback = await readPersonalIdentity(stored.identity.id);
  if (JSON.stringify(readback) !== JSON.stringify(stored)) throw new Error(uiLiteral('身份保存回读不一致'));
}

/** Explicit full-mnemonic recovery may replace only this identity's protection.
 * It never rewrites or deletes any room vault, history or other identity. */
export async function replacePersonalIdentityProtection(expected:import('./personal-identity-vault').StoredPersonalIdentity,next:import('./personal-identity-vault').StoredPersonalIdentity,signal?:AbortSignal):Promise<void> {
  signal?.throwIfAborted();
  const {validStoredPersonalIdentity}=await import('./personal-identity-vault');
  if(!validStoredPersonalIdentity(expected)||!validStoredPersonalIdentity(next)||canonicalStringify(expected.identity)!==canonicalStringify(next.identity))throw new Error(uiLiteral('不能替换其他身份的应用锁'));
  const database=await openDatabase();
  if(signal?.aborted){database.close();signal.throwIfAborted();}
  await new Promise<void>((resolve,reject)=>{
    const tx=database.transaction('security','readwrite'),store=tx.objectStore('security'),id=`chamber:personal:${expected.identity.id}`;let stale=false;
    const abort=()=>{try{tx.abort();}catch{/* Already committed or aborted. */}};
    signal?.addEventListener('abort',abort,{once:true});
    const finish=()=>{signal?.removeEventListener('abort',abort);database.close();};
    const current=store.get(id);current.onsuccess=()=>{if(signal?.aborted||canonicalStringify(current.result)!==canonicalStringify(expected)){stale=!signal?.aborted;tx.abort();return;}store.put(next,id);};
    tx.oncomplete=()=>{finish();resolve();};tx.onabort=()=>{finish();reject(signal?.aborted?signal.reason:stale?new Error(uiLiteral('身份应用锁已被另一页面更新，请重新开始')):tx.error??new Error(uiLiteral('身份应用锁未能保存')));};
  });
  if(canonicalStringify(await readPersonalIdentity(next.identity.id))!==canonicalStringify(next))throw new Error(uiLiteral('身份应用锁保存回读不一致'));
}

/** Legacy records retain their room namespace. Independent root-recovered
 * devices never overwrite ciphertext encrypted under another local master. */
function localDataScope(vault: Pick<Vault, 'roomId' | 'localDataScope'>): string {
  if (!vault.localDataScope) return vault.roomId;
  if (!/^[0-9a-f-]{36}(?::private:[0-9a-f-]{36})?$/i.test(vault.localDataScope)) throw new Error(uiLiteral('本机数据范围不正确'));
  return vault.localDataScope;
}

function mediaBlobKey(roomId: string, blobId: string): string {
  return `${roomId}\u0000${blobId}`;
}

/** Large recovery manifests stay outside the frequently rewritten room payload.
 * Ciphertext is durable before the small pending reference or network mutation. */
export async function saveChamberRecoveryManifest(session: VaultSession, requestId: string, value: unknown, signal: AbortSignal): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) throw new Error(uiLiteral('恢复请求编号不正确'));
  const id = `chamber:history-job:${vaultSpaceId(session.stored)}:${requestId}`;
  const raw = encoder.encode(canonicalStringify(value)), iv = crypto.getRandomValues(new Uint8Array(12));
  try {
    if (raw.length > 8 * 1024 ** 2) throw new Error(uiLiteral('恢复范围超过安全处理上限'));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(id) },session.key,raw);
    await withVaultMutation(session, async () => {
      signal.throwIfAborted();
      const database = await openDatabase();
      await new Promise<void>((resolve,reject) => {
        const tx = database.transaction(['security','vault'],'readwrite');
        const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
        current.onsuccess = () => { if (!sameStoredVault(current.result,session.stored) || signal.aborted) tx.abort(); };
        tx.objectStore('security').put({ iv, ciphertext },id);
        tx.oncomplete = () => { database.close(); resolve(); };
        tx.onabort = () => { database.close(); reject(tx.error ?? staleVaultError()); };
      });
    });
  } finally { raw.fill(0); }
}
export async function readChamberRecoveryManifest<T>(session: VaultSession,requestId: string): Promise<T> {
  const id = `chamber:history-job:${vaultSpaceId(session.stored)}:${requestId}`;
  const record = await transaction<{iv:Uint8Array<ArrayBuffer>;ciphertext:ArrayBuffer}>('security','readonly',store => store.get(id));
  if (!record) throw new Error(uiLiteral('本机恢复请求缺失，请重新发起'));
  const raw = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:encoder.encode(id)},session.key,record.ciphertext));
  try { return JSON.parse(decoder.decode(raw)) as T; } finally { raw.fill(0); }
}

function mediaChunkId(roomId: string, blobId: string, index: number): string {
  return `${mediaBlobKey(roomId, blobId)}\u0000${index}`;
}

/** Disposable, locally encrypted copies of already verified cloud ciphertext.
 * These contain no released data keys or root material. They allow a bounded
 * root operation to resume slow downloads without retaining root authority. */
export async function cacheChamberHistoryCipher(session:VaultSession,record:import('./chamber-history-record').ChamberHistoryRecord,signal:AbortSignal):Promise<void> {
  const blobId=`chamber-unit:${record.id}`,scope=localDataScope(session.vault),iv=crypto.getRandomValues(new Uint8Array(12)),raw=encoder.encode(canonicalStringify(record));
  try {
    if(raw.length>4_300_000)throw new Error(uiLiteral('历史密文分块过大'));
    const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(`chamber-unit-cache-v1:${scope}:${record.id}`)},session.key,raw);
    await writeMediaCacheRecord(session,{id:mediaChunkId(scope,blobId,0),roomId:scope,blobKey:mediaBlobKey(scope,blobId),blobId,index:0,bytes,iv,cachedAt:Date.now()},signal);
  }finally{raw.fill(0);}
}
export async function loadChamberHistoryCipher(session:VaultSession,id:string):Promise<import('./chamber-history-record').ChamberHistoryRecord|null> {
  const scope=localDataScope(session.vault),record=await transaction<StoredMediaChunk|undefined>('mediaChunks','readonly',store=>store.get(mediaChunkId(scope,`chamber-unit:${id}`,0)),()=>session.stored);
  if(!record?.iv)return null;
  try {
    const raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:encoder.encode(`chamber-unit-cache-v1:${scope}:${id}`)},session.key,record.bytes));
    try {const value=JSON.parse(decoder.decode(raw)) as import('./chamber-history-record').ChamberHistoryRecord;return value.id===id?value:null;}finally{raw.fill(0);}
  }catch{return null;}
}

/**
 * Persist only the server ciphertext. Plaintext blobs and object URLs remain
 * memory-only and are still cleared synchronously on privacy teardown.
 */
export async function loadCachedMediaChunk(
  session: VaultSession,
  blobId: string,
  index: number,
  expectedBytes: number,
): Promise<ArrayBuffer | null> {
  const record = await transaction<StoredMediaChunk | undefined>('mediaChunks', 'readonly', store =>
    store.get(mediaChunkId(localDataScope(session.vault), blobId, index)), () => session.stored);
  if (!record || record.roomId !== localDataScope(session.vault) || record.blobId !== blobId || record.index !== index ||
      !(record.bytes instanceof ArrayBuffer) || record.bytes.byteLength !== expectedBytes) return null;
  await touchMediaCache(session, record.blobKey).catch(() => undefined);
  return record.bytes.slice(0);
}

export async function hasCompleteMediaChunks(session: VaultSession, manifest: import('./types').ImageManifest): Promise<boolean> {
  const prefix = mediaBlobKey(localDataScope(session.vault), manifest.blobId) + '\u0000';
  // Numeric chunk keys start with a digit; local derivatives use negative indexes.
  const range = IDBKeyRange.bound(prefix + '0', prefix + ':', false, true);
  return await transaction<number>('mediaChunks', 'readonly', store => store.count(range), () => session.stored) === manifest.chunkCount;
}

export async function saveCachedMediaChunk(
  session: VaultSession,
  blobId: string,
  index: number,
  bytes: ArrayBuffer,
  signal?: AbortSignal,
  videoBytes?: number,
): Promise<void> {
  const roomId = localDataScope(session.vault);
  const record: StoredMediaChunk = {
    id: mediaChunkId(roomId, blobId, index),
    roomId,
    blobKey: mediaBlobKey(roomId, blobId),
    blobId,
    index,
    bytes: bytes.slice(0),
    cachedAt: Date.now(),
  };
  await writeMediaCacheRecord(session, record, signal, videoBytes === undefined ? undefined : VIDEO_CACHE_ENTRY_LIMIT, false, videoBytes);
}

/** Explicit verified history restoration supports the existing 256 MiB
 * attachment limit. The shared total/reserve/quota budget remains unchanged. */
export async function saveChamberRecoveredMediaChunk(session:VaultSession,blobId:string,index:number,bytes:ArrayBuffer,signal:AbortSignal,manifest?:import('./types').ImageManifest):Promise<void> {
  const roomId=localDataScope(session.vault);
  await writeMediaCacheRecord(session,{id:mediaChunkId(roomId,blobId,index),roomId,blobKey:mediaBlobKey(roomId,blobId),blobId,index,bytes:bytes.slice(0),cachedAt:Date.now()}, signal, manifest && isVideoFile(manifest) ? VIDEO_CACHE_ENTRY_LIMIT : MAX_IMAGE_BYTES + 1024**2);
}

async function touchMediaCache(session: VaultSession, id: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['mediaCacheEntries', 'vault'], 'readwrite');
    const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
    current.onsuccess = () => {
      if (!sameStoredVault(current.result, session.stored)) { tx.abort(); return; }
      const entries = tx.objectStore('mediaCacheEntries'); const read = entries.get(id);
      read.onsuccess = () => { if (read.result && Date.now() - read.result.usedAt > 60_000) entries.put({ ...read.result, usedAt: Date.now() }); };
    };
    tx.oncomplete = () => { database.close(); resolve(); };
    tx.onabort = () => { database.close(); reject(tx.error ?? staleVaultError()); };
  });
}

// After an unexpected quota failure, leave space for durable history and stop
// filling it again during this unlocked session. Only disposable stores are cleared.
const mediaCacheQuotaBlocked = new WeakSet<VaultSession>();
async function releaseMediaCachePressure(session: VaultSession): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['vault', 'mediaChunks', 'mediaCacheEntries'], 'readwrite');
    const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
    current.onsuccess = () => {
      if (!sameStoredVault(current.result, session.stored)) { tx.abort(); return; }
      tx.objectStore('mediaChunks').clear(); tx.objectStore('mediaCacheEntries').clear();
    };
    tx.oncomplete = () => { database.close(); resolve(); };
    tx.onabort = () => { database.close(); reject(tx.error ?? staleVaultError()); };
  });
}

// Original ciphertext, tags and the bounded encrypted poster/concealment derivatives.
const VIDEO_CACHE_ENTRY_LIMIT = MAX_VIDEO_BYTES + 33 * 1024 ** 2;

async function writeMediaCacheRecord(session: VaultSession, record: StoredMediaChunk, signal?: AbortSignal, maxBlobBytes = MEDIA_CACHE_FILE_BYTES + 1024 ** 2, replaceOriginal = false, requiredBytes = 0): Promise<void> {
  signal?.throwIfAborted();
  if (mediaCacheQuotaBlocked.has(session)) return;
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['mediaChunks', 'mediaCacheEntries', 'vault'], 'readwrite');
    const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
    current.onsuccess = () => {
      if (signal?.aborted || !sameStoredVault(current.result, session.stored)) { tx.abort(); return; }
      const chunks = tx.objectStore('mediaChunks'), entries = tx.objectStore('mediaCacheEntries');
      const all = entries.getAll(); const old = chunks.get(record.id);
      old.onsuccess = () => {
        const rows = all.result as MediaCacheEntry[];
        const previous = rows.find(item => item.id === record.blobKey);
        const delta = record.bytes.byteLength - (replaceOriginal ? previous?.bytes ?? 0 : old.result?.bytes.byteLength ?? 0);
        const next = { id: record.blobKey, roomId: record.roomId, bytes: (previous?.bytes ?? 0) + delta, usedAt: Date.now() };
        const total = rows.reduce((sum, item) => sum + item.bytes, 0);
        const budget = mediaCacheBudget(estimate, total);
        const remove = (id: string) => {
          entries.delete(id);
          const request = chunks.index('blobKey').openKeyCursor(IDBKeyRange.only(id));
          request.onsuccess = () => { const cursor = request.result; if (cursor) { chunks.delete(cursor.primaryKey); cursor.continue(); } };
        };
        if (requiredBytes > budget) return;
        if (next.bytes > maxBlobBytes || next.bytes > budget) { remove(next.id); return; }
        for (const id of mediaCacheEvictions(rows, { ...next, bytes: delta }, budget)) remove(id);
        if (replaceOriginal) {
          const request = chunks.index('blobKey').openCursor(IDBKeyRange.only(record.blobKey));
          request.onsuccess = () => { const cursor = request.result; if (cursor) { if (cursor.value.index !== record.index) cursor.delete(); cursor.continue(); } };
        }
        chunks.put(record); entries.put(next);
      };
    };
    const abort = () => { try { tx.abort(); } catch { /* already closed */ } };
    signal?.addEventListener('abort', abort, { once: true });
    const finish = () => { signal?.removeEventListener('abort', abort); database.close(); };
    tx.oncomplete = () => { finish(); resolve(); };
    tx.onabort = () => { finish(); reject(tx.error ?? staleVaultError()); };
  }).catch(async error => {
    if (error?.name !== 'QuotaExceededError') throw error;
    mediaCacheQuotaBlocked.add(session);
    await releaseMediaCachePressure(session).catch(() => undefined);
  });
}

async function mediaPreviewKey(session: VaultSession): Promise<CryptoKey> {
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', session.key));
  try {
    const material = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
    return await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256',
      salt: encoder.encode(localDataScope(session.vault)), info: encoder.encode('quiet-room-media-preview-v1') },
      material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  } finally { raw.fill(0); }
}

/** Derived bytes are authenticated to the complete original manifest and local room. */
export async function saveMediaPreview(session: VaultSession, manifest: import('./types').ImageManifest, blob: Blob, signal?: AbortSignal, variant: 'preview' | 'concealed' = 'preview'): Promise<void> {
  if (blob.size > 16 * 1024 ** 2 || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(blob.type)) return;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const additionalData = encoder.encode(canonicalStringify({ purpose: `quiet-room-media-${variant}-v1`, roomId: localDataScope(session.vault), manifest, mimeType: blob.type }));
  const bytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, await mediaPreviewKey(session), await blob.arrayBuffer());
  signal?.throwIfAborted();
  const video = isVideoFile(manifest);
  const index = variant === 'preview' ? -1 : -3;
  await writeMediaCacheRecord(session, { id: mediaChunkId(localDataScope(session.vault), manifest.blobId, index), roomId: localDataScope(session.vault), blobKey: mediaBlobKey(localDataScope(session.vault), manifest.blobId), blobId: manifest.blobId, index, bytes, iv, mimeType: blob.type, cachedAt: Date.now() }, signal, video ? VIDEO_CACHE_ENTRY_LIMIT : undefined, !video && index === -1);
}

export async function loadMediaPreview(session: VaultSession, manifest: import('./types').ImageManifest, signal?: AbortSignal, variant: 'preview' | 'concealed' = 'preview'): Promise<Blob | null> {
  const record = await transaction<StoredMediaChunk | undefined>('mediaChunks', 'readonly', store => store.get(mediaChunkId(localDataScope(session.vault), manifest.blobId, variant === 'preview' ? -1 : -3)), () => session.stored);
  if (!record?.iv || !record.mimeType || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(record.mimeType)) return null;
  try {
    const additionalData = encoder.encode(canonicalStringify({ purpose: `quiet-room-media-${variant}-v1`, roomId: localDataScope(session.vault), manifest, mimeType: record.mimeType }));
    const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv, additionalData }, await mediaPreviewKey(session), record.bytes);
    signal?.throwIfAborted();
    await touchMediaCache(session, record.blobKey).catch(() => undefined);
    return new Blob([bytes], { type: record.mimeType });
  } catch (error) {
    signal?.throwIfAborted();
    // A corrupt video poster must not purge the healthy original.
    if (!isVideoFile(manifest)) await deleteCachedMediaBlob(session, manifest.blobId).catch(() => undefined);
    return null;
  }
}

const playbackMimes = ['video/mp4', 'video/webm'];

export async function saveVideoDuration(session:VaultSession,manifest:import('./types').ImageManifest,durationMs:number,signal?:AbortSignal):Promise<void>{
  if(!Number.isSafeInteger(durationMs)||durationMs<=0||durationMs>7*24*3600_000)return;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const additionalData=encoder.encode(canonicalStringify({purpose:'quiet-room-video-duration-v1',roomId:localDataScope(session.vault),manifest}));
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},await mediaPreviewKey(session),encoder.encode(JSON.stringify({v:1,durationMs})));
  signal?.throwIfAborted();
  await writeMediaCacheRecord(session,{id:mediaChunkId(localDataScope(session.vault),manifest.blobId,-4),roomId:localDataScope(session.vault),blobKey:mediaBlobKey(localDataScope(session.vault),manifest.blobId),blobId:manifest.blobId,index:-4,bytes,iv,mimeType:'application/json',cachedAt:Date.now()},signal,VIDEO_CACHE_ENTRY_LIMIT);
}
export async function loadVideoDuration(session:VaultSession,manifest:import('./types').ImageManifest,signal?:AbortSignal):Promise<number|undefined>{
  const record=await transaction<StoredMediaChunk|undefined>('mediaChunks','readonly',store=>store.get(mediaChunkId(localDataScope(session.vault),manifest.blobId,-4)),()=>session.stored);
  if(!record?.iv||record.mimeType!=='application/json'||record.bytes.byteLength>128)return;
  try{
    const additionalData=encoder.encode(canonicalStringify({purpose:'quiet-room-video-duration-v1',roomId:localDataScope(session.vault),manifest}));
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData},await mediaPreviewKey(session),record.bytes);
    signal?.throwIfAborted();const value=JSON.parse(decoder.decode(bytes));
    if(value.v===1&&Object.keys(value).every(key=>['v','durationMs'].includes(key))&&Number.isSafeInteger(value.durationMs)&&value.durationMs>0&&value.durationMs<=7*24*3600_000)return value.durationMs;
  }catch{signal?.throwIfAborted();}
}

/** Authenticated local playback file. It does not replace the poster or the server original. */
export async function saveMediaPlayback(session: VaultSession, manifest: import('./types').ImageManifest, blob: Blob, signal?: AbortSignal): Promise<void> {
  if (blob.size > 48 * 1024 ** 2 || !playbackMimes.includes(blob.type)) return;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const additionalData = encoder.encode(canonicalStringify({ purpose: 'quiet-room-media-playback-v1', roomId: localDataScope(session.vault), manifest, mimeType: blob.type }));
  const bytes = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, await mediaPreviewKey(session), await blob.arrayBuffer());
  signal?.throwIfAborted();
  await writeMediaCacheRecord(session, { id: mediaChunkId(localDataScope(session.vault), manifest.blobId, -2), roomId: localDataScope(session.vault), blobKey: mediaBlobKey(localDataScope(session.vault), manifest.blobId), blobId: manifest.blobId, index: -2, bytes, iv, mimeType: blob.type, cachedAt: Date.now() }, signal);
}

export async function loadMediaPlayback(session: VaultSession, manifest: import('./types').ImageManifest, signal?: AbortSignal): Promise<Blob | null> {
  const record = await transaction<StoredMediaChunk | undefined>('mediaChunks', 'readonly', store => store.get(mediaChunkId(localDataScope(session.vault), manifest.blobId, -2)), () => session.stored);
  if (!record?.iv || !record.mimeType || !playbackMimes.includes(record.mimeType)) return null;
  try {
    const additionalData = encoder.encode(canonicalStringify({ purpose: 'quiet-room-media-playback-v1', roomId: localDataScope(session.vault), manifest, mimeType: record.mimeType }));
    const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: record.iv, additionalData }, await mediaPreviewKey(session), record.bytes);
    signal?.throwIfAborted();
    await touchMediaCache(session, record.blobKey).catch(() => undefined);
    return new Blob([bytes], { type: record.mimeType });
  } catch (error) {
    signal?.throwIfAborted();
    // Treat a bad derivative as a miss. Other verified chunks of this original may still be usable.
    return null;
  }
}

export async function deleteCachedMediaBlob(session: VaultSession, blobId: string): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['mediaChunks', 'mediaCacheEntries', 'vault'], 'readwrite');
    const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
    current.onsuccess = () => {
      if (!sameStoredVault(current.result, session.stored)) {
        tx.abort();
        return;
      }
      tx.objectStore('mediaCacheEntries').delete(mediaBlobKey(localDataScope(session.vault), blobId));
      const request = tx.objectStore('mediaChunks').index('blobKey')
        .openKeyCursor(IDBKeyRange.only(mediaBlobKey(localDataScope(session.vault), blobId)));
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        tx.objectStore('mediaChunks').delete(cursor.primaryKey);
        cursor.continue();
      };
    };
    tx.oncomplete = () => { database.close(); resolve(); };
    tx.onabort = () => { database.close(); reject(tx.error ?? staleVaultError()); };
    tx.onerror = () => reject(tx.error ?? new Error(uiLiteral('媒体密文缓存清理失败')));
  });
}

/** Remove only disposable, unreferenced attachments in this authenticated local
 * scope. Strict reads fail closed: damaged or unavailable history is not proof
 * that a file is unused. The lifecycle lease excludes concurrent durable writes. */
export async function cleanupUnusedMediaCache(session:VaultSession, options:{signal:AbortSignal;now?:number;immediateBlobIds?:ReadonlySet<string>;expiredTransferIds?:ReadonlySet<string>;liveTransferIds?:ReadonlySet<string>}):Promise<string[]> {
  const {signal}=options,now=options.now??Date.now(),scope=localDataScope(session.vault);
  return withVaultMutation(session,async()=>{
    signal.throwIfAborted();
    const rows=await transaction<MediaCacheEntry[]>('mediaCacheEntries','readonly',store=>store.index('roomId').getAll(IDBKeyRange.only(scope)),()=>session.stored);
    // Other cache namespaces include recovery manifests, which are durable.
    const candidates=rows.filter(row=>/^[0-9a-f-]{36}$/i.test(row.id.slice(scope.length+1))&&(staleMediaActivity(row.usedAt,now)||options.immediateBlobIds?.has(row.id.slice(scope.length+1))));
    if(!candidates.length)return [];
    const referenced=new Set<string>();
    const keep=(payload:import('./types').MessagePayload)=>{
      if(!isMessagePayload(payload))throw new Error('Invalid authenticated media reference');
      attachmentBlobIds(payload).forEach(id=>referenced.add(id));
    };
    for(const store of ['history','galleryHistory','restoredGallery'] as const){
      let afterSeq=0;
      for(;;){
        const records=await loadHistoryRecordsAfter(session,{limit:200,afterSeq,signal},store);
        if(!records.length)break;
        const messages=await decryptHistoryRecords(session,records,signal,{strict:true});
        for(const message of messages)keep(message.payload);
        afterSeq=records[records.length-1]!.seq;
        if(records.length<200)break;
      }
    }
    for(const item of await loadLocalRecords<OutboxItem>(session,'outbox',signal))keep(item.payload);
    // A pre-encryption plan can be retried from the selected original; it is
    // retained, along with its key/hash, even when its unused cached copy ages out.
    for(const plan of await loadLocalRecords<ImageUploadPlan>(session,'uploads',signal)){
      if(plan.v===2&&plan.transferIntent&&!options.expiredTransferIds?.has(plan.transferIntent.transferId)&&(!options.liveTransferIds||options.liveTransferIds.has(plan.transferIntent.transferId)))referenced.add(plan.blobId);
    }
    signal.throwIfAborted();
    const removable=candidates.filter(row=>!referenced.has(row.id.slice(scope.length+1)));
    if(!removable.length)return [];
    const database=await openDatabase();
    return new Promise<string[]>((resolve,reject)=>{
      const tx=database.transaction(['vault','mediaCacheEntries','mediaChunks'],'readwrite'),removed:string[]=[];
      const abort=()=>{try{tx.abort();}catch{/* Already complete. */}};
      signal.addEventListener('abort',abort,{once:true});
      const finish=()=>{signal.removeEventListener('abort',abort);database.close();};
      const current=tx.objectStore('vault').get(vaultSpaceId(session.stored));
      current.onsuccess=()=>{
        if(signal.aborted||!sameStoredVault(current.result,session.stored)){tx.abort();return;}
        for(const snapshot of removable){
          const read=tx.objectStore('mediaCacheEntries').get(snapshot.id);
          read.onsuccess=()=>{
            // A cache write/read in another tab may have renewed this asset
            // while authenticated references were being scanned.
            if(!read.result||read.result.usedAt!==snapshot.usedAt||read.result.bytes!==snapshot.bytes)return;
            tx.objectStore('mediaCacheEntries').delete(snapshot.id);
            removed.push(snapshot.id.slice(scope.length+1));
            const cursor=tx.objectStore('mediaChunks').index('blobKey').openKeyCursor(IDBKeyRange.only(snapshot.id));
            cursor.onsuccess=()=>{if(cursor.result){tx.objectStore('mediaChunks').delete(cursor.result.primaryKey);cursor.result.continue();}};
          };
        }
      };
      if(signal.aborted)abort();
      tx.oncomplete=()=>{finish();resolve(removed);};
      tx.onabort=()=>{finish();reject(signal.reason??tx.error??staleVaultError());};
      tx.onerror=()=>{};
    });
  });
}

function isBoundedBase64(value: unknown, minimum = 16, maximum = MAX_LEGACY_VAULT_CIPHERTEXT_LENGTH): value is string {
  return typeof value === 'string' && value.length >= minimum && value.length <= maximum && /^[A-Za-z0-9_-]+$/.test(value);
}

function validateKdf(value: unknown): value is VaultKdf {
  if (!value || typeof value !== 'object') return false;
  const kdf = value as VaultKdf;
  return Boolean(
    kdf.name === 'argon2id' &&
    Number.isInteger(kdf.memorySize) && kdf.memorySize >= 8 * 1024 && kdf.memorySize <= 256 * 1024 &&
    Number.isInteger(kdf.iterations) && kdf.iterations >= 1 && kdf.iterations <= 10 &&
    Number.isInteger(kdf.parallelism) && kdf.parallelism >= 1 && kdf.parallelism <= 4 &&
    isBoundedBase64(kdf.salt, 20, 128)
  );
}

function validatePlatformRecord(value: unknown): value is PlatformCredentialRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as PlatformCredentialRecord;
  return Boolean(
    isBoundedBase64(record.credentialId, 16, 2048) &&
    (record.rpId === undefined || (typeof record.rpId === 'string' && record.rpId.length >= 1 && record.rpId.length <= 253)) &&
    (record.origin === undefined || (typeof record.origin === 'string' && record.origin.length >= 1 && record.origin.length <= 2048)) &&
    (record.userId === undefined || isBoundedBase64(record.userId, 1, 86)) &&
    (record.userName === undefined || (typeof record.userName === 'string' && record.userName.length <= 4096)) &&
    isBoundedBase64(record.prfSalt, 20, 128) &&
    Array.isArray(record.transports) && record.transports.length <= 8 &&
    record.transports.every((transport) => typeof transport === 'string' && transport.length <= 32) &&
    (record.authenticatorAttachment === null || record.authenticatorAttachment === 'platform' || record.authenticatorAttachment === 'cross-platform') &&
    typeof record.backupEligible === 'boolean' &&
    typeof record.createdAt === 'string' && Number.isFinite(Date.parse(record.createdAt))
  );
}

function validateLegacyStoredVault(value: unknown): value is LegacyStoredVault {
  if (!value || typeof value !== 'object') return false;
  const stored = value as LegacyStoredVault;
  return Boolean(
    stored.v === 1 &&
    (stored.unlockMethod === undefined || stored.unlockMethod === 'password' || stored.unlockMethod === 'gesture') &&
    validateKdf(stored.kdf) &&
    isBoundedBase64(stored.iv, 16, 128) &&
    isBoundedBase64(stored.ciphertext)
  );
}

function validatePlatformStoredVault(value: unknown): value is StoredPlatformVault {
  if (!value || typeof value !== 'object') return false;
  const stored = value as StoredPlatformVault;
  return Boolean(
    (stored.v === 2 || stored.v === 3) && stored.unlockMethod === 'platform' &&
    (stored.v === 3 || validateKdf(stored.kdf)) &&
    validatePlatformRecord(stored.platform) &&
    isBoundedBase64(stored.wrappedKey?.iv, 16, 128) &&
    isBoundedBase64(stored.wrappedKey?.ciphertext, 48, 256) &&
    isBoundedBase64(stored.payload?.iv, 16, 128) &&
    isBoundedBase64(stored.payload?.ciphertext, 16, MAX_VAULT_PAYLOAD_CIPHERTEXT_LENGTH)
  );
}

function validateRecoveryStoredVault(value: unknown): value is StoredRecoveryVault {
  if (!value || typeof value !== 'object') return false;
  const stored = value as StoredRecoveryVault;
  return Boolean(
    (stored.v === 2 || stored.v === 3) && stored.unlockMethod === 'recovery' &&
    typeof stored.exportedAt === 'string' && Number.isFinite(Date.parse(stored.exportedAt)) &&
    isBoundedBase64(stored.payload?.iv, 16, 128) &&
    isBoundedBase64(stored.payload?.ciphertext, 16, MAX_VAULT_PAYLOAD_CIPHERTEXT_LENGTH) &&
    isBoundedBase64(stored.recovery?.salt, 20, 128) &&
    isBoundedBase64(stored.recovery?.iv, 16, 128) &&
    isBoundedBase64(stored.recovery?.ciphertext, 48, 256)
  );
}

function validateStoredVault(value: unknown): value is StoredVault {
  const stored = value as StoredPasswordVault | null;
  const password = stored?.v === 3 && stored.unlockMethod === 'password' && validPasswordKdf(stored.kdf) &&
    (stored.passwordFormat === undefined || stored.passwordFormat === 'numeric-6') &&
    isBoundedBase64(stored.wrappedKey?.iv, 16, 16) && isBoundedBase64(stored.wrappedKey?.ciphertext, 64, 64) &&
    isBoundedBase64(stored.payload?.iv, 16, 16) && isBoundedBase64(stored.payload?.ciphertext, 16, MAX_VAULT_PAYLOAD_CIPHERTEXT_LENGTH);
  return Boolean(password) || validateLegacyStoredVault(value) || validatePlatformStoredVault(value) || validateRecoveryStoredVault(value);
}

async function deriveGestureBytes(secret: string, existing?: VaultKdf): Promise<{ bytes: Uint8Array<ArrayBuffer>; kdf: VaultKdf }> {
  const kdf = existing ?? {
    name: 'argon2id' as const,
    memorySize: 19_456,
    iterations: 2,
    parallelism: 1,
    salt: toBase64Url(crypto.getRandomValues(new Uint8Array(16))),
  };
  const result = await argon2id({
    password: secret,
    salt: fromBase64Url(kdf.salt),
    parallelism: kdf.parallelism,
    iterations: kdf.iterations,
    memorySize: kdf.memorySize,
    hashLength: 32,
    outputType: 'binary',
  });
  return { bytes: Uint8Array.from(result as Uint8Array), kdf };
}

async function importMasterKey(bytes: BufferSource): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
}

async function derivePlatformKek(
  prfOutput: Uint8Array<ArrayBuffer>,
  gestureBytes: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', prfOutput, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: gestureBytes,
      info: encoder.encode('quiet-room-platform-kek-v2'),
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  prfOutput.fill(0);
  gestureBytes.fill(0);
  return key;
}

async function derivePasskeyKek(
  prfOutput: Uint8Array<ArrayBuffer>,
  platform: PlatformCredentialRecord,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', prfOutput, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: fromBase64Url(platform.prfSalt),
      info: encoder.encode(`quiet-room-platform-kek-v3:${platform.credentialId}`),
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  prfOutput.fill(0);
  return key;
}

function wrapperAad(platform: PlatformCredentialRecord, version: 2 | 3): Uint8Array<ArrayBuffer> {
  return encoder.encode(`quiet-room-master-key-v${version}:${platform.credentialId}`);
}

function encodeVaultPlaintext(vault: Vault, maximum: number): Uint8Array<ArrayBuffer> {
  // All vault writers, including atomic MLS/history/outbox commits, pass here
  // before opening their write transaction. Never commit a payload the reader
  // would later reject. AES-GCM adds a 16-byte tag; base64url omits padding.
  const text = JSON.stringify(vault);
  const maximumBytes = Math.floor(maximum * 3 / 4) - 16;
  if (text.length > maximumBytes) throw new Error(uiLiteral('本机保险库容量超过支持上限，本次更改未保存'));
  const plaintext = encoder.encode(text);
  if (plaintext.length > maximumBytes) throw new Error(uiLiteral('本机保险库容量超过支持上限，本次更改未保存'));
  return plaintext;
}

async function encryptPayload(vault: Vault, key: CryptoKey): Promise<StoredPlatformVault['payload']> {
  const plaintext = encodeVaultPlaintext({ ...vault, v: 3 }, MAX_VAULT_PAYLOAD_CIPHERTEXT_LENGTH);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: PLATFORM_PAYLOAD_AAD, tagLength: 128 },
    key,
    plaintext,
  );
  return { iv: toBase64Url(iv), ciphertext: toBase64Url(ciphertext) };
}

async function decryptPayload(payload: StoredPlatformVault['payload'], key: CryptoKey): Promise<Vault> {
  const plaintext = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: fromBase64Url(payload.iv),
      additionalData: PLATFORM_PAYLOAD_AAD,
      tagLength: 128,
    },
    key,
    fromBase64Url(payload.ciphertext),
  );
  const vault = JSON.parse(decoder.decode(plaintext)) as Vault;
  if ((vault.v !== 1 && vault.v !== 2 && vault.v !== 3) || !vault.roomId || !vault.identity?.publicBundle?.deviceId) {
    throw new Error('INVALID_VAULT');
  }
  return vault;
}

async function wrapMasterKey(
  masterBytes: Uint8Array<ArrayBuffer>,
  kek: CryptoKey,
  platform: PlatformCredentialRecord,
): Promise<StoredPlatformVault['wrappedKey']> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: wrapperAad(platform, 3), tagLength: 128 },
    kek,
    masterBytes,
  );
  return { iv: toBase64Url(iv), ciphertext: toBase64Url(ciphertext) };
}

async function unwrapMasterKey(stored: StoredPlatformVault, kek: CryptoKey): Promise<Uint8Array<ArrayBuffer>> {
  const plaintext = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: fromBase64Url(stored.wrappedKey.iv),
      additionalData: wrapperAad(stored.platform, stored.v),
      tagLength: 128,
    },
    kek,
    fromBase64Url(stored.wrappedKey.ciphertext),
  );
  if (plaintext.byteLength !== 32) throw new Error('INVALID_MASTER_KEY');
  return new Uint8Array(plaintext);
}

async function encryptLegacyVault(
  vault: Vault,
  key: CryptoKey,
  kdf: VaultKdf,
  unlockMethod: 'password' | 'gesture',
): Promise<LegacyStoredVault> {
  const plaintext = encodeVaultPlaintext(vault, MAX_LEGACY_VAULT_CIPHERTEXT_LENGTH);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode('quiet-room-vault-v1'), tagLength: 128 },
    key,
    plaintext,
  );
  return { v: 1, unlockMethod, kdf, iv: toBase64Url(iv), ciphertext: toBase64Url(ciphertext) };
}

export async function hasStoredVault(): Promise<boolean> {
  // Presence, not truthiness, matters here: a truncated/invalid record may be
  // a falsy value and must still reach the recovery/diagnostic screen instead
  // of being mistaken for a first-run vault.
  if (await localSpaceExists(selectedSpace)) return true;
  // A cancelled creation does not displace the last durable room on reload.
  const fallback = savedSpace();
  if (fallback !== selectedSpace && await localSpaceExists(fallback)) selectedSpace = fallback;
  else if (await localSpaceExists('current')) selectedSpace = 'current';
  else {
    const keys = await transaction<IDBValidKey[]>('vault', 'readonly', store => store.getAllKeys());
    const first = keys.find(key => typeof key === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(key));
    if (typeof first === 'string') selectedSpace = first;
  }
  return localSpaceExists(selectedSpace);
}

export async function readStoredVault(): Promise<StoredVault | null> {
  return withVaultLifecycle(() => readStoredVaultUnlocked());
}

async function readStoredVaultUnlocked(id = selectedSpace): Promise<StoredVault | null> {
  const value: unknown = await transaction('vault', 'readonly', (store) => store.get(id));
  return validateStoredVault(value) && vaultSpaceId(value) === id ? value : null;
}

export async function deleteCurrentVault(): Promise<void> {
  await withVaultLifecycle(async () => {
    const id = selectedSpace;
    await transaction('vault', 'readwrite', store => store.delete(id));
    clearDraftCheckpoints(id);
  });
}

/** Delete the verified target, independent of concurrent selected-space changes. */
export async function deleteSpaceVault(session: VaultSession): Promise<void> {
  await withVaultLifecycle(async () => {
    const id = vaultSpaceId(session.stored);
    const stored = await readStoredVaultUnlocked(id);
    if (!stored) return;
    if (!sameStoredVault(stored, session.stored)) throw new Error(uiLiteral('密室状态已变化，请重新打开后重试'));
    await transaction('vault', 'readwrite', store => store.delete(id));
    clearDraftCheckpoints(id);
  });
}

const ROOM_SCOPED_STORES = ['history', 'galleryHistory', 'restoredGallery', 'mediaCacheEntries', 'mediaChunks',
  'outbox', 'receiptOutbox', 'uploads', 'preferences', 'memeFavorites', 'privateArchive', 'privateMedia',
  'privateArchiveStaging', 'privateCatalog', 'linkVideos', 'linkVideoParts'];

function deleteRoomScopedRecords(tx: IDBTransaction, scope: string): void {
  const privatePrefix = `${scope}:private:`;
  for (const name of ROOM_SCOPED_STORES) {
    const store = tx.objectStore(name);
    const request = store.index('roomId').openKeyCursor(IDBKeyRange.bound(scope, `${privatePrefix}\uffff`));
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (cursor.key === scope || String(cursor.key).startsWith(privatePrefix)) store.delete(cursor.primaryKey);
      cursor.continue();
    };
  }
}

/** Remove room-scoped browser data while keeping the current vault record. */
export async function clearLocalBrowserData(session: VaultSession): Promise<void> {
  await withVaultLifecycle(async () => {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(['vault', ...ROOM_SCOPED_STORES], 'readwrite');
      const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
      current.onsuccess = () => {
        if (!sameStoredVault(current.result, session.stored)) tx.abort();
      };
      deleteRoomScopedRecords(tx, localDataScope(session.vault));
      tx.oncomplete = () => { database.close(); resolve(); };
      tx.onabort = () => { database.close(); reject(tx.error ?? new Error(uiLiteral('本地数据清理失败'))); };
      tx.onerror = () => reject(tx.error ?? new Error(uiLiteral('本地数据清理失败')));
    });
    // An authenticated empty checkpoint also fences older queued preference
    // saves. Removing it alone would let their legacy draft become the fallback.
    const cleared = await openDraftCheckpoint(session.key, composerDraftScope(session), '', undefined, localStorage, true);
    cleared.dispose();
  });
}

export async function downloadVaultDiagnostic(): Promise<void> {
  const value: unknown = await transaction('vault', 'readonly', (store) => store.get(selectedSpace));
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : null;
  const diagnostic = {
    format: 'quiet-room-vault-diagnostic',
    version: 1,
    exportedAt: new Date().toISOString(),
    stored: value !== undefined,
    schemaVersion: typeof record?.v === 'number' ? record.v : null,
    unlockMethod: typeof record?.unlockMethod === 'string' ? record.unlockMethod : null,
    valid: validateStoredVault(value),
  };
  await downloadBlob(
    new Blob([JSON.stringify(diagnostic, null, 2)], { type: 'application/json' }),
    `quiet-room-vault-diagnostic-${new Date().toISOString().slice(0, 10)}.json`,
  );
}

export const ROOM_CREATION_LIMIT_MESSAGE = '密室数量已达上限，如需更多请联系客服';
const MAX_BROWSER_CREATED_ROOMS = 3;

/** Count authenticated local creator endpoints, never joined devices or remote catalog entries. */
async function assertRoomCreationCapacityLocked(secret: string, isActive: () => boolean): Promise<void> {
  const check = () => { if (!isActive()) throw new DOMException('密室创建流程已经结束', 'AbortError'); };
  check();
  const ids = await transaction<IDBValidKey[]>('vault', 'readonly', store => store.getAllKeys(undefined, 257));
  if (ids.length > 256) throw new Error('本机保险库数量超出自动核验范围，原数据已保留');
  const created = new Set<string>();
  const { isOwnSpaceRemoved } = await import('./own-space-directory');
  for (const id of ids) {
    check();
    if (typeof id !== 'string') continue;
    const stored = await readStoredVaultUnlocked(id);
    if (!stored || stored.v !== 3 || stored.unlockMethod !== 'password' || !stored.browserRoomKey) continue;
    const master = await unwrapPasswordMaster(stored, secret);
    let session: VaultSession;
    try { const key = await importMasterKey(master); session = { stored, key, vault: await decryptPayload(stored.payload, key) }; }
    finally { master.fill(0); }
    check();
    const vault = session.vault;
    if (!vault.roomArchiveV2 || vault.role !== 'creator' || !vault.members.some(member =>
      member.role === 'creator' && !member.addedBy && member.deviceId === vault.identity.publicBundle.deviceId)) continue;
    if (await isOwnSpaceRemoved(session, vault.roomId)) continue;
    created.add(vault.roomId);
    if (created.size >= MAX_BROWSER_CREATED_ROOMS) throw new Error(ROOM_CREATION_LIMIT_MESSAGE);
  }
  check();
}

export async function assertRoomCreationCapacity(secret: string, isActive: () => boolean): Promise<void> {
  return withVaultLifecycle(() => assertRoomCreationCapacityLocked(secret, isActive));
}

export async function createVault(
  vault: Vault,
  legacySecret = '',
  unlockMethod: 'password' | 'platform' = 'platform',
  preparedPlatformCredential?: LocalCredentialResult,
  isActive: () => boolean = () => true,
  roomCreation?: { browserSecret: string },
): Promise<VaultSession> {
  return withVaultLifecycle(async () => {
    // Hold the existing cross-tab lease through the count and durable creator intent.
    if (roomCreation) await assertRoomCreationCapacityLocked(roomCreation.browserSecret, isActive);
    // A second first-run tab must never replace the first tab's newly created room.
    if (await localSpaceExists(selectedSpace)) selectedSpace = crypto.randomUUID();
    return createVaultLocked(vault, legacySecret, unlockMethod, preparedPlatformCredential, isActive);
  });
}

/** Discover only locally authenticated owners; a live-room link grants no history key. */
export async function findArchiveHistoryOwner(target: Vault, secret: string,
  isActive: () => boolean, sourceDeviceId = target.identity.publicBundle.deviceId, signal?: AbortSignal): Promise<VaultSession | null> {
  if (!target.roomArchiveV2 || !secret) return null;
  const check = () => { signal?.throwIfAborted(); if (!isActive()) throw new DOMException(uiLiteral('历史核验流程已经结束'), 'AbortError'); };
  check();
  const ids = await transaction<IDBValidKey[]>('vault', 'readonly', store => store.getAllKeys(undefined, 257));
  if (ids.length > 256) throw new Error(uiLiteral('本机保险库数量超出自动核验范围，原数据已保留'));
  let preferred: VaultSession | null = null, fallback: VaultSession | null = null, preferredAmbiguous = false, fallbackAmbiguous = false;
  const damagedOwners = new Set<string>();
  const ownerTag = async (session: VaultSession) => {
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', session.key));
    const scope = encoder.encode(localDataScope(session.vault)), material = new Uint8Array(raw.length + scope.length);
    try { material.set(raw); material.set(scope, raw.length); return toBase64Url(await crypto.subtle.digest('SHA-256', material)); }
    finally { raw.fill(0); material.fill(0); }
  };
  const sameOwner = async (left: VaultSession, right: VaultSession) => {
    if (localDataScope(left.vault) !== localDataScope(right.vault) ||
        canonicalStringify(left.vault.roomArchiveV2!.key) !== canonicalStringify(right.vault.roomArchiveV2!.key)) return false;
    const a = new Uint8Array(await crypto.subtle.exportKey('raw', left.key)), b = new Uint8Array(await crypto.subtle.exportKey('raw', right.key));
    try { return a.length === b.length && a.every((byte, index) => byte === b[index]); }
    finally { a.fill(0); b.fill(0); }
  };
  for (const id of ids) {
    check();
    if (typeof id !== 'string') continue;
    const stored = await withVaultLifecycle(() => readStoredVaultUnlocked(id));
    if (!stored || stored.v !== 3 || stored.unlockMethod !== 'password' || !stored.browserRoomKey) continue;
    let candidate: VaultSession;
    try {
      const master = await unwrapPasswordMaster(stored, secret);
      try { const key = await importMasterKey(master); candidate = { stored, key, vault: await decryptPayload(stored.payload, key) }; }
      finally { master.fill(0); }
    } catch { check(); continue; } // Another protection or invalid envelope remains untouched.
    check();
    const vault = candidate.vault, own = vault.identity.publicBundle.deviceId;
    if (!vault.roomArchiveV2 || vault.roomId !== target.roomId || vault.role !== target.role || vault.creatorFingerprint !== target.creatorFingerprint) continue;
    if (own !== sourceDeviceId && target.members.some(m => m.deviceId === own && m.status === 'active')) continue;
    try {
      await loadMessageEventHistory(candidate, { signal });
      check();
      const rows = await Promise.all((['history', 'galleryHistory', 'restoredGallery'] as const).map(store =>
        loadHistoryRecordsAfter(candidate, { limit: 1, afterSeq: 0, signal }, store)));
      if (!rows.some(page => page.length) && own !== sourceDeviceId) continue;
    } catch (cause) {
      check();
      if (cause instanceof HistoryIntegrityError) { damagedOwners.add(await ownerTag(candidate)); continue; }
      throw cause; // A raced owner or storage failure is not permission to choose another key.
    }
    if (own === sourceDeviceId) {
      if (preferred && !await sameOwner(preferred, candidate)) preferredAmbiguous = true;
      preferred ??= candidate;
    } else {
      if (fallback && !await sameOwner(fallback, candidate)) fallbackAmbiguous = true;
      fallback ??= candidate;
    }
  }
  // Multiple snapshots of the same key/scope are one owner. Distinct owners
  // are ambiguous, so retain all of them rather than choosing by timestamp.
  check();
  const chosen = preferred ? (preferredAmbiguous ? null : preferred) : (fallbackAmbiguous ? null : fallback);
  // A lower/older checkpoint cannot conceal a missing tombstone required by
  // another authenticated snapshot of this same local key and namespace.
  if (chosen && damagedOwners.has(await ownerTag(chosen))) return null;
  check(); return chosen;
}

/** Discover already-installed successors; neither links nor storage selection grant membership. */
export async function findLocalArchiveSuccessors(source: VaultSession, secret: string,
  isActive: () => boolean, signal?: AbortSignal): Promise<VaultSession[]> {
  const check = () => { signal?.throwIfAborted(); if (!isActive()) throw new DOMException(uiLiteral('本机接入核验已结束'), 'AbortError'); };
  check();
  if (!source.vault.roomArchiveV2 || !secret) return [];
  const ids = await transaction<IDBValidKey[]>('vault', 'readonly', store => store.getAllKeys(undefined, 257));
  if (ids.length > 256) throw new Error(uiLiteral('本机保险库数量超出自动核验范围，原数据已保留'));
  const master = new Uint8Array(await crypto.subtle.exportKey('raw', source.key));
  const result: VaultSession[] = [];
  try {
    for (const id of ids) {
      check();
      if (typeof id !== 'string' || id === vaultSpaceId(source.stored)) continue;
      const stored = await withVaultLifecycle(() => readStoredVaultUnlocked(id));
      if (!stored || stored.v !== 3 || stored.unlockMethod !== 'password' || !stored.browserRoomKey) continue;
      let candidate: VaultSession;
      let sharedMaster = false;
      try {
        const raw = await unwrapPasswordMaster(stored, secret);
        try {
          if (raw.length !== master.length || !raw.every((byte, i) => byte === master[i])) continue;
          sharedMaster = true;
          const key = await importMasterKey(raw);
          candidate = { stored, key, vault: await decryptPayload(stored.payload, key) };
        } finally { raw.fill(0); }
      } catch {
        check();
        if (sharedMaster) throw new Error(uiLiteral('本机同历史保险库无法验证，原数据已保留'));
        continue;
      }
      check();
      const vault = candidate.vault, before = source.vault, oldId = before.identity.publicBundle.deviceId;
      const own = vault.identity.publicBundle.deviceId;
      if (!vault.roomArchiveV2 || vault.roomId !== before.roomId || vault.role !== before.role || vault.creatorFingerprint !== before.creatorFingerprint ||
        localDataScope(vault) !== localDataScope(before) || canonicalStringify(vault.roomArchiveV2.key) !== canonicalStringify(before.roomArchiveV2!.key) ||
        own === oldId || vault.pairingState !== 'ready' || vault.mls?.phase !== 'active') continue;
      const previous = vault.members.find(m => m.deviceId === oldId), current = vault.members.find(m => m.deviceId === own);
      if (previous?.status !== 'revoked' || previous.role !== before.role || current?.status !== 'active' || current.role !== before.role ||
        canonicalStringify(previous.signingKey) !== canonicalStringify(before.identity.publicBundle.signingKey) ||
        canonicalStringify(previous.encryptionKey) !== canonicalStringify(before.identity.publicBundle.encryptionKey) ||
        previous.mlsKeyPackage !== before.identity.publicBundle.mlsKeyPackage) continue;
      result.push(candidate);
    }
    check(); return result;
  } finally { master.fill(0); }
}

/** Move only the selection after both immutable encrypted snapshots and lifetime are rechecked. */
export async function selectVerifiedArchiveSuccessor(source: VaultSession, target: VaultSession, isActive: () => boolean): Promise<void> {
  await withVaultLifecycle(async () => {
    if (!sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(source.stored)), source.stored) ||
      !sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(target.stored)), target.stored)) throw staleVaultError();
    if (!isActive()) throw new DOMException(uiLiteral('本机接入核验已结束'), 'AbortError');
    selectedSpace = vaultSpaceId(target.stored); rememberSpace(selectedSpace);
  });
}

/** Fork an authenticated local owner without overwriting either original slot or its records. */
export async function createArchiveRepairVault(vault: Vault, owner: VaultSession, credential: LocalCredentialResult,
  isActive: () => boolean, current?: VaultSession, signal?: AbortSignal): Promise<VaultSession> {
  return withVaultMutation(owner, async mutation => {
    if (!isActive()) throw new DOMException(uiLiteral('历史关联流程已经结束'), 'AbortError');
    if (!vault.roomArchiveV2 || !owner.vault.roomArchiveV2 || vault.roomId !== owner.vault.roomId || vault.role !== owner.vault.role ||
        vault.creatorFingerprint !== owner.vault.creatorFingerprint || !isPasswordCredential(credential) || !credential.roomProtectionRevision) {
      throw new Error(uiLiteral('本机历史归属不一致，原数据已保留'));
    }
    const guards = [owner.stored, ...(current ? [current.stored] : [])];
    for (const guard of guards) if (!sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(guard)), guard)) throw staleVaultError();
    await loadMessageEventHistory(owner, { mutation, signal });
    const next: Vault = { ...vault, localDataScope: localDataScope(owner.vault),
      localPreferenceDeviceId: owner.vault.localPreferenceDeviceId ?? owner.vault.identity.publicBundle.deviceId,
      roomArchiveV2: structuredClone(owner.vault.roomArchiveV2), archiveState: await materializeRoomArchiveState(owner) };
    const id = crypto.randomUUID(), master = new Uint8Array(await crypto.subtle.exportKey('raw', owner.key));
    try {
      const stored: StoredPasswordVault = { v: 3, unlockMethod: 'password', browserRoomKey: true, spaceId: id,
        kdf: credential.kdf, ...(credential.passwordFormat ? { passwordFormat: credential.passwordFormat } : {}),
        wrappedKey: await wrapPasswordMaster(master, credential, id), payload: await encryptPayload(next, owner.key) };
      await installStoredVault(stored, undefined, credential.roomProtectionRevision, guards, isActive, signal);
      selectedSpace = id; rememberSpace(id);
      return { vault: next, key: owner.key, stored };
    } finally { master.fill(0); }
  });
}

/** Explicitly replace this browser's inaccessible vault after the recovery screen's confirmation. */
export async function createJointRecoveryVault(vault: Vault, credential: LocalCredentialResult, expected: StoredVault | null, signal: AbortSignal): Promise<VaultSession> {
  return withVaultLifecycle(async () => {
    signal.throwIfAborted();
    if (!sameStoredVault(await readStoredVaultUnlocked(), expected)) throw staleVaultError();
    return createVaultLocked(vault, '', 'platform', credential, () => !signal.aborted, expected ?? undefined);
  });
}

/** Discard only the authenticated, server-cancelled staging session. */
export async function discardJointRecovery(session: VaultSession, signal: AbortSignal): Promise<boolean> {
  return withVaultMutation(session, async mutation => {
    const pending = session.vault.pendingJointRecovery;
    if (!pending) throw new Error(uiLiteral('本机恢复状态已变化'));
    signal.throwIfAborted();
    if (pending.preserveHistory) {
      delete session.vault.pendingJointRecovery;
      await saveVault(session, mutation); return true;
    }
    await transaction('vault', 'readwrite', store => store.delete(vaultSpaceId(session.stored)));
    return false;
  });
}

/** Keep a helper's master key/history; clear transient old-epoch sends for both roles atomically. */
export async function finishJointRecovery(session: VaultSession, nextVault: Vault, signal: AbortSignal): Promise<void> {
  return withVaultMutation(session, async () => {
    const pending = session.vault.pendingJointRecovery;
    if (!pending || (session.stored.unlockMethod !== 'platform' && !(session.stored.v === 3 && session.stored.unlockMethod === 'password'))) throw new Error(uiLiteral('双人恢复状态不存在'));
    // Recovery clears preferences. Preserve any checkpoint as its original
    // inline ciphertext in the same transaction, then compact on next opening.
    if (nextVault.archiveState) nextVault = { ...nextVault, archiveState: await materializeRoomArchiveState(session,nextVault.archiveState) };
    const preferences = pending.preserveHistory ? await loadUiPreferences(session) : {};
    const nextSession = { ...session, vault: nextVault };
    const preferenceRecord = await encryptLocalRecord(nextSession, 'preferences', uiPreferenceId(nextSession), preferences);
    const nextStored: StoredPlatformVault | StoredPasswordVault = { ...session.stored, payload: await encryptPayload(nextVault, session.key) };
    signal.throwIfAborted();
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const stores = ['vault', 'history', 'galleryHistory', 'restoredGallery', 'mediaCacheEntries', 'mediaChunks', 'outbox', 'receiptOutbox', 'uploads', 'preferences', 'memeFavorites', 'privateArchive', 'privateMedia', 'privateArchiveStaging', 'linkVideos', 'linkVideoParts'];
      const tx = database.transaction(stores, 'readwrite');
      putCurrentVault(tx, nextStored, session.stored);
      for (const name of stores.slice(1)) {
        if (pending.preserveHistory && ['history', 'galleryHistory', 'restoredGallery', 'mediaCacheEntries', 'mediaChunks'].includes(name)) continue;
        const store = tx.objectStore(name);
        const request = store.index('roomId').openCursor(IDBKeyRange.only(localDataScope(nextVault)));
        request.onsuccess = () => {
          const cursor = request.result;
          if (cursor) { cursor.delete(); cursor.continue(); }
          else if (name === 'preferences') store.put(preferenceRecord);
        };
      }
      const abort = () => { try { tx.abort(); } catch { /* settled */ } };
      signal.addEventListener('abort', abort, { once: true });
      const release = () => { signal.removeEventListener('abort', abort); database.close(); };
      tx.oncomplete = () => { release(); session.vault = nextVault; session.stored = nextStored; resolve(); };
      tx.onabort = () => { release(); reject(signal.reason ?? tx.error ?? staleVaultError()); };
      tx.onerror = () => reject(tx.error);
    });
  });
}

async function createVaultLocked(
  vault: Vault,
  legacySecret = '',
  unlockMethod: 'password' | 'platform' = 'platform',
  preparedPlatformCredential?: LocalCredentialResult,
  isActive: () => boolean = () => true,
  expected?: StoredVault,
): Promise<VaultSession> {
  if (!isActive()) throw new DOMException(uiLiteral('保险库创建流程已经结束'), 'AbortError');
  // Every new master owns its own record namespace, even when the live room
  // already exists in another local slot. Ordinary same-key saves retain it.
  if (vault.roomArchiveV2) vault = { ...vault, localDataScope: crypto.randomUUID() };
  if (unlockMethod === 'password' || (preparedPlatformCredential && isPasswordCredential(preparedPlatformCredential))) {
    const credential = preparedPlatformCredential && isPasswordCredential(preparedPlatformCredential)
      ? preparedPlatformCredential : await derivePasswordCredential(legacySecret);
    if (vault.roomArchiveV2 && !credential.roomProtectionRevision) throw new Error(uiLiteral('新密室的本机访问材料已失效，请重试'));
    const master = crypto.getRandomValues(new Uint8Array(32));
    try {
      const key = await importMasterKey(master);
      const stored: StoredPasswordVault = { v: 3, unlockMethod: 'password', spaceId: selectedSpace, kdf: credential.kdf,
        ...(vault.roomArchiveV2 ? { browserRoomKey: true as const } : {}),
        ...(credential.passwordFormat ? { passwordFormat: credential.passwordFormat } : {}),
        wrappedKey: await wrapPasswordMaster(master, credential, selectedSpace), payload: await encryptPayload(vault, key) };
      if (!isActive()) throw new DOMException(uiLiteral('保险库创建流程已经结束'), 'AbortError');
      await installStoredVault(stored, expected, vault.roomArchiveV2 ? credential.roomProtectionRevision : undefined);
      rememberSpace(vaultSpaceId(stored)); await clearUnlockThrottle(); vault.v = 3;
      return { vault, key, stored };
    } finally { master.fill(0); }
  }
  const platformResult = preparedPlatformCredential ?? await createPlatformCredential();
  const browserAccessPrf = takeBrowserAccessPrf(platformResult.prfOutput) ?? platformResult.browserAccessPrf?.slice();
  const retainedProof = platformResult.prfOutput.slice();
  const kek = await derivePasskeyKek(platformResult.prfOutput, platformResult.record);
  const masterBytes = crypto.getRandomValues(new Uint8Array(32));
  const key = await importMasterKey(masterBytes);
  const stored: StoredPlatformVault = {
    v: 3,
    unlockMethod: 'platform',
    platform: platformResult.record,
    wrappedKey: await wrapMasterKey(masterBytes, kek, platformResult.record),
    payload: await encryptPayload(vault, key),
  };
  masterBytes.fill(0);
  if (!isActive()) throw new DOMException(uiLiteral('保险库创建流程已经结束'), 'AbortError');
  await installStoredVault(stored, expected);
  rememberSpace(vaultSpaceId(stored));
  await clearUnlockThrottle();
  vault.v = 3;
  const session = { vault, key, stored, browserAccessPrf };
  retainDeviceCredential(session, platformResult.record, retainedProof);
  return session;
}

/** Wrap an already-open vault with the device passkey that is currently unlocked. */
export async function adoptDeviceCredential(
  session: VaultSession,
  credential: { record: PlatformCredentialRecord; prfOutput: Uint8Array<ArrayBuffer> },
): Promise<void> {
  const current = session.stored;
  if (current.unlockMethod !== 'platform' || current.v !== 3) return;
  if (current.platform.credentialId === credential.record.credentialId) return;
  await withVaultMutation(session, async () => {
    const master = new Uint8Array(await crypto.subtle.exportKey('raw', session.key));
    try {
      const proof = credential.prfOutput.slice();
      const kek = await derivePasskeyKek(proof, credential.record);
      const next: StoredPlatformVault = {
        v: 3,
        unlockMethod: 'platform',
        spaceId: current.spaceId,
        platform: credential.record,
        wrappedKey: await wrapMasterKey(master, kek, credential.record),
        payload: current.payload,
      };
      await installStoredVault(next, current);
      session.stored = next;
    } finally {
      master.fill(0);
    }
  });
}

async function readUnlockThrottle(scope = 'unlock-throttle'): Promise<UnlockThrottle> {
  const value = await transaction<UnlockThrottle | undefined>('security', 'readonly', (store) => store.get(scope));
  return value && Number.isInteger(value.failures) && Number.isFinite(value.nextAllowedAt)
    ? value
    : { failures: 0, nextAllowedAt: 0 };
}

async function recordUnlockFailure(scope = 'unlock-throttle'): Promise<void> {
  const current = await readUnlockThrottle(scope);
  const failures = current.failures + 1;
  const delay = failures <= 3 ? 0 : Math.min(30_000, 1000 * 2 ** (failures - 4));
  await transaction('security', 'readwrite', (store) => store.put({ failures, nextAllowedAt: Date.now() + delay }, scope));
}

async function clearUnlockThrottle(scope = 'unlock-throttle'): Promise<void> {
  await transaction('security', 'readwrite', (store) => store.delete(scope));
}

async function enforceUnlockThrottle(): Promise<void> {
  const waitMs = await passwordUnlockWaitMs();
  if (waitMs > 0) throw new Error(uiTemplate`尝试次数过多，请 ${Math.ceil(waitMs / 1000)} 秒后重试`);
}

/** Read-only presentation of the existing guessing delay; never clears or extends it. */
export async function passwordUnlockWaitMs(): Promise<number> {
  return Math.max(0, (await readUnlockThrottle()).nextAllowedAt - Date.now());
}

/** A separate local guessing delay for root verification; it cannot strengthen an offline six-digit password. */
export async function unlockPersonalIdentityPassword(stored: import('./personal-identity-vault').StoredPersonalIdentity, password: string): Promise<import('./password-protection').PasswordCredentialResult> {
  if (stored.protection.method !== 'password') throw new Error(uiLiteral('请使用原通行密钥验证'));
  const protection = stored.protection, scope = `chamber:identity-throttle:${stored.identity.id}`;
  return withVaultLifecycle(async () => {
    const waitMs = Math.max(0, (await readUnlockThrottle(scope)).nextAllowedAt - Date.now());
    if (waitMs > 0) throw new Error(uiTemplate`尝试次数过多，请 ${Math.ceil(waitMs / 1000)} 秒后重试`);
    try {
      const credential = await derivePasswordCredential(password, protection.kdf, protection.passwordFormat);
      await (await import('./personal-identity-vault')).usePersonalIdentity(stored, credential, () => undefined);
      await clearUnlockThrottle(scope); return credential;
    } catch {
      await recordUnlockFailure(scope); throw new Error(uiLiteral('应用锁不正确，或本机身份保管数据损坏'));
    }
  });
}

export async function unlockVault(secret = '', preparedPlatformProof?: Promise<Uint8Array<ArrayBuffer>>, expectedStored?: StoredVault): Promise<VaultSession> {
  // A UI-provided WebAuthn request starts in the trusted gesture stack, but it
  // must settle before taking the cross-tab lifecycle lock. Otherwise a
  // cancelled/abandoned system sheet can block a fresh verification attempt.
  const platformProof = preparedPlatformProof ? await preparedPlatformProof : undefined;
  return withVaultLifecycle(async () => {
    if (expectedStored && !sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(expectedStored)), expectedStored)) throw staleVaultError();
    const session = await unlockVaultLocked(secret, platformProof, expectedStored);
    if (expectedStored) { selectedSpace = vaultSpaceId(session.stored); rememberSpace(selectedSpace); }
    return session;
  }).finally(() => { if (platformProof) { platformProof.fill(0); takeBrowserAccessPrf(platformProof)?.fill(0); } });
}

/** Background directory sync must never change the user's selected room.
 * Only an already unlocked browser collection can open these modern vaults. */
export async function unlockDirectorySyncRoom(secret: string, expected: StoredVault): Promise<VaultSession> {
  if (expected.v !== 3 || expected.unlockMethod !== 'password' || !expected.browserRoomKey) throw new Error(uiLiteral('此密室不能用于后台目录同步'));
  return withVaultLifecycle(async () => {
    if (!sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(expected)), expected)) throw staleVaultError();
    const session = await unlockVaultLocked(secret, undefined, expected);
    if (!session.vault.roomArchiveV2) throw new Error(uiLiteral('此密室不能用于后台目录同步'));
    return session;
  });
}

/** Prepare management of already-owned pending slots without changing selection. */
export async function unlockOwnedPendingSpace(id: string, credential: PlatformCredentialResult): Promise<VaultSession | null> {
  return withVaultLifecycle(async () => {
    const stored = await readStoredVaultUnlocked(id);
    if (!stored || stored.v !== 3 || stored.unlockMethod !== 'platform' || stored.platform.credentialId !== credential.record.credentialId) return null;
    const session = await unlockVaultLocked('', credential.prfOutput.slice(), stored);
    if (session.vault.role === 'creator' && session.vault.mls?.phase === 'awaiting-peer' &&
        session.vault.members.every(member => member.role === 'creator')) return session;
    releaseDeviceCredential(session);
    return null;
  });
}

/** Verify only the requested local slot for explicit management, without changing selection. */
export async function unlockLocalSpaceForManagement(id: string, credential: PlatformCredentialResult | null,
  verify: (record: PlatformCredentialRecord) => Promise<Uint8Array<ArrayBuffer>>,
  passwordVerification?: (verify: (password: string) => Promise<VaultSession>, passwordFormat?: 'numeric-6') => Promise<VaultSession>): Promise<VaultSession> {
  const stored = await withVaultLifecycle(() => readStoredVaultUnlocked(id));
  if (stored?.v === 3 && stored.unlockMethod === 'password' && passwordVerification) {
    return passwordVerification(password => withVaultLifecycle(async () => {
      if (!sameStoredVault(await readStoredVaultUnlocked(id), stored)) throw staleVaultError();
      const session = await unlockVaultLocked(password, undefined, stored);
      if (!sameStoredVault(await readStoredVaultUnlocked(id), stored)) throw staleVaultError();
      return session;
    }), stored.passwordFormat);
  }
  if (!stored || stored.v !== 3 || stored.unlockMethod !== 'platform') {
    throw new Error(uiLiteral('请先打开此密室完成访问密钥升级'));
  }
  const proof = credential?.record.credentialId === stored.platform.credentialId
    ? credential.prfOutput.slice() : await verify(stored.platform);
  try {
    return await withVaultLifecycle(async () => {
      if (!sameStoredVault(await readStoredVaultUnlocked(id), stored)) throw staleVaultError();
      return unlockVaultLocked('', proof, stored);
    });
  } finally { proof.fill(0); }
}

export const unlockSpaceForRemoval = unlockLocalSpaceForManagement;

/** Resume an in-memory capability only from its unchanged, authenticated durable snapshot. */
export async function resumeVaultSession(session: Pick<VaultSession, 'key' | 'stored' | 'browserAccessPrf'>): Promise<VaultSession> {
  return withVaultLifecycle(async () => {
    const stored = await readStoredVaultUnlocked(vaultSpaceId(session.stored));
    if (!stored || !sameStoredVault(stored, session.stored)) throw staleVaultError();
    if (stored.unlockMethod === 'recovery') throw new Error(uiLiteral('恢复保险库尚未绑定到本设备'));
    let vault: Vault;
    if (stored.v === 1) {
      const plaintext = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: fromBase64Url(stored.iv),
          additionalData: encoder.encode('quiet-room-vault-v1'),
          tagLength: 128,
        },
        session.key,
        fromBase64Url(stored.ciphertext),
      );
      vault = JSON.parse(decoder.decode(plaintext)) as Vault;
      if (vault.v !== 1 || !vault.roomId || !vault.identity?.publicBundle?.deviceId) throw new Error('INVALID_VAULT');
    } else {
      vault = await decryptPayload(stored.payload, session.key);
    }
    // Pending operations may have changed the old object before failing to
    // commit. Never let those partial in-memory changes become resumed state.
    return { vault, key: session.key, stored, browserAccessPrf: session.browserAccessPrf };
  });
}

/** Re-read and authenticate the original wrapper for this exact operation/slot. */
export async function reauthenticateVault(session: VaultSession, secret = '', signal?: AbortSignal): Promise<VaultSession> {
  return withVaultLifecycle(async () => {
    signal?.throwIfAborted();
    const stored = await readStoredVaultUnlocked(vaultSpaceId(session.stored));
    if (!stored || !sameStoredVault(stored, session.stored)) throw staleVaultError();
    const verified = await unlockVaultLocked(secret, undefined, stored);
    signal?.throwIfAborted();
    if (!sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(stored)), stored)) throw staleVaultError();
    return verified;
  });
}

function isPasskeyOnlyVault(stored: { v?: number; unlockMethod?: string }): boolean {
  return stored.v === 3 && stored.unlockMethod === 'platform';
}

async function unlockVaultLocked(secret: string, preparedPlatformProof?: Uint8Array<ArrayBuffer>, explicitStored?: StoredVault): Promise<VaultSession> {
  const stored = explicitStored ?? await readStoredVaultUnlocked();
  if (!stored) throw new Error(uiLiteral('本机没有可解锁的会话'));
  if (stored.unlockMethod === 'recovery') throw new Error(uiLiteral('恢复包需要先输入独立恢复码'));
  const passkeyOnly = isPasskeyOnlyVault(stored);
  if (!passkeyOnly) await enforceUnlockThrottle();
  const decryptStarted = performance.now();
  try {
    let unlocked: VaultSession;
    if (stored.v === 1) {
      const { bytes } = await deriveGestureBytes(secret, stored.kdf);
      const key = await crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt']);
      bytes.fill(0);
      const plaintext = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: fromBase64Url(stored.iv),
          additionalData: encoder.encode('quiet-room-vault-v1'),
          tagLength: 128,
        },
        key,
        fromBase64Url(stored.ciphertext),
      );
      const vault = JSON.parse(decoder.decode(plaintext)) as Vault;
      if (vault.v !== 1 || !vault.roomId || !vault.identity?.publicBundle?.deviceId) throw new Error('INVALID_VAULT');
      unlocked = { vault, key, stored };
    } else if (stored.unlockMethod === 'password') {
      const master = await unwrapPasswordMaster(stored, secret);
      try {
        const key = await importMasterKey(master);
        unlocked = { vault: await decryptPayload(stored.payload, key), key, stored };
      } finally { master.fill(0); }
    } else {
      // UI callers prepare WebAuthn before lifecycle/IndexedDB work so Safari
      // keeps trusted activation. Non-UI diagnostics retain the direct path.
      const prfOutput = preparedPlatformProof ?? await unlockPlatformCredential(stored.platform);
      const browserAccessPrf = takeBrowserAccessPrf(prfOutput);
      const retainedProof = prfOutput.slice();
      const migrationPrfOutput = stored.v === 2 ? prfOutput.slice() : null;
      if (stored.v === 2 && !stored.kdf) throw new Error('INVALID_VAULT');
      const kek = stored.v === 2
        ? await derivePlatformKek(prfOutput, (await deriveGestureBytes(secret, stored.kdf!)).bytes)
        : await derivePasskeyKek(prfOutput, stored.platform);
      const masterBytes = await unwrapMasterKey(stored, kek);
      const key = await importMasterKey(masterBytes);
      const vault = await decryptPayload(stored.payload, key);
      if (stored.v === 2 && migrationPrfOutput) {
        const nextKek = await derivePasskeyKek(migrationPrfOutput, stored.platform);
        vault.v = 3;
        const migrated: StoredPlatformVault = {
          v: 3,
          unlockMethod: 'platform',
          platform: stored.platform,
          wrappedKey: await wrapMasterKey(masterBytes, nextKek, stored.platform),
          payload: await encryptPayload(vault, key),
        };
        await installStoredVault(migrated, stored);
        unlocked = { vault, key, stored: migrated, browserAccessPrf };
      } else {
        unlocked = { vault, key, stored, browserAccessPrf };
      }
      if (unlocked.stored.unlockMethod === 'platform' && unlocked.stored.v === 3) {
        retainDeviceCredential(unlocked, unlocked.stored.platform, retainedProof);
      } else retainedProof.fill(0);
      masterBytes.fill(0);
    }
    if (!explicitStored) rememberSpace(vaultSpaceId(unlocked.stored));
    if (!passkeyOnly) await clearUnlockThrottle();
    return unlocked;
  } catch (error) {
    if (isPlatformVaultCancellation(error) || error instanceof UnlockStageError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    if (passkeyOnly) {
      preparedPlatformProof?.fill(0);
      throw new UnlockStageError(uiLiteral('本机保险库无法用这次验证结果打开。请重试或一起恢复。'), 'S4', performance.now() - decryptStarted);
    }
    await recordUnlockFailure().catch(() => undefined);
    throw new Error(stored.v === 2
      ? uiLiteral('手势、设备安全凭据不正确，或本机保险库已经损坏')
      : stored.unlockMethod === 'gesture'
        ? uiLiteral('手势不正确，或本机保险库已经损坏')
        : uiLiteral('密码不正确，或本机保险库已经损坏'));
  }
}

function archiveCheckpointId(session: VaultSession, id: string): string {
  return `archive-checkpoint:${vaultSpaceId(session.stored)}:${id}`;
}

function archiveCheckpoints(state?: RoomArchiveState): ArchiveCheckpoint[] {
  return [state?.preparing?.next, state?.pending?.object].filter((value): value is ArchiveCheckpoint => !!value);
}

export async function loadArchiveCheckpoint(session: VaultSession, value: ArchiveCheckpoint): Promise<ArchiveObject> {
  if (!isArchiveCheckpointRef(value)) return value;
  if (!/^[0-9a-f-]{36}$/i.test(value.id) || !/^[A-Za-z0-9_-]{43}$/.test(value.hash)) {
    throw new Error(uiLiteral('备份来源已改变，请保留本机数据'));
  }
  const id = `${localDataScope(session.vault)}:${archiveCheckpointId(session, value.id)}`;
  const record = await transaction<StoredLocalRecord | undefined>('preferences', 'readonly', store => store.get(id));
  if (!record || record.id !== id) throw new Error(uiLiteral('备份来源已改变，请保留本机数据'));
  const object = await decryptLocalRecord<ArchiveObject>(session, 'preferences', record);
  if (object.v !== 2 || object.id !== value.id || archiveObjectHash(object) !== value.hash) {
    throw new Error(uiLiteral('备份来源已改变，请保留本机数据'));
  }
  return object;
}

/** Portable exports and repaired local slots must not inherit another slot's
 * local-only references. They retain the same encrypted upload object/ID. */
async function materializeRoomArchiveState(session: VaultSession, source = session.vault.archiveState): Promise<RoomArchiveState | undefined> {
  const state = structuredClone(source);
  if (state?.preparing?.next) state.preparing.next = await loadArchiveCheckpoint(session, state.preparing.next);
  if (state?.pending) state.pending.object = await loadArchiveCheckpoint(session, state.pending.object);
  return state;
}

/** Publish the compact vault and its encrypted checkpoint in one transaction.
 * Crash/abort cannot leave a reference without its object, retire a live object,
 * or advance the in-memory backup cursor. Existing inline objects are accepted. */
export async function saveRoomArchiveState(session: VaultSession, state: RoomArchiveState, mutation?: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, lease => saveRoomArchiveState(session, state, lease));
  if (session.stored.v === 1 || session.stored.unlockMethod === 'recovery') throw staleVaultError();
  const next = structuredClone(state);
  const records: StoredLocalRecord[] = [];
  const compact = async (value: ArchiveCheckpoint): Promise<ArchiveCheckpoint> => {
    if (isArchiveCheckpointRef(value)) return value;
    const hash = archiveObjectHash(value);
    const id = archiveCheckpointId(session, value.id);
    const existing = await transaction<StoredLocalRecord | undefined>('preferences', 'readonly', store =>
      store.get(`${localDataScope(session.vault)}:${id}`));
    if (existing) {
      const original = await decryptLocalRecord<ArchiveObject>(session, 'preferences', existing);
      if (archiveObjectHash(original) !== hash) throw new Error(uiLiteral('备份来源已改变，请保留本机数据'));
    } else records.push(await encryptLocalRecord(session, 'preferences', id, value));
    return { v: 1, id: value.id, hash };
  };
  if (next.preparing?.next) next.preparing.next = await compact(next.preparing.next);
  if (next.pending) next.pending.object = await compact(next.pending.object);
  const retained = new Set(archiveCheckpoints(next).map(value => value.id));
  const retired = archiveCheckpoints(session.vault.archiveState)
    .filter(value => isArchiveCheckpointRef(value) && !retained.has(value.id));
  const nextVault = { ...session.vault, archiveState: next };
  const nextStored = { ...session.stored, payload: await encryptPayload(nextVault, session.key) };
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['vault', 'preferences'], 'readwrite');
    putCurrentVault(tx, nextStored, session.stored);
    for (const record of records) tx.objectStore('preferences').put(record);
    for (const value of retired) tx.objectStore('preferences').delete(`${localDataScope(session.vault)}:${archiveCheckpointId(session, value.id)}`);
    tx.oncomplete = () => { database.close(); session.vault = nextVault; session.stored = nextStored; resolve(); };
    tx.onabort = () => { database.close(); reject(tx.error ?? staleVaultError()); };
    tx.onerror = () => reject(tx.error ?? staleVaultError());
  });
}

/** Compact once before opening the chat, including interrupted older uploads. */
export async function compactRoomArchiveState(session: VaultSession, signal?: AbortSignal): Promise<void> {
  if (!archiveCheckpoints(session.vault.archiveState).some(value => !isArchiveCheckpointRef(value))) return;
  await withVaultMutation(session, async mutation => {
    signal?.throwIfAborted();
    if (session.vault.archiveState && archiveCheckpoints(session.vault.archiveState).some(value => !isArchiveCheckpointRef(value))) {
      await saveRoomArchiveState(session, session.vault.archiveState, mutation);
    }
  });
}

export async function saveVault(session: VaultSession, mutation?: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, (lease) => saveVault(session, lease));
  if (session.stored.unlockMethod === 'recovery') throw new Error(uiLiteral('恢复保险库尚未绑定到本设备'));
  let nextStored: StoredVault;
  if (session.stored.v === 1) {
    nextStored = await encryptLegacyVault(
      session.vault,
      session.key,
      session.stored.kdf,
      session.stored.unlockMethod ?? 'password',
    );
  } else {
    nextStored = { ...session.stored, payload: await encryptPayload(session.vault, session.key) };
  }
  await installStoredVault(nextStored, session.stored);
  session.stored = nextStored;
}

async function reencryptAllLocalData(session: VaultSession, migratedSession: VaultSession): Promise<void> {
  const [history, outbox, pendingReceipts, uploadPlans, preferences] = await Promise.all([
    loadHistory(session),
    loadOutbox(session),
    loadPendingReceipts(session),
    loadUploadPlans(session),
    loadUiPreferences(session),
  ]);
  const [historyRecords, outboxRecords, receiptRecords, uploadRecords, preferenceRecord] = await Promise.all([
    Promise.all(history.map((message) => encryptHistoryRecord(migratedSession, message))),
    Promise.all(outbox.map((item) => encryptLocalRecord(migratedSession, 'outbox', item.clientMsgId, item))),
    Promise.all(pendingReceipts.map((receipt) =>
      encryptLocalRecord(migratedSession, 'receiptOutbox', receipt.clientMsgId, receipt))),
    Promise.all(uploadPlans.map((plan) => encryptLocalRecord(migratedSession, 'uploads', plan.blobId, plan))),
    encryptLocalRecord(
      migratedSession,
      'preferences',
      `ui:${migratedSession.vault.identity.publicBundle.deviceId}`,
      preferences,
    ),
  ]);

  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['vault', 'history', 'outbox', 'receiptOutbox', 'uploads', 'preferences'], 'readwrite');
    putCurrentVault(tx, migratedSession.stored, session.stored);
    for (const record of historyRecords) tx.objectStore('history').put(record);
    for (const record of outboxRecords) tx.objectStore('outbox').put(record);
    for (const record of receiptRecords) tx.objectStore('receiptOutbox').put(record);
    for (const record of uploadRecords) tx.objectStore('uploads').put(record);
    tx.objectStore('preferences').put(preferenceRecord);
    tx.oncomplete = () => {
      database.close();
      resolve();
    };
    tx.onabort = () => {
      database.close();
      reject(tx.error ?? new Error(uiLiteral('设备保险库迁移事务失败')));
    };
    tx.onerror = () => reject(tx.error ?? new Error(uiLiteral('设备保险库迁移事务失败')));
  });
}

export async function migrateVaultToPlatform(
  session: VaultSession,
  _legacySecret = '',
  preparedPlatformCredential?: PlatformCredentialResult,
): Promise<void> {
  return withVaultMutation(session, () => migrateVaultToPlatformLocked(session, preparedPlatformCredential));
}

async function migrateVaultToPlatformLocked(
  session: VaultSession,
  preparedPlatformCredential?: PlatformCredentialResult,
): Promise<void> {
  if (session.stored.v !== 1) return;
  const platformResult = preparedPlatformCredential ?? await createPlatformCredential();
  const kek = await derivePasskeyKek(platformResult.prfOutput, platformResult.record);
  const masterBytes = crypto.getRandomValues(new Uint8Array(32));
  const key = await importMasterKey(masterBytes);
  session.vault.v = 3;
  const stored: StoredPlatformVault = {
    v: 3,
    unlockMethod: 'platform',
    platform: platformResult.record,
    wrappedKey: await wrapMasterKey(masterBytes, kek, platformResult.record),
    payload: await encryptPayload(session.vault, key),
  };
  masterBytes.fill(0);
  const migratedSession: VaultSession = { vault: session.vault, key, stored };
  await reencryptAllLocalData(session, migratedSession);
  session.key = key;
  session.stored = stored;
  await clearUnlockThrottle();
}

async function recoveryKek(codeBytes: Uint8Array<ArrayBuffer>, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', codeBytes, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: encoder.encode('quiet-room-recovery-kek-v2') },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  codeBytes.fill(0);
  return key;
}

function formatRecoveryCode(bytes: Uint8Array<ArrayBuffer>): string {
  const body = toBase64Url(bytes);
  return `QR2-${body.match(/.{1,5}/g)?.join(' ') ?? body}`;
}

function parseRecoveryCode(value: string): Uint8Array<ArrayBuffer> {
  const normalized = value.replace(/\s+/g, '');
  if (!normalized.startsWith('QR2-')) throw new Error(uiLiteral('恢复码格式不正确'));
  const bytes = fromBase64Url(normalized.slice(4));
  if (bytes.length !== 32) throw new Error(uiLiteral('恢复码长度不正确'));
  return bytes;
}

export type PreparedRecoveryExport = RecoveryExport & { blob: Blob; filename: string };

export async function prepareRecoveryPackage(session: VaultSession): Promise<PreparedRecoveryExport> {
  return withVaultMutation(session, (mutation) => prepareRecoveryPackageLocked(session, mutation));
}

async function prepareRecoveryPackageLocked(session: VaultSession, mutation: VaultMutation): Promise<PreparedRecoveryExport> {
  if(session.vault.migrationSource||session.vault.personalBinding&&session.vault.personalMigration?.state!=='staged')throw new Error(uiLiteral('此密室使用助记词身份恢复，不能导出旧设备私钥恢复包'));
  if ((session.stored.v !== 2 && session.stored.v !== 3) || (session.stored.unlockMethod !== 'platform' && session.stored.unlockMethod !== 'password')) {
    throw new Error(uiLiteral('请先完成设备保险库升级'));
  }
  await saveVault(session, mutation);
  const exportedAt = new Date().toISOString();
  const recoveryCodeBytes = crypto.getRandomValues(new Uint8Array(32));
  const displayCode = formatRecoveryCode(recoveryCodeBytes.slice());
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const kek = await recoveryKek(recoveryCodeBytes, salt);
  const masterBytes = new Uint8Array(await crypto.subtle.exportKey('raw', session.key));
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: encoder.encode(`quiet-room-recovery-v3:${exportedAt}`),
      tagLength: 128,
    },
    kek,
    masterBytes,
  );
  masterBytes.fill(0);
  const exportVault = structuredClone(session.vault);
  if(exportVault.archiveState)exportVault.archiveState=await materializeRoomArchiveState(session);
  delete exportVault.backup;
  delete exportVault.spaceRecoveryCode;
  delete exportVault.historyRestoreTask;
  delete exportVault.recoverySource;
  const body = JSON.stringify({
    format: 'quiet-room-recovery',
    version: 3,
    exportedAt,
    payload: await encryptPayload(exportVault, session.key),
    recovery: {
      salt: toBase64Url(salt),
      iv: toBase64Url(iv),
      ciphertext: toBase64Url(ciphertext),
    },
  }, null, 2);
  // Preparing a package must not open an OS save surface. The caller displays
  // the independent code before the user explicitly starts the file download.
  return {
    exportedAt,
    recoveryCode: displayCode,
    blob: new Blob([body], { type: 'application/json' }),
    filename: `quiet-room-recovery-${exportedAt.slice(0, 10)}.json`,
  };
}

export async function importRecoveryPackage(file: File): Promise<void> {
  return withVaultLifecycle(() => importRecoveryPackageLocked(file));
}

async function importRecoveryPackageLocked(file: File): Promise<void> {
  const parsed: unknown = JSON.parse(await file.text());
  if (!parsed || typeof parsed !== 'object') throw new Error(uiLiteral('恢复包格式不正确'));
  const record = parsed as Record<string, unknown>;
  if (record.format !== 'quiet-room-recovery') throw new Error(uiLiteral('这不是有效的 Chamber 恢复包'));
  if (record.version === 2 || record.version === 3) {
    const stored: StoredRecoveryVault = {
      v: record.version,
      unlockMethod: 'recovery',
      exportedAt: String(record.exportedAt ?? ''),
      payload: record.payload as StoredRecoveryVault['payload'],
      recovery: record.recovery as StoredRecoveryVault['recovery'],
    };
    if (!validateRecoveryStoredVault(stored)) throw new Error(uiLiteral('恢复包格式或安全参数不正确'));
    await transaction('vault', 'readwrite', (store) => store.put({ ...stored, spaceId: selectedSpace }, selectedSpace));
    return;
  }
  if (!validateLegacyStoredVault(record.vault)) throw new Error(uiLiteral('这不是有效的 Chamber 恢复包'));
  await transaction('vault', 'readwrite', (store) => store.put({ ...(record.vault as LegacyStoredVault), spaceId: selectedSpace }, selectedSpace));
}

export async function unlockRecoveryVault(recoveryCode: string): Promise<VaultSession> {
  return withVaultLifecycle(() => unlockRecoveryVaultLocked(recoveryCode));
}

/** Install only a locally authenticated cloud checkpoint. Never install old MLS sender state as an active device. */
export async function installCloudRecovery(bundle: CloudRecoveryBundle, recoveryBytes: Uint8Array<ArrayBuffer>, expected: StoredVault | null, signal: AbortSignal): Promise<VaultSession> {
  return withVaultLifecycle(async () => {
    signal.throwIfAborted();
    if (!sameStoredVault(await readStoredVaultUnlocked(), expected)) throw staleVaultError();
    const vault = structuredClone(bundle.checkpoint);
    delete vault.backup;
    delete vault.historyRestoreTask;
    vault.recoverySource = { backupId: bundle.backupId, archives: structuredClone(bundle.archives), galleryHidden: structuredClone(bundle.galleryHidden ?? []) };
    const masterBytes = crypto.getRandomValues(new Uint8Array(32));
    const key = await importMasterKey(masterBytes);
    const salt = crypto.getRandomValues(new Uint8Array(32));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const exportedAt = new Date().toISOString();
    try {
      const kek = await recoveryKek(recoveryBytes, salt);
      const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv,
        additionalData: encoder.encode(`quiet-room-recovery-v3:${exportedAt}`), tagLength: 128 }, kek, masterBytes);
      const stored: StoredRecoveryVault = { spaceId: expected ? vaultSpaceId(expected) : selectedSpace, v: 3, unlockMethod: 'recovery', exportedAt,
        payload: await encryptPayload(vault, key), recovery: { salt: toBase64Url(salt), iv: toBase64Url(iv), ciphertext: toBase64Url(ciphertext) } };
      signal.throwIfAborted();
      const database = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction('vault', 'readwrite');
        const current = tx.objectStore('vault').get(expected ? vaultSpaceId(expected) : selectedSpace);
        current.onsuccess = () => {
          const actual = validateStoredVault(current.result) ? current.result : null;
          if (signal.aborted || !sameStoredVault(actual, expected)) { tx.abort(); return; }
          tx.objectStore('vault').put(stored, vaultSpaceId(stored));
        };
        const abort = () => { try { tx.abort(); } catch { /* settled */ } };
        signal.addEventListener('abort', abort, { once: true });
        const release = () => { signal.removeEventListener('abort', abort); database.close(); };
        tx.oncomplete = () => { release(); resolve(); };
        tx.onabort = () => { release(); reject(signal.reason ?? tx.error ?? staleVaultError()); };
        tx.onerror = () => reject(tx.error);
      });
      return { vault, key, stored };
    } finally { masterBytes.fill(0); recoveryBytes.fill(0); }
  });
}

/** Compare authenticated archive records with a consistent local snapshot before planning an import. */
export async function findMissingArchivedMessages(
  session: VaultSession, messages: DecryptedMessage[], scope: 'chat' | 'gallery' | 'all', signal?: AbortSignal,
): Promise<DecryptedMessage[]> {
  signal?.throwIfAborted();
  if (scope !== 'chat' && session.vault.role !== 'creator') throw new Error(uiLiteral('此参与方没有保险箱入口'));
  const storeName = scope === 'gallery' ? 'restoredGallery' : 'history';
  // One snapshot transaction per archive part rather than reopening IDB twice per record.
  const existingDatabase = await openDatabase();
  const existing = await new Promise<[Map<number, StoredHistory>, Map<number, StoredHistory>, Map<number, StoredHistory>]>
  ((resolve, reject) => {
    const maps: [Map<number, StoredHistory>, Map<number, StoredHistory>, Map<number, StoredHistory>] = [new Map(), new Map(), new Map()];
    const tx = existingDatabase.transaction(['history', 'galleryHistory', 'restoredGallery'], 'readonly');
    for (const [index, name] of (['history', 'galleryHistory', 'restoredGallery'] as const).entries()) for (const message of messages) {
      const request = tx.objectStore(name).get(`${localDataScope(session.vault)}:${message.seq}`);
      request.onsuccess = () => { if (request.result) maps[index]!.set(message.seq, request.result); };
    }
    tx.oncomplete = () => { existingDatabase.close(); resolve(maps); };
    tx.onabort = () => { existingDatabase.close(); reject(tx.error ?? new Error(uiLiteral('历史读取失败'))); };
    tx.onerror = () => reject(tx.error);
  });
  const missing: DecryptedMessage[] = [];
  for (const message of messages) {
    if (!Number.isSafeInteger(message.seq) || message.seq < 1 || !isMessagePayload(message.payload) ||
        typeof message.clientMsgId !== 'string' || typeof message.senderId !== 'string' || typeof message.acceptedAt !== 'string') throw new Error(uiLiteral('历史备份记录不正确'));
    const galleryOnly = message.payload.kind === 'gallery-image' || message.payload.kind === 'gallery-file';
    if (scope === 'chat' && galleryOnly) continue;
    const galleryProjectionEvent = message.payload.kind === 'message-delete';
    if (scope === 'gallery' && !isGalleryMediaPayload(message.payload) && !galleryProjectionEvent) continue;
    const [historyRecord, galleryRecord, restoredRecord] = existing.map(records => records.get(message.seq));
    for (const previous of [historyRecord, galleryRecord, restoredRecord]) if (previous) {
      const decrypted = (await decryptHistoryRecords(session, [previous], signal, { strict: true }))[0];
      if (!decrypted || !sameHistoryMessage(decrypted, message)) throw new Error(uiLiteral('历史记录与本机数据冲突'));
    }
    const previous = storeName === 'history' ? historyRecord : restoredRecord;
    if (previous) {
      continue;
    }
    missing.push(message);
  }
  signal?.throwIfAborted();
  return missing;
}

/** Imported content never advances MLS, network cursors, receipts, or an ordinary linked device's access. */
export async function importArchivedMessages(
  session: VaultSession,
  messages: DecryptedMessage[],
  scope: 'chat' | 'gallery' | 'all',
  signal?: AbortSignal,
  onCommit: (changed: boolean, imported: readonly DecryptedMessage[]) => void = () => undefined,
): Promise<number> {
  return withVaultMutation(session, async () => {
    signal?.throwIfAborted();
    if (scope !== 'chat' && session.vault.role !== 'creator') throw new Error(uiLiteral('此参与方没有保险箱入口'));
    const storeName = scope === 'gallery' ? 'restoredGallery' : 'history';
    const records: StoredHistory[] = [];
    const missing = await findMissingArchivedMessages(session, messages, scope, signal);
    for (const message of missing) records.push(await encryptHistoryRecord(session, message));
    const mediaRecords = scope === 'gallery' ? [] : records.filter((_, index) => isGalleryMediaPayload(missing[index]!.payload));
    // Gallery recovery counts media, not the internal deletion projections.
    const importedContentCount = missing.filter(message => scope !== 'gallery' || isGalleryMediaPayload(message.payload)).length;
    signal?.throwIfAborted();
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(['vault', storeName, ...(mediaRecords.length ? ['galleryHistory'] : [])], 'readwrite');
      const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
      current.onsuccess = () => { if (!sameStoredVault(current.result, session.stored) || signal?.aborted) tx.abort(); };
      for (const record of records) tx.objectStore(storeName).put(record);
      for (const record of mediaRecords) tx.objectStore('galleryHistory').put(record);
      const abort = () => { try { tx.abort(); } catch { /* already complete */ } };
      signal?.addEventListener('abort', abort, { once: true });
      const release = () => { signal?.removeEventListener('abort', abort); database.close(); };
      tx.oncomplete = () => { release(); resolve(); };
      tx.onabort = () => { release(); reject(signal?.reason ?? tx.error ?? staleVaultError()); };
      tx.onerror = () => reject(tx.error);
    });
    onCommit(records.length > 0, missing);
    return importedContentCount;
  });
}

async function unlockRecoveryVaultLocked(recoveryCode: string): Promise<VaultSession> {
  const stored = await readStoredVaultUnlocked();
  if (!stored || stored.unlockMethod !== 'recovery') throw new Error(uiLiteral('本机没有等待恢复的保险库'));
  await enforceUnlockThrottle();
  try {
    const codeBytes = recoveryCode.trim().startsWith('QR3-') ? parseCloudRecoveryCode(recoveryCode).secret : parseRecoveryCode(recoveryCode);
    const kek = await recoveryKek(codeBytes, fromBase64Url(stored.recovery.salt));
    const plaintext = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: fromBase64Url(stored.recovery.iv),
        additionalData: encoder.encode(`quiet-room-recovery-v${stored.v}:${stored.exportedAt}`),
        tagLength: 128,
      },
      kek,
      fromBase64Url(stored.recovery.ciphertext),
    );
    if (plaintext.byteLength !== 32) throw new Error('INVALID_MASTER_KEY');
    const masterBytes = new Uint8Array(plaintext);
    const key = await importMasterKey(masterBytes);
    masterBytes.fill(0);
    const vault = await decryptPayload(stored.payload, key);
    vault.historyUnavailableBeforeSeq = vault.lastSeq;
    await clearUnlockThrottle();
    return { vault, key, stored };
  } catch {
    await recordUnlockFailure().catch(() => undefined);
    throw new Error(uiLiteral('恢复码不正确，或恢复包已经损坏'));
  }
}

export async function bindRecoveredVaultToPlatform(
  session: VaultSession,
  _legacySecret = '',
  preparedPlatformCredential?: PlatformCredentialResult,
): Promise<void> {
  return withVaultMutation(session, () => bindRecoveredVaultToPlatformLocked(session, preparedPlatformCredential));
}

async function bindRecoveredVaultToPlatformLocked(
  session: VaultSession,
  preparedPlatformCredential?: PlatformCredentialResult,
): Promise<void> {
  if (session.stored.unlockMethod !== 'recovery') throw new Error(uiLiteral('当前保险库不需要重新绑定'));
  const platformResult = preparedPlatformCredential ?? await createPlatformCredential();
  if (session.vault.protocol === 'mls-rfc9420') {
    // A checkpoint cannot know all later sends, pending ciphertext, or the
    // private path created by a later self-commit. Never reuse its MLS sender.
    const checkpoint = session.vault;
    const identity = await generateIdentity();
    const accessToken = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
    const request = await createRecoveryRequest(checkpoint, identity.publicBundle, accessToken);
    const nextVault: Vault = {
      ...checkpoint,
      identity,
      accessToken,
      pairingState: 'recovering',
      mls: { protocol: 'mls-rfc9420', phase: 'awaiting-welcome' },
      pendingRecovery: {
        request,
        checkpointMembers: structuredClone(checkpoint.members),
        checkpointEventSeq: checkpoint.mls?.lastEventSeq ?? 0,
      },
      pendingDeviceLinks: undefined,
      pendingDeviceLinkId: undefined,
      recoveryExportedAt: undefined,
      lastSeq: 0,
      lastReceiptSeq: 0,
      historyUnavailableBeforeSeq: 0,
    };
    const replacement = await createVaultLocked(nextVault, '', 'platform', platformResult, () => true, session.stored);
    session.vault = replacement.vault;
    session.key = replacement.key;
    session.stored = replacement.stored;
    return;
  }
  const kek = await derivePasskeyKek(platformResult.prfOutput, platformResult.record);
  const masterBytes = new Uint8Array(await crypto.subtle.exportKey('raw', session.key));
  session.vault.v = 3;
  const stored: StoredPlatformVault = {
    v: 3,
    unlockMethod: 'platform',
    platform: platformResult.record,
    wrappedKey: await wrapMasterKey(masterBytes, kek, platformResult.record),
    payload: await encryptPayload(session.vault, session.key),
  };
  masterBytes.fill(0);
  await installStoredVault(stored, session.stored);
  session.stored = stored;
  await clearUnlockThrottle();
}

async function encryptHistoryRecord(session: VaultSession, message: DecryptedMessage): Promise<StoredHistory> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const additionalData = encoder.encode(`quiet-room-history-v1:${localDataScope(session.vault)}:${message.seq}`);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData, tagLength: 128 },
    session.key,
    encoder.encode(JSON.stringify(message)),
  );
  return {
    id: `${localDataScope(session.vault)}:${message.seq}`,
    roomId: localDataScope(session.vault),
    seq: message.seq,
    iv: toBase64Url(iv),
    ciphertext: toBase64Url(ciphertext),
  };
}

function sameHistoryMessage(left: DecryptedMessage, right: DecryptedMessage): boolean {
  return left.seq === right.seq
    && left.clientMsgId === right.clientMsgId
    && left.senderId === right.senderId
    && left.acceptedAt === right.acceptedAt
    && canonicalStringify(left.payload) === canonicalStringify(right.payload);
}

async function assertCompatibleHistoryRecord(
  session: VaultSession,
  message: DecryptedMessage,
  storeName: 'history' | 'galleryHistory' | 'restoredGallery',
): Promise<StoredHistory | undefined> {
  const existing = await transaction<StoredHistory | undefined>(storeName, 'readonly', store =>
    store.get(`${localDataScope(session.vault)}:${message.seq}`));
  if (!existing) return undefined;
  const decrypted = (await decryptHistoryRecords(session, [existing], undefined, { strict: true }))[0];
  if (!decrypted || !sameHistoryMessage(decrypted, message)) throw new Error(uiLiteral('历史记录与本机数据冲突'));
  return existing;
}

export async function saveHistoryMessage(session: VaultSession, message: DecryptedMessage, mutation?: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, (lease) => saveHistoryMessage(session, message, lease));
  await assertCompatibleHistoryRecord(session, message, 'history');
  const isGalleryMedia = isGalleryMediaPayload(message.payload);
  if (isGalleryMedia) await assertCompatibleHistoryRecord(session, message, 'galleryHistory');
  const record = await encryptHistoryRecord(session, message);
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const stores = isGalleryMedia ? ['history', 'galleryHistory', 'vault'] : ['history', 'vault'];
    const tx = database.transaction(stores, 'readwrite');
    const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
    current.onsuccess = () => {
      if (!sameStoredVault(current.result, session.stored)) {
        tx.abort();
        return;
      }
      tx.objectStore('history').put(record);
      if (isGalleryMedia) tx.objectStore('galleryHistory').put(record);
    };
    current.onerror = () => tx.abort();
    tx.oncomplete = () => {
      database.close();
      resolve();
    };
    tx.onabort = () => {
      database.close();
      reject(tx.error ?? staleVaultError());
    };
    tx.onerror = () => reject(tx.error ?? new Error(uiLiteral('历史记录写入失败')));
  });
}

export async function loadHistory(session: VaultSession): Promise<DecryptedMessage[]> {
  const records = await transaction<StoredHistory[]>('history', 'readonly', (store) =>
    store.index('roomId').getAll(IDBKeyRange.only(localDataScope(session.vault))),
  );
  return decryptHistoryRecords(session, records.sort((left, right) => left.seq - right.seq));
}

export async function loadHistoryPage(
  session: VaultSession,
  { limit = 200, beforeSeq, signal }: { limit?: number; beforeSeq?: number; signal?: AbortSignal } = {},
): Promise<DecryptedMessage[]> {
  signal?.throwIfAborted();
  const boundedLimit = Math.min(Math.max(Math.floor(limit), 1), 1000);
  const database = await openDatabase();
  const records = await new Promise<StoredHistory[]>((resolve, reject) => {
    const tx = database.transaction('history', 'readonly');
    const index = tx.objectStore('history').index('roomSeq');
    const upper = typeof beforeSeq === 'number' && Number.isSafeInteger(beforeSeq)
      ? beforeSeq - 1
      : Number.MAX_SAFE_INTEGER;
    const request = index.openCursor(
      IDBKeyRange.bound([localDataScope(session.vault), 0], [localDataScope(session.vault), upper]),
      'prev',
    );
    const collected: StoredHistory[] = [];
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || collected.length >= boundedLimit) return;
      collected.push(cursor.value as StoredHistory);
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new DOMException('Local history read aborted', 'AbortError'));
    tx.oncomplete = () => resolve(collected.sort((left, right) => left.seq - right.seq));
  }).finally(() => database.close());
  return decryptHistoryRecords(session, records, signal);
}

export async function loadHistoryPageAfter(
  session: VaultSession,
  { limit = 200, afterSeq = 0, signal, strict = false }: { limit?: number; afterSeq?: number; signal?: AbortSignal; strict?: boolean } = {},
): Promise<DecryptedMessage[]> {
  return decryptHistoryRecords(session, await loadHistoryRecordsAfter(session, { limit, afterSeq, signal }), signal, { strict });
}

/** Repair only duplicate controls proven by this identity's complete authenticated
 * current window. Missing/foreign/contradictory history must remain fail-closed. */
export async function repairDuplicateWindowControls(session: VaultSession, signal?: AbortSignal, mutation?: VaultMutation): Promise<boolean> {
  if (!session.vault.mls?.window || validRetentionBoundary(retentionBoundary(session.vault))) return false;
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, lease => repairDuplicateWindowControls(session, signal, lease));
  signal?.throwIfAborted();
  const boundary = retentionBoundary(session.vault);
  const controls = [...new Set(boundary.controls)];
  const repaired = { ...boundary, controls };
  const invalid = () => new Error(uiLiteral('消息窗口边界无效'));
  if (session.vault.protocol !== 'mls-rfc9420' || session.stored.v === 1 || session.stored.unlockMethod === 'recovery'
    || controls.length === boundary.controls.length || !validRetentionBoundary(repaired)
    || boundary.controls.some((seq, index) => index > 0 && seq < boundary.controls[index - 1]!)) throw invalid();
  const scope = localDataScope(session.vault);
  const records = (await loadHistoryRecordsAfter(session, { afterSeq: boundary.fromSeq - 1, limit: MLS_WINDOW_MESSAGES, signal }))
    .filter(record => record.seq <= boundary.afterSeq);
  if (records.length !== boundary.afterSeq - boundary.fromSeq + 1
    || records.some((record, index) => record.seq !== boundary.fromSeq + index || record.roomId !== scope || record.id !== `${scope}:${record.seq}`)) throw invalid();
  const history = await decryptHistoryRecords(session, records, signal, { strict: true });
  if (history.some((message, index) => message.seq !== records[index]!.seq || !isMessagePayload(message.payload)
    || typeof message.clientMsgId !== 'string' || !session.vault.members.some(member => member.deviceId === message.senderId))) throw invalid();
  const verified = history.filter(message => !isWindowMessage(message.payload)).map(message => message.seq);
  if (canonicalStringify(verified) !== canonicalStringify(controls)) throw invalid();
  const nextVault = structuredClone(session.vault);
  nextVault.mls!.window!.controls = controls;
  const nextStored = { ...session.stored, payload: await encryptPayload(nextVault, session.key) };
  signal?.throwIfAborted();
  await installStoredVault(nextStored, session.stored, undefined, [], () => !signal?.aborted, signal);
  session.vault = nextVault;
  session.stored = nextStored;
  return true;
}

/** New backups include retained Safe rows and deletion projections, even when
 * the ordinary chat cache has already discarded the corresponding row. */
export async function loadChamberHistoryPageAfter(session:VaultSession,afterSeq:number,signal:AbortSignal):Promise<DecryptedMessage[]> {
  const rows=await Promise.all((['history','galleryHistory','restoredGallery'] as const).map(async store=>decryptHistoryRecords(session,
    await loadHistoryRecordsAfter(session,{limit:20,afterSeq,signal},store),signal,{strict:true})));
  const merged=new Map<number,DecryptedMessage>();
  for(const row of rows.flat()) {
    const existing=merged.get(row.seq);if(existing&&!sameHistoryMessage(existing,row))throw new Error(uiLiteral('历史备份存在相互冲突的本机记录'));merged.set(row.seq,row);
  }
  return [...merged.values()].sort((a,b)=>a.seq-b.seq).slice(0,20);
}

async function loadHistoryRecordsAfter(
  session: VaultSession,
  { limit, afterSeq, signal }: { limit: number; afterSeq: number; signal?: AbortSignal },
  storeName: 'history' | 'galleryHistory' | 'restoredGallery' = 'history',
): Promise<StoredHistory[]> {
  signal?.throwIfAborted();
  const boundedLimit = Math.min(Math.max(Math.floor(limit), 1), 1000);
  if (Number.isSafeInteger(afterSeq) && afterSeq >= Number.MAX_SAFE_INTEGER) return [];
  const lower = Number.isSafeInteger(afterSeq) && afterSeq >= 0
    ? afterSeq + 1
    : 1;
  const database = await openDatabase();
  const records = await new Promise<StoredHistory[]>((resolve, reject) => {
    const tx = database.transaction(storeName, 'readonly');
    const index = tx.objectStore(storeName).index('roomSeq');
    const request = index.getAll(
      IDBKeyRange.bound(
        [localDataScope(session.vault), lower],
        [localDataScope(session.vault), Number.MAX_SAFE_INTEGER],
      ),
      boundedLimit,
    );
    const abort = () => { try { tx.abort(); } catch { /* The readonly transaction has already finished. */ } };
    const release = () => {
      signal?.removeEventListener('abort', abort);
      database.close();
    };
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    tx.onabort = () => { release(); reject(signal?.reason ?? tx.error ?? new DOMException('History scan aborted', 'AbortError')); };
    tx.onerror = () => { release(); reject(tx.error); };
    tx.oncomplete = () => {
      release();
      resolve(request.result as StoredHistory[]);
    };
  });
  signal?.throwIfAborted();
  return records;
}

export class HistoryIntegrityError extends Error {}

function isProjectionEvent(message: DecryptedMessage): boolean {
  return ['reaction', 'message-delete', 'media-read', 'message-read'].includes(message.payload?.kind) && isMessagePayload(message.payload);
}

type HistoryStore = 'galleryHistory' | 'restoredGallery' | 'history';
type ProjectionRow = {
  seq: number;
  clientMsgId: string;
  record: StoredHistory;
  message?: DecryptedMessage;
  event: boolean;
};

async function readProjectionPage(session: VaultSession, store: HistoryStore, records: StoredHistory[],
  signal: AbortSignal | undefined, cache: boolean): Promise<ProjectionRow[]> {
  // Bind the encrypted event positions to every input byte and its location.
  // Limit scratch space for unusually large pages; they use strict verification.
  const useProof = cache && records.reduce((bytes, row) => bytes + row.ciphertext.length, 0) <= 4 * 1024 * 1024;
  const id = `history-proof-v1:${store}:${records[0]!.seq}`;
  const scopedId = `${localDataScope(session.vault)}:${id}`;
  let digest = '';
  let positions: string | undefined;
  if (useProof) {
    const bytes = encoder.encode(JSON.stringify(records.map(row => [row.roomId, row.seq, row.iv, row.ciphertext])));
    digest = toBase64Url(await crypto.subtle.digest('SHA-256', bytes));
    const proof = await transaction<StoredLocalRecord | undefined>('preferences', 'readonly', s => s.get(scopedId));
    if (proof?.id === scopedId) {
      try {
        const saved = await decryptLocalRecord<{ digest: string; events: string }>(session, 'preferences', proof);
        if (saved.digest === digest && saved.events?.length === records.length && /^[01]+$/.test(saved.events)) positions = saved.events;
      } catch { /* An unreadable optional proof falls back to strict verification. */ }
    }
  }
  const selected = positions ? records.filter((_, index) => positions![index] === '1') : records;
  const messages = await decryptHistoryRecords(session, selected, signal, { strict: true });
  const verified = new Map<number, DecryptedMessage>();
  messages.forEach((message, index) => {
    if (message.seq !== selected[index]!.seq) throw new HistoryIntegrityError(uiLiteral('本机加密历史记录序号存在冲突'));
    verified.set(message.seq, message);
  });
  const rows = records.map(record => {
    const message = verified.get(record.seq);
    return { seq: record.seq, clientMsgId: message?.clientMsgId ?? '', record, message, event: !!message && isProjectionEvent(message) };
  });
  if (useProof && !positions) {
    signal?.throwIfAborted();
    const proof = await encryptLocalRecord(session, 'preferences', id, { digest, events: rows.map(row => row.event ? '1' : '0').join('') });
    signal?.throwIfAborted();
    // Optional acceleration must never prevent a verified page from opening on a full disk.
    await transaction('preferences', 'readwrite', s => s.put(proof), session.stored).catch(() => undefined);
  }
  signal?.throwIfAborted();
  return rows;
}

/**
 * Rebuild timeline projection events beyond the visible history page without
 * a plaintext index. All ciphertext is strictly verified, including paged-out ordinary rows;
 * only projection events survive the bounded three-way merge.
 */
export async function loadMessageEventHistory(
  session: VaultSession,
  { signal, mutation, reuseVerifiedPages = false }: { signal?: AbortSignal; mutation?: VaultMutation; reuseVerifiedPages?: boolean } = {},
): Promise<DecryptedMessage[]> {
  if (mutation && !ownsVaultMutation(session, mutation)) throw new Error(uiLiteral('历史快照读取必须使用当前保险库事务'));
  if (session.stored && !mutation) {
    // Snapshot acquisition joins the existing lifecycle queue. Capturing a
    // version outside this lock races a normal same-session atomic commit.
    return withVaultMutation(session, held => loadMessageEventHistory(session, { signal, mutation: held, reuseVerifiedPages }));
  }
  const expectedStored = session.stored;
  const assertCurrent = async () => {
    signal?.throwIfAborted();
    if (expectedStored && !sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(expectedStored)), expectedStored)) throw staleVaultError();
    signal?.throwIfAborted();
  };
  await assertCurrent();
  const boundary = session.vault.historyUnavailableBeforeSeq ?? 0;
  const throughSeq = session.vault.lastSeq;
  const coverage = Number.isSafeInteger(throughSeq) && throughSeq >= boundary;
  let expected = boundary + 1;
  const missing = () => { throw new HistoryIntegrityError(uiTemplate`本机加密历史记录 ${expected} 缺失，已停止显示以避免撤回内容重新出现`); };
  async function* stream(storeName: HistoryStore) {
    let afterSeq = 0;
    for (;;) {
      signal?.throwIfAborted();
      const records = await loadHistoryRecordsAfter(session, { limit: 200, afterSeq, signal }, storeName);
      if (!records.length) return;
      const rows = await readProjectionPage(session, storeName, records, signal, reuseVerifiedPages && !!session.stored);
      for (const row of rows) {
        if (!Number.isSafeInteger(row.seq) || row.seq <= afterSeq) throw new HistoryIntegrityError(uiLiteral('本机加密历史记录序号存在冲突'));
        afterSeq = row.seq;
        yield row;
      }
      if (records.length < 200) return;
    }
  }
  const materialize = async (row: ProjectionRow) =>
    row.message ?? (await decryptHistoryRecords(session, [row.record], signal, { strict: true }))[0]!;
  const stores: HistoryStore[] = ['galleryHistory', 'restoredGallery', 'history'];
  const events = await mergeHistoryProjection(stores.map(stream), {
    same: async (a, b) => {
      if (a.record.iv === b.record.iv && a.record.ciphertext === b.record.ciphertext && a.record.roomId === b.record.roomId) return true;
      return sameHistoryMessage(await materialize(a), await materialize(b));
    },
    event: row => row.event,
    live: message => {
      if (!coverage || message.seq <= boundary || message.seq > throughSeq) return;
      while (expected < message.seq && expiredMessage(session.vault, expected)) expected++;
      if (message.seq !== expected) missing();
      expected++;
    },
  });
  while (coverage && expected <= throughSeq && expiredMessage(session.vault, expected)) expected++;
  if (coverage && expected <= throughSeq) missing();
  await assertCurrent();
  return events.map(row => row.message!);
}

/** Backward-compatible narrow reader used by reaction-specific diagnostics. */
export async function loadReactionHistory(
  session: VaultSession,
  options: { signal?: AbortSignal } = {},
): Promise<DecryptedMessage[]> {
  return (await loadMessageEventHistory(session, options)).filter((message) => message.payload.kind === 'reaction');
}

/** Read an exact local sequence without confusing a paged-out row with missing history. */
export async function loadHistoryMessage(session: VaultSession, seq: number, signal?: AbortSignal): Promise<DecryptedMessage | null> {
  if (!Number.isSafeInteger(seq) || seq < 1) return null;
  signal?.throwIfAborted();
  const record = await transaction<StoredHistory | undefined>('history', 'readonly', (store) =>
    store.get(`${localDataScope(session.vault)}:${seq}`),
  );
  signal?.throwIfAborted();
  if (!record || record.roomId !== localDataScope(session.vault) || record.seq !== seq) return null;
  return (await decryptHistoryRecords(session, [record], signal))[0] ?? null;
}

/** Media type stays encrypted. Scan a bounded page and retain only media payloads. */
export async function loadMediaHistoryPage(
  session: VaultSession,
  { beforeSeq, limit = 200, signal, includeExpressions = false }: { beforeSeq?: number; limit?: number; signal?: AbortSignal; includeExpressions?: boolean } = {},
): Promise<{ messages: DecryptedMessage[]; beforeSeq: number | null; hasMore: boolean }> {
  signal?.throwIfAborted();
  const boundedLimit = Math.min(Math.max(Math.floor(limit), 1), 200);
  const upper = beforeSeq === undefined ? Number.MAX_SAFE_INTEGER : beforeSeq - 1;
  if (upper < 1) return { messages: [], beforeSeq: null, hasMore: false };
  const database = await openDatabase();
  type TaggedHistory = { storeName: 'history' | 'galleryHistory' | 'restoredGallery'; record: StoredHistory };
  const scan = await new Promise<{ records: TaggedHistory[]; truncated: boolean }>((resolve, reject) => {
    const tx = database.transaction(['galleryHistory', 'restoredGallery', 'history'], 'readonly');
    const collected: TaggedHistory[] = [];
    let truncated = false;
    const abort = () => { try { tx.abort(); } catch { /* The readonly transaction has already finished. */ } };
    const release = () => {
      signal?.removeEventListener('abort', abort);
      database.close();
    };
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    for (const name of ['galleryHistory', 'restoredGallery', 'history'] as const) {
      const request = tx.objectStore(name).index('roomSeq').openCursor(
        IDBKeyRange.bound([localDataScope(session.vault), 1], [localDataScope(session.vault), upper]), 'prev');
      let count = 0;
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (count >= boundedLimit + 1) { truncated = true; return; }
        collected.push({ storeName: name, record: cursor.value as StoredHistory });
        count += 1;
        cursor.continue();
      };
    }
    tx.onabort = () => { release(); reject(signal?.reason ?? tx.error ?? new DOMException('History scan aborted', 'AbortError')); };
    tx.onerror = () => { release(); reject(tx.error); };
    tx.oncomplete = () => { release(); resolve({ records: collected, truncated }); };
  });
  signal?.throwIfAborted();
  const decrypted = await decryptHistoryRecords(session, scan.records.map(item => item.record), signal, { strict: true });
  const canonical = new Map<number, { storeName: TaggedHistory['storeName']; message: DecryptedMessage }>();
  for (const [index, message] of decrypted.entries()) {
    const storeName = scan.records[index]!.storeName;
    const existing = canonical.get(message.seq);
    if (existing && !sameHistoryMessage(existing.message, message)) throw new Error(uiLiteral('本机加密历史记录存在冲突'));
    if (!existing || storeName === 'history') canonical.set(message.seq, { storeName, message });
  }
  const records = [...canonical.values()].sort((left, right) => right.message.seq - left.message.seq);
  const page = records.slice(0, boundedLimit);
  // Older clients stored ordinary attachments only in chat. Materialize their
  // already-authenticated encrypted rows independently before exposing Safe.
  const gallerySequences = new Set(scan.records.filter(item => item.storeName !== 'history').map(item => item.record.seq));
  const legacySequences = new Set(page.filter(item => isGalleryMediaPayload(item.message.payload)
    && !gallerySequences.has(item.message.seq)).map(item => item.message.seq));
  if (legacySequences.size) await withVaultMutation(session, async () => {
    signal?.throwIfAborted();
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(['vault', 'galleryHistory'], 'readwrite');
      const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
      current.onsuccess = () => { if (!sameStoredVault(current.result, session.stored) || signal?.aborted) tx.abort(); };
      for (const { storeName, record } of scan.records) if (storeName === 'history' && legacySequences.has(record.seq)) {
        const existing = tx.objectStore('galleryHistory').get(record.id);
        existing.onsuccess = () => { if (!existing.result) tx.objectStore('galleryHistory').put(record); };
      }
      const abort = () => { try { tx.abort(); } catch { /* already completed */ } };
      signal?.addEventListener('abort', abort, { once: true });
      const release = () => { signal?.removeEventListener('abort', abort); database.close(); };
      tx.oncomplete = () => { release(); resolve(); };
      tx.onabort = () => { release(); reject(signal?.reason ?? tx.error ?? staleVaultError()); };
      tx.onerror = () => reject(tx.error);
    });
  });
  return {
    messages: page.map(item => item.message).filter((message) => isGalleryMediaPayload(message.payload) || includeExpressions && message.payload.kind === 'image'),
    beforeSeq: page.at(-1)?.message.seq ?? null,
    hasMore: scan.truncated || records.length > boundedLimit,
  };
}

async function decryptHistoryRecords(
  session: VaultSession,
  records: StoredHistory[],
  signal?: AbortSignal,
  { strict = false }: { strict?: boolean } = {},
): Promise<DecryptedMessage[]> {
  const messages: DecryptedMessage[] = [];
  const decrypt = async (record: StoredHistory) => {
    signal?.throwIfAborted();
    try {
      const additionalData = encoder.encode(`quiet-room-history-v1:${record.roomId}:${record.seq}`);
      const plaintext = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: fromBase64Url(record.iv), additionalData, tagLength: 128 },
        session.key,
        fromBase64Url(record.ciphertext),
      );
      const message: DecryptedMessage = JSON.parse(decoder.decode(plaintext));
      if (!message || typeof message !== 'object') throw new Error();
      return message;
    } catch {
      if (strict) throw new HistoryIntegrityError(uiTemplate`本机加密历史记录 ${record.seq} 已损坏，已停止显示以避免撤回内容重新出现`);
      return undefined;
    }
  };
  // Independent local AES-GCM records can be opened together. Bound the
  // live plaintext and check cancellation between submissions and batches.
  for (let start = 0; start < records.length; start += 8) {
    const batch = await Promise.all(records.slice(start, start + 8).map(decrypt));
    for (const message of batch) if (message) messages.push(message);
  }
  signal?.throwIfAborted();
  return messages;
}

async function encryptLocalRecord(
  session: VaultSession,
  storeName: LocalStore,
  id: string,
  value: unknown,
): Promise<StoredLocalRecord> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const recordId = `${localDataScope(session.vault)}:${id}`;
  const additionalData = encoder.encode(`quiet-room-${storeName}-v1:${recordId}`);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData, tagLength: 128 },
    session.key,
    encoder.encode(JSON.stringify(value)),
  );
  return {
    id: recordId,
    roomId: localDataScope(session.vault),
    iv: toBase64Url(iv),
    ciphertext: toBase64Url(ciphertext),
  };
}

async function decryptLocalRecord<T>(
  session: VaultSession,
  storeName: LocalStore,
  record: StoredLocalRecord,
): Promise<T> {
  const additionalData = encoder.encode(`quiet-room-${storeName}-v1:${record.id}`);
  const plaintext = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: fromBase64Url(record.iv),
      additionalData,
      tagLength: 128,
    },
    session.key,
    fromBase64Url(record.ciphertext),
  );
  return JSON.parse(decoder.decode(plaintext)) as T;
}

async function putLocalRecord(
  session: VaultSession,
  storeName: LocalStore,
  id: string,
  value: unknown,
  mutation?: VaultMutation,
): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, (lease) => putLocalRecord(session, storeName, id, value, lease));
  const record = await encryptLocalRecord(session, storeName, id, value);
  await transaction(storeName, 'readwrite', (store) => store.put(record), session.stored);
}

async function loadLocalRecords<T>(session: VaultSession, storeName: LocalStore, signal?: AbortSignal): Promise<T[]> {
  signal?.throwIfAborted();
  const records = await transaction<StoredLocalRecord[]>(storeName, 'readonly', (store) =>
    store.index('roomId').getAll(IDBKeyRange.only(localDataScope(session.vault))),
  );
  const values: T[] = [];
  for (const record of records) {
    signal?.throwIfAborted();
    try {
      const value=await decryptLocalRecord<T>(session, storeName, record);
      signal?.throwIfAborted();
      values.push(value);
    } catch (cause) {
      signal?.throwIfAborted();
      throw new Error(uiTemplate`本机加密队列 ${storeName} 已损坏`, {cause});
    }
  }
  return values;
}

async function deleteLocalRecord(session: VaultSession, storeName: LocalStore, id: string, mutation?: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, (lease) => deleteLocalRecord(session, storeName, id, lease));
  await transaction(storeName, 'readwrite', (store) => store.delete(`${localDataScope(session.vault)}:${id}`), session.stored);
}

export async function loadMemeFavorites(session: VaultSession): Promise<MemeFavorite[]> {
  const record = await transaction<StoredLocalRecord | undefined>('memeFavorites', 'readonly', store => store.get(`${localDataScope(session.vault)}:index`));
  return record ? normalizeMemeIndex(await decryptLocalRecord(session, 'memeFavorites', record)) : [];
}

export async function loadStickerPacks(session: VaultSession): Promise<StickerPack[]> {
  const record = await transaction<StoredLocalRecord | undefined>('memeFavorites', 'readonly', store => store.get(`${localDataScope(session.vault)}:packs`));
  if (!record) return [];
  const packs = await decryptLocalRecord<StickerPack[]>(session, 'memeFavorites', record);
  if (!Array.isArray(packs) || packs.length > MAX_STICKER_PACKS) throw new Error(uiLiteral('贴纸合集索引已损坏'));
  let total = 0;
  const ids = new Set<string>();
  for (const pack of packs) {
    if (!pack || !/^[a-z0-9-]{1,80}$/.test(pack.id) || ids.has(pack.id) || typeof pack.title !== 'string' || pack.title.length > 120
      || (pack.autoHide !== undefined && typeof pack.autoHide !== 'boolean')
      || !Number.isSafeInteger(pack.installedAt) || !Array.isArray(pack.items) || !pack.items.length || pack.items.length > MAX_PACK_ITEMS) throw new Error(uiLiteral('贴纸合集索引已损坏'));
    ids.add(pack.id);
    // Apply the same authenticated media metadata checks, in bounded pages.
    for (let offset = 0; offset < pack.items.length; offset += MAX_MEME_FAVORITES) normalizeMemeIndex(pack.items.slice(offset, offset + MAX_MEME_FAVORITES));
    const bytes = pack.items.reduce((sum, item) => sum + item.size, 0);
    if (bytes > MAX_PACK_BYTES) throw new Error(uiLiteral('贴纸合集超出限制'));
    total += bytes;
  }
  if (total > MAX_PACK_LIBRARY_BYTES) throw new Error(uiLiteral('贴纸密室超出限制'));
  return packs;
}

/** Whole packs become visible only after all verified originals commit together. */
export async function installStickerPack(session: VaultSession, id: string, title: string, files: File[], signal: AbortSignal, autoHide = false): Promise<void> {
  if (!/^[a-z0-9-]{1,80}$/.test(id) || title.length > 120 || !files.length || files.length > MAX_PACK_ITEMS
    || files.some(file => !file.size || file.size > MAX_MEME_BYTES || !MEME_TYPES.includes(file.type))
    || files.reduce((sum, file) => sum + file.size, 0) > MAX_PACK_BYTES) throw new Error(uiLiteral('贴纸合集格式或大小不受支持'));
  await withVaultMutation(session, async () => {
    signal.throwIfAborted();
    const packs = await loadStickerPacks(session);
    if (packs.some(pack => pack.id === id)) return;
    if (packs.length >= MAX_STICKER_PACKS || packs.flatMap(pack => pack.items).reduce((sum, item) => sum + item.size, 0)
      + files.reduce((sum, file) => sum + file.size, 0) > MAX_PACK_LIBRARY_BYTES) throw new Error(uiLiteral('贴纸密室已满，请先移除部分合集'));
    const items: MemeFavorite[] = []; const originals: StoredLocalRecord[] = []; const digests = new Set<string>();
    for (const file of files) {
      signal.throwIfAborted();
      const bytes = await file.arrayBuffer();
      const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      if (digests.has(digest)) continue;
      digests.add(digest);
      const item: MemeFavorite = { id: crypto.randomUUID(), digest, name: file.name.slice(0, 120), type: file.type, size: file.size, savedAt: Date.now() };
      items.push(item); originals.push(await encryptLocalRecord(session, 'memeFavorites', item.id, toBase64Url(bytes)));
    }
    const index = await encryptLocalRecord(session, 'memeFavorites', 'packs', [...packs, { id, title, items, installedAt: Date.now(), autoHide: Boolean(autoHide) }]);
    await commitStickerRecords(session, [...originals, index], [], signal);
  });
}

/** Persist the user-selected shortcut order without rewriting pack originals. */
export async function reorderStickerPacks(session: VaultSession, ids: string[], signal: AbortSignal): Promise<void> {
  if (!Array.isArray(ids) || ids.length > MAX_STICKER_PACKS || new Set(ids).size !== ids.length
    || ids.some(id => typeof id !== 'string' || !/^[a-z0-9-]{1,80}$/.test(id))) throw new Error(uiLiteral('贴纸合集顺序不正确'));
  await withVaultMutation(session, async () => {
    signal.throwIfAborted();
    const packs = await loadStickerPacks(session);
    const byId = new Map(packs.map(pack => [pack.id, pack]));
    if (ids.length !== packs.length || ids.some(id => !byId.has(id))) throw new Error(uiLiteral('贴纸合集顺序不正确'));
    const index = await encryptLocalRecord(session, 'memeFavorites', 'packs', ids.map(id => byId.get(id)!));
    await commitStickerRecords(session, [index], [], signal);
  });
}

export async function removeStickerPack(session: VaultSession, id: string, signal: AbortSignal): Promise<void> {
  await withVaultMutation(session, async () => {
    signal.throwIfAborted();
    const packs = await loadStickerPacks(session);
    const removed = packs.find(pack => pack.id === id);
    const index = await encryptLocalRecord(session, 'memeFavorites', 'packs', packs.filter(pack => pack.id !== id));
    await commitStickerRecords(session, [index], removed?.items.map(item => item.id) ?? [], signal);
  });
}

async function commitStickerRecords(session: VaultSession, records: StoredLocalRecord[], deleted: string[], signal: AbortSignal) {
  signal.throwIfAborted();
  const database = await openDatabase();
  if (signal.aborted) { database.close(); signal.throwIfAborted(); }
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['vault', 'memeFavorites'], 'readwrite');
    const abort = () => { try { tx.abort(); } catch { /* Transaction already finished. */ } };
    signal.addEventListener('abort', abort, { once: true });
    const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
    current.onsuccess = () => { if (!sameStoredVault(current.result, session.stored)) tx.abort(); };
    const store = tx.objectStore('memeFavorites');
    for (const record of records) store.put(record);
    for (const id of deleted) store.delete(`${localDataScope(session.vault)}:${id}`);
    const cleanup = () => { signal.removeEventListener('abort', abort); database.close(); };
    tx.oncomplete = () => { cleanup(); resolve(); };
    tx.onabort = () => { cleanup(); reject(tx.error ?? staleVaultError()); };
  });
}

export async function loadMemeFavoriteFile(session: VaultSession, item: MemeFavorite, signal: AbortSignal): Promise<File> {
  signal.throwIfAborted();
  const record = await transaction<StoredLocalRecord | undefined>('memeFavorites', 'readonly', store => store.get(`${localDataScope(session.vault)}:${item.id}`));
  if (!record) throw new Error(uiLiteral('收藏图片已不存在'));
  const data = await decryptLocalRecord<unknown>(session, 'memeFavorites', record);
  signal.throwIfAborted();
  if (typeof data !== 'string' || data.length > Math.ceil(MAX_MEME_BYTES * 4 / 3)) throw new Error(uiLiteral('收藏图片已损坏'));
  const bytes = fromBase64Url(data);
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
  signal.throwIfAborted();
  if (bytes.byteLength !== item.size || digest !== item.digest) throw new Error(uiLiteral('收藏图片完整性校验失败'));
  return new File([bytes], item.name, { type: item.type, lastModified: 0 });
}

/** Index and independent encrypted original commit atomically under the vault lease. */
export async function saveMemeFavorite(session: VaultSession, file: File, signal: AbortSignal): Promise<boolean> {
  if (!file.size || file.size > MAX_MEME_BYTES || !MEME_TYPES.includes(file.type)) throw new Error(uiLiteral('梗图格式或大小不受支持'));
  const bytes = await file.arrayBuffer();
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return withVaultMutation(session, async () => {
    signal.throwIfAborted();
    const items = await loadMemeFavorites(session);
    if (items.some(item => item.digest === digest)) return false;
    if (items.length >= MAX_MEME_FAVORITES || items.reduce((size, item) => size + item.size, file.size) > MAX_MEME_LIBRARY_BYTES) {
      throw new Error(uiLiteral('收藏密室已满，请先取消部分收藏'));
    }
    const item: MemeFavorite = { id: crypto.randomUUID(), digest, name: file.name.slice(0, 120), type: file.type, size: file.size, savedAt: Date.now() };
    const original = await encryptLocalRecord(session, 'memeFavorites', item.id, toBase64Url(bytes));
    const index = await encryptLocalRecord(session, 'memeFavorites', 'index', [item, ...items]);
    signal.throwIfAborted();
    const database = await openDatabase();
    if (signal.aborted) { database.close(); signal.throwIfAborted(); }
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(['vault', 'memeFavorites'], 'readwrite');
      const abort = () => { try { tx.abort(); } catch { /* Already committed. */ } };
      signal.addEventListener('abort', abort, { once: true });
      const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
      current.onsuccess = () => { if (!sameStoredVault(current.result, session.stored)) tx.abort(); };
      tx.objectStore('memeFavorites').put(original); tx.objectStore('memeFavorites').put(index);
      const cleanup = () => { signal.removeEventListener('abort', abort); database.close(); };
      tx.oncomplete = () => { cleanup(); resolve(); };
      tx.onabort = () => { cleanup(); reject(tx.error ?? staleVaultError()); };
    });
    return true;
  });
}

export async function removeMemeFavorite(session: VaultSession, id: string, signal: AbortSignal): Promise<void> {
  await withVaultMutation(session, async () => {
    signal.throwIfAborted();
    const items = (await loadMemeFavorites(session)).filter(item => item.id !== id);
    const index = await encryptLocalRecord(session, 'memeFavorites', 'index', items);
    signal.throwIfAborted();
    const database = await openDatabase();
    if (signal.aborted) { database.close(); signal.throwIfAborted(); }
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(['vault', 'memeFavorites'], 'readwrite');
      const abort = () => { try { tx.abort(); } catch { /* Already committed. */ } };
      signal.addEventListener('abort', abort, { once: true });
      const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
      current.onsuccess = () => { if (!sameStoredVault(current.result, session.stored)) tx.abort(); };
      tx.objectStore('memeFavorites').delete(`${localDataScope(session.vault)}:${id}`);
      tx.objectStore('memeFavorites').put(index);
      const cleanup = () => { signal.removeEventListener('abort', abort); database.close(); };
      tx.oncomplete = () => { cleanup(); resolve(); };
      tx.onabort = () => { cleanup(); reject(tx.error ?? staleVaultError()); };
    });
  });
}

function normalizeUiPreferences(value: unknown, { strict = false }: { strict?: boolean } = {}): UiPreferences {
  if (strict && (!value || typeof value !== 'object' || Array.isArray(value))) {
    throw new Error(uiLiteral('本机加密偏好记录格式不正确'));
  }
  const source = value && typeof value === 'object' ? value as Partial<UiPreferences> : {};
  const candidate = source.chatAnchor;
  const chatAnchor = candidate &&
    typeof candidate.clientMsgId === 'string' && candidate.clientMsgId.length > 0 && candidate.clientMsgId.length <= 128 &&
    Number.isSafeInteger(candidate.seq) && candidate.seq >= 0 &&
    Number.isFinite(candidate.offset) && Math.abs(candidate.offset) <= 100_000 &&
    typeof candidate.pinnedToBottom === 'boolean'
    ? {
        clientMsgId: candidate.clientMsgId,
        seq: candidate.seq,
        offset: candidate.offset,
        pinnedToBottom: candidate.pinnedToBottom,
      }
    : undefined;
  const rawHidden = source.hiddenChatMessageIds;
  const validHidden = rawHidden === undefined || (Array.isArray(rawHidden) && rawHidden.length <= 20_000 && rawHidden.every((id) =>
    typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
  );
  if (strict && !validHidden) throw new Error(uiLiteral('本机删除偏好记录格式不正确'));
  const hiddenChatMessageIds = Array.isArray(rawHidden) && validHidden
    ? [...new Set(rawHidden.map((id) => id.toLowerCase()))] : [];
  const rawGifs = source.gifChatMessageIds;
  const gifChatMessageIds = Array.isArray(rawGifs)
    ? [...new Set(rawGifs.filter((id): id is string => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)).map(id => id.toLowerCase()))].slice(-400)
    : [];
  let galleryCuration: GalleryCurationRecord[] = [];
  let attachmentFavorites: AttachmentFavorite[] = [];
  try {
    attachmentFavorites = normalizeAttachmentFavorites(source.attachmentFavorites ?? []);
  } catch (cause) {
    if (strict) throw new Error(uiLiteral('收藏偏好记录格式不正确'), { cause });
  }
  try {
    galleryCuration = normalizeGalleryCurationRecords(source.galleryCuration ?? []);
  } catch (cause) {
    if (strict) throw new Error(uiLiteral('保险箱整理偏好记录格式不正确'), { cause });
    // A damaged optional projection must not make the encrypted draft or
    // scroll anchor unavailable. Drop only the untrusted curation records.
  }
  return {
    composerDraft: typeof source.composerDraft === 'string' ? source.composerDraft.slice(0, 4000) : '',
    ...(chatAnchor ? { chatAnchor } : {}),
    ...(Number.isSafeInteger(source.chatVisibleThrough) && source.chatVisibleThrough! >= 0 ? { chatVisibleThrough: source.chatVisibleThrough } : {}),
    ...(source.privateArchiveAnchor&&typeof source.privateArchiveAnchor.id==='string'&&source.privateArchiveAnchor.id.length<=260&&Number.isFinite(source.privateArchiveAnchor.offset)&&Math.abs(source.privateArchiveAnchor.offset)<=100_000?{privateArchiveAnchor:{id:source.privateArchiveAnchor.id,offset:source.privateArchiveAnchor.offset}}:{}),
    recoveryReminderDismissed: source.recoveryReminderDismissed === true,
    entranceCardDismissed: source.entranceCardDismissed === true,
    hiddenAlbumHintDismissed: source.hiddenAlbumHintDismissed === true,
    historyImportDismissed: source.historyImportDismissed === true,
    recoveryShieldHintSeen: source.recoveryShieldHintSeen === true,
    ...(hiddenChatMessageIds.length ? { hiddenChatMessageIds } : {}),
    ...(gifChatMessageIds.length ? { gifChatMessageIds } : {}),
    ...(galleryCuration.length ? { galleryCuration } : {}),
    ...(attachmentFavorites.length ? { attachmentFavorites } : {}),
  };
}

function uiPreferenceId(session: VaultSession): string {
  return `ui:${session.vault.localPreferenceDeviceId??session.vault.identity.publicBundle.deviceId}`;
}

function draftCommitId(session: VaultSession): string { return `composer-commit:${session.vault.localPreferenceDeviceId??session.vault.identity.publicBundle.deviceId}`; }

function composerDraftScope(session: VaultSession) {
  return { origin: location.origin, spaceId: vaultSpaceId(session.stored), roomId: session.vault.roomId,
    deviceId: session.vault.localPreferenceDeviceId??session.vault.identity.publicBundle.deviceId };
}

export async function prepareComposerDraft(session: VaultSession, fallback: string, isActive: () => boolean = () => true) {
  // Claiming the writer and reading its committed revision share the existing
  // cross-tab lifecycle lock with send, clearing and vault replacement.
  return withVaultLifecycle(async () => {
    if (!sameStoredVault(await readStoredVaultUnlocked(vaultSpaceId(session.stored)), session.stored)) throw staleVaultError();
    const record = await transaction<StoredLocalRecord | undefined>('preferences', 'readonly', store =>
      store.get(`${localDataScope(session.vault)}:${draftCommitId(session)}`));
    const committed = record ? await decryptLocalRecord<DraftSubmission>(session, 'preferences', record) : undefined;
    if (record && (!committed || typeof committed.revision !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(committed.revision))) throw new Error(uiLiteral('本机草稿提交记录已损坏'));
    return openDraftCheckpoint(session.key, composerDraftScope(session), fallback, committed, localStorage, false, isActive);
  });
}

export async function loadUiPreferences(session: VaultSession): Promise<UiPreferences> {
  const id = uiPreferenceId(session);
  const record = await transaction<StoredLocalRecord | undefined>('preferences', 'readonly', (store) =>
    store.get(`${localDataScope(session.vault)}:${id}`),
  );
  if (!record) return {};
  try {
    return normalizeUiPreferences(await decryptLocalRecord<unknown>(session, 'preferences', record), { strict: true });
  } catch (cause) {
    throw new Error(uiLiteral('本机加密偏好记录已损坏，已停止显示以避免本机删除或置顶内容重新出现'), { cause });
  }
}

/** Merge authenticated Safe tombstones before any restored media becomes visible. */
export async function restoreGalleryHidden(session: VaultSession, records: GalleryCurationRecord[], signal: AbortSignal): Promise<boolean> {
  if (session.vault.role !== 'creator' || !records.length) return false;
  const incoming = normalizeGalleryCurationRecords(records);
  if (incoming.some(record => !record.hidden || record.pinnedAt !== null)) throw new Error(uiLiteral('保险箱删除记录不正确'));
  return withVaultMutation(session, async mutation => {
    signal.throwIfAborted();
    const preferences = await loadUiPreferences(session);
    const merged = new Map((preferences.galleryCuration ?? []).map(record => [galleryCurationKey(record), record]));
    for (const record of incoming) merged.set(galleryCurationKey(record), record);
    if(merged.size>20_000)throw new Error(uiLiteral('保险箱删除记录超过上限，已保留本机已有记录'));
    const galleryCuration = normalizeGalleryCurationRecords([...merged.values()]);
    if (JSON.stringify(galleryCuration) === JSON.stringify(preferences.galleryCuration ?? [])) return false;
    signal.throwIfAborted();
    await putLocalRecord(session, 'preferences', uiPreferenceId(session), { ...preferences, galleryCuration }, mutation);
    return true;
  });
}

export function saveUiPreferences(session: VaultSession, preferences: UiPreferences): Promise<void> {
  return withVaultMutation(session, async mutation => {
    const next = normalizeUiPreferences(preferences);
    // A delayed draft/anchor save must not erase restored deletion projections.
    const previous = await loadUiPreferences(session);
    // Local history imports must not be undone by an older queued draft/anchor save.
    const hiddenChatMessageIds = [...new Set([...(next.hiddenChatMessageIds ?? []), ...(previous.hiddenChatMessageIds ?? [])])];
    if (hiddenChatMessageIds.length > 20_000) throw new Error(uiLiteral('本机删除记录超过上限'));
    if (hiddenChatMessageIds.length) next.hiddenChatMessageIds = hiddenChatMessageIds;
    const merged = new Map((next.galleryCuration ?? []).map(record => [galleryCurationKey(record), record]));
    for (const record of previous.galleryCuration ?? []) if (record.hidden) merged.set(galleryCurationKey(record), record);
    if (merged.size) next.galleryCuration = normalizeGalleryCurationRecords([...merged.values()]);
    await putLocalRecord(session, 'preferences', uiPreferenceId(session), next, mutation);
  });
}

export const LOCAL_X_PREVIEW_LIMIT = 32;

const localXPreviewId = (session: VaultSession) => `x-post-previews:${uiPreferenceId(session)}`;
const localXPreviewMessageId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loadLocalXPreviews(session: VaultSession): Promise<Map<string, LinkPreview>> {
  const id = localXPreviewId(session);
  const record = await transaction<StoredLocalRecord | undefined>('preferences', 'readonly', store =>
    store.get(`${localDataScope(session.vault)}:${id}`));
  const entries = record ? await decryptLocalRecord<unknown>(session, 'preferences', record) : [];
  const previews = new Map<string, LinkPreview>();
  if (!Array.isArray(entries) || entries.length > LOCAL_X_PREVIEW_LIMIT) return previews;
  for (const entry of entries) {
    if (Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && localXPreviewMessageId.test(entry[0])
      && isLinkPreview(entry[1]) && entry[1].xPost) previews.set(entry[0], entry[1]);
  }
  return previews;
}

export function saveLocalXPreview(session: VaultSession, id: string, preview: LinkPreview, signal: AbortSignal): Promise<void> {
  return withVaultMutation(session, async mutation => {
    signal.throwIfAborted();
    const previews = await loadLocalXPreviews(session);
    previews.set(id, preview);
    signal.throwIfAborted();
    await putLocalRecord(session, 'preferences', localXPreviewId(session), [...previews].slice(-LOCAL_X_PREVIEW_LIMIT), mutation);
  });
}

export async function saveOutboxItem(session: VaultSession, item: OutboxItem, mutation?: VaultMutation, draft?: DraftSubmission): Promise<void> {
  if (!draft) return putLocalRecord(session, 'outbox', item.clientMsgId, item, mutation);
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, lease => saveOutboxItem(session, item, lease, draft));
  const outbox = await encryptLocalRecord(session, 'outbox', item.clientMsgId, item);
  const committed = await encryptLocalRecord(session, 'preferences', draftCommitId(session), draft);
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['vault', 'outbox', 'preferences'], 'readwrite');
    const current = tx.objectStore('vault').get(vaultSpaceId(session.stored));
    current.onsuccess = () => { if (!sameStoredVault(current.result, session.stored)) tx.abort(); };
    tx.objectStore('outbox').put(outbox); tx.objectStore('preferences').put(committed);
    tx.oncomplete = () => { database.close(); resolve(); };
    tx.onabort = () => { database.close(); reject(tx.error ?? staleVaultError()); };
    tx.onerror = () => reject(tx.error);
  });
}

/** Upgrade an older payload-only retry under the same cross-tab vault lease. */
export async function prepareLegacyOutboxItem(session: VaultSession, clientMsgId: string, mutation?: VaultMutation): Promise<OutboxItem | undefined> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, lease => prepareLegacyOutboxItem(session, clientMsgId, lease));
  const item = (await loadOutbox(session)).find(candidate => candidate.clientMsgId === clientMsgId);
  if (!item || item.envelope) return item;
  if (session.vault.protocol === 'mls-rfc9420') throw new Error(uiLiteral('MLS 待发密文缺失，已停止发送'));
  const prepared = { ...item, envelope: await encryptMessage(session.vault, item.payload, clientMsgId) };
  await saveOutboxItem(session, prepared, mutation);
  return prepared;
}

async function commitMlsVaultAndRecords(
  session: VaultSession,
  nextGroupState: string,
  records: { outbox?: OutboxItem; history?: DecryptedMessage; pendingReceipt?: DeliveryReceipt; draft?: DraftSubmission },
  mutation?: VaultMutation,
): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) throw new Error(uiLiteral('MLS 状态变更必须在完整保险库事务中执行'));
  if ((session.stored.v !== 2 && session.stored.v !== 3) || (session.stored.unlockMethod !== 'platform' && session.stored.unlockMethod !== 'password') || !session.vault.mls) {
    throw new Error(uiLiteral('MLS 状态只能写入通行密钥保险库'));
  }
  const existingHistory = records.history ? await assertCompatibleHistoryRecord(session, records.history, 'history') : undefined;
  const nextVault = structuredClone(session.vault);
  if (!nextVault.mls) throw new Error(uiLiteral('MLS 本机状态不存在'));
  // An exact replay must not rewind the durable ratchet or accepted cursor.
  if (!existingHistory || !records.history || records.history.seq > session.vault.lastSeq) nextVault.mls.groupState = nextGroupState;
  if (records.history) nextVault.lastSeq = Math.max(nextVault.lastSeq, records.history.seq);
  if (records.outbox?.intent) nextVault.outboxSequence = Math.max(nextVault.outboxSequence ?? 0, records.outbox.intent.sequence);
  if (records.outbox?.envelope?.v === 2 && records.outbox.envelope.retention) {
    nextVault.mls.sendSequence = Math.max(nextVault.mls.sendSequence ?? 0, records.outbox.envelope.retention.sendSequence);
    if (nextVault.mls.window) nextVault.mls.window.generated += 1;
  }
  if (records.history && nextVault.mls.window && records.history.seq >= nextVault.mls.window.fromSeq && !isWindowMessage(records.history.payload)) {
    if (!nextVault.mls.window.controls.includes(records.history.seq)) nextVault.mls.window.controls.push(records.history.seq);
    else if (!existingHistory) throw new Error(uiLiteral('历史记录与本机数据冲突'));
  }
  const nextStored: StoredPlatformVault | StoredPasswordVault = {
    ...session.stored,
    payload: await encryptPayload(nextVault, session.key),
  };
  if (records.history) {
    if (isGalleryMediaPayload(records.history.payload)) await assertCompatibleHistoryRecord(session, records.history, 'galleryHistory');
  }
  const outboxRecord = records.outbox
    ? await encryptLocalRecord(session, 'outbox', records.outbox.clientMsgId, records.outbox)
    : null;
  const historyRecord = records.history ? await encryptHistoryRecord(session, records.history) : null;
  const receiptRecord = records.pendingReceipt
    ? await encryptLocalRecord(session, 'receiptOutbox', records.pendingReceipt.clientMsgId, records.pendingReceipt)
    : null;
  const draftRecord = records.draft ? await encryptLocalRecord(session, 'preferences', draftCommitId(session), records.draft) : null;
  const cancelledId = records.history?.senderId === session.vault.identity.publicBundle.deviceId
    ? cancelledSendId(session, records.history.clientMsgId) : null;
  const retiredOutboxId = cancelledId && records.history ? `${localDataScope(session.vault)}:${records.history.clientMsgId}` : null;
  const sharedVideo = retiredOutboxId && records.history?.payload.kind === 'file'
    ? await prepareLinkVideoShared(session, records.history.clientMsgId) : undefined;
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const stores = [
      'vault',
      ...(outboxRecord || retiredOutboxId ? ['outbox'] : []),
      ...(historyRecord ? ['history'] : []),
      ...(historyRecord && records.history && isGalleryMediaPayload(records.history.payload) ? ['galleryHistory'] : []),
      ...(receiptRecord ? ['receiptOutbox'] : []),
      ...(draftRecord || cancelledId ? ['preferences'] : []),
      ...(sharedVideo ? ['linkVideos'] : []),
    ];
    const tx = database.transaction(stores, 'readwrite');
    putCurrentVault(tx, nextStored, session.stored);
    if (outboxRecord) tx.objectStore('outbox').put(outboxRecord);
    if (retiredOutboxId) tx.objectStore('outbox').delete(retiredOutboxId);
    if (sharedVideo) tx.objectStore('linkVideos').put(sharedVideo);
    if (historyRecord) tx.objectStore('history').put(historyRecord);
    if (historyRecord && records.history && isGalleryMediaPayload(records.history.payload)) tx.objectStore('galleryHistory').put(historyRecord);
    if (receiptRecord) tx.objectStore('receiptOutbox').put(receiptRecord);
    if (draftRecord) tx.objectStore('preferences').put(draftRecord);
    // Retire reconciliation material only with the durable history and ratchet.
    if (cancelledId) tx.objectStore('preferences').delete(`${localDataScope(session.vault)}:${cancelledId}`);
    tx.oncomplete = () => {
      database.close();
      session.vault = nextVault;
      session.stored = nextStored;
      resolve();
    };
    tx.onabort = () => {
      database.close();
      reject(tx.error ?? new Error(uiLiteral('MLS 原子写入失败')));
    };
    tx.onerror = () => reject(tx.error ?? new Error(uiLiteral('MLS 原子写入失败')));
  });
}

export function commitMlsSend(
  session: VaultSession,
  item: OutboxItem,
  nextGroupState: string,
  mutation?: VaultMutation,
  draft?: DraftSubmission,
): Promise<void> {
  return commitMlsVaultAndRecords(session, nextGroupState, { outbox: item, draft }, mutation);
}

export function commitMlsReceive(
  session: VaultSession,
  message: DecryptedMessage,
  nextGroupState: string,
  pendingReceipt?: DeliveryReceipt,
  mutation?: VaultMutation,
): Promise<void> {
  return commitMlsVaultAndRecords(session, nextGroupState, { history: message, pendingReceipt }, mutation);
}

/** Replace the old room cache and install the new identity's authenticated join boundary atomically. */
export async function finishVaultRecovery(session: VaultSession, nextVault: Vault, mutation: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation) || (session.stored.unlockMethod !== 'platform' && !(session.stored.v === 3 && session.stored.unlockMethod === 'password')) || !session.vault.pendingRecovery) {
    throw new Error(uiLiteral('恢复完成操作没有有效的保险库事务'));
  }
  if (nextVault.archiveState) nextVault = { ...nextVault, archiveState: await materializeRoomArchiveState(session,nextVault.archiveState) };
  const nextStored: StoredPlatformVault | StoredPasswordVault = { ...session.stored, payload: await encryptPayload(nextVault, session.key) };
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction(['vault', ...ROOM_SCOPED_STORES], 'readwrite');
    putCurrentVault(tx, nextStored, session.stored);
    deleteRoomScopedRecords(tx, localDataScope(nextVault));
    tx.oncomplete = () => { database.close(); session.vault = nextVault; session.stored = nextStored; resolve(); };
    tx.onabort = () => { database.close(); reject(tx.error ?? new Error(uiLiteral('恢复本机事务失败'))); };
    tx.onerror = () => reject(tx.error ?? new Error(uiLiteral('恢复本机事务失败')));
  });
  clearDraftCheckpoints(vaultSpaceId(session.stored));
}

export async function loadOutbox(session: VaultSession): Promise<OutboxItem[]> {
  return (await loadLocalRecords<OutboxItem>(session, 'outbox')).sort(compareOutboxItems);
}

export function deleteOutboxItem(session: VaultSession, clientMsgId: string, mutation?: VaultMutation): Promise<void> {
  return deleteLocalRecord(session, 'outbox', clientMsgId, mutation);
}

export async function hasOutboxItem(session:VaultSession,clientMsgId:string,mutation?:VaultMutation):Promise<boolean>{
  if(!ownsVaultMutation(session,mutation))return withVaultMutation(session,lease=>hasOutboxItem(session,clientMsgId,lease));
  return Boolean(await transaction('outbox','readonly',store=>store.get(`${localDataScope(session.vault)}:${clientMsgId}`),session.stored));
}

function cancelledSendId(session: VaultSession, clientMsgId: string): string {
  return `cancelled-send:${session.vault.identity.publicBundle.deviceId}:${clientMsgId}`;
}

function validCancelledSend(session: VaultSession, item: OutboxItem | undefined, clientMsgId: string): boolean {
  return Boolean(item && item.clientMsgId === clientMsgId && isMessagePayload(item.payload)
    && item.envelope?.v === 2 && item.envelope.protocol === 'mls-rfc9420'
    && item.envelope.roomId === session.vault.roomId && item.envelope.clientMsgId === clientMsgId
    && item.envelope.senderId === session.vault.identity.publicBundle.deviceId);
}

/** Receive-only material. Its separate preference key is invisible to old and new outbox drains. */
export async function loadCancelledSend(session: VaultSession, clientMsgId: string): Promise<OutboxItem | undefined> {
  const record = await transaction<StoredLocalRecord | undefined>('preferences', 'readonly', store =>
    store.get(`${localDataScope(session.vault)}:${cancelledSendId(session, clientMsgId)}`));
  if (!record) return;
  const value = await decryptLocalRecord<{ v: number; item: OutboxItem }>(session, 'preferences', record);
  if (value?.v !== 1 || !validCancelledSend(session, value.item, clientMsgId)) throw new Error(uiLiteral('已取消消息的本机核验记录不正确'));
  return value.item;
}

/** Cancel durable sending, preserving receive-only evidence for an already accepted echo.
 * Never rewind the MLS ratchet: a generated but unsubmitted generation is skipped. */
export async function cancelOutboxItem(session:VaultSession,clientMsgId:string,mutation?:VaultMutation):Promise<void>{
  if(!ownsVaultMutation(session,mutation))return withVaultMutation(session,lease=>cancelOutboxItem(session,clientMsgId,lease));
  return cancelOutboxItemLocked(session, clientMsgId);
}

async function cancelOutboxItemLocked(session: VaultSession, clientMsgId: string, videoWrites: StoredLocalRecord[] = [], deleteVideoIds: string[] = []): Promise<void> {
  const queued = await transaction<StoredLocalRecord | undefined>('outbox', 'readonly', store =>
    store.get(`${localDataScope(session.vault)}:${clientMsgId}`));
  const item = queued ? await decryptLocalRecord<OutboxItem>(session, 'outbox', queued) : undefined;
  if (item?.envelope?.v === 2 && !validCancelledSend(session, item, clientMsgId)) throw new Error(uiLiteral('待发消息的本机核验记录不正确'));
  const cancelled = item?.envelope?.v === 2 ? await encryptLocalRecord(session, 'preferences',
    cancelledSendId(session, clientMsgId), { v: 1, item }) : null;
  const preferences=await loadUiPreferences(session);
  const hidden=new Set(preferences.hiddenChatMessageIds??[]);hidden.add(clientMsgId.toLowerCase());
  if(hidden.size>20_000)throw new Error(uiLiteral('本机删除记录超过上限'));
  preferences.hiddenChatMessageIds=[...hidden];
  const record=await encryptLocalRecord(session,'preferences',uiPreferenceId(session),preferences);
  const nextStored={...session.stored,payload:await encryptPayload(session.vault,session.key)};
  const database=await openDatabase();
  await new Promise<void>((resolve,reject)=>{
    const tx=database.transaction(['vault','outbox','preferences',...(videoWrites.length || deleteVideoIds.length ? ['linkVideos'] : [])],'readwrite');
    for (const row of videoWrites) tx.objectStore('linkVideos').put(row);
    for (const id of deleteVideoIds) tx.objectStore('linkVideos').delete(localDataScope(session.vault) + ':' + id);
    // Validate the exact vault under the same lifecycle/CAS owner as a send.
    putCurrentVault(tx,nextStored,session.stored);
    tx.objectStore('outbox').delete(`${localDataScope(session.vault)}:${clientMsgId}`);
    tx.objectStore('preferences').put(record);
    if (cancelled) tx.objectStore('preferences').put(cancelled);
    tx.oncomplete=()=>{database.close();session.stored=nextStored;resolve();};
    tx.onabort=()=>{database.close();reject(tx.error??new Error(uiLiteral('取消发送未能保存')));};
    tx.onerror=()=>reject(tx.error??new Error(uiLiteral('取消发送未能保存')));
  });
}

export function savePendingReceipt(session: VaultSession, receipt: DeliveryReceipt, mutation?: VaultMutation): Promise<void> {
  return putLocalRecord(session, 'receiptOutbox', receipt.clientMsgId, receipt, mutation);
}

export function loadPendingReceipts(session: VaultSession): Promise<DeliveryReceipt[]> {
  return loadLocalRecords<DeliveryReceipt>(session, 'receiptOutbox');
}

export function deletePendingReceipt(session: VaultSession, clientMsgId: string): Promise<void> {
  return deleteLocalRecord(session, 'receiptOutbox', clientMsgId);
}

export function saveUploadPlan(session: VaultSession, plan: ImageUploadPlan): Promise<void> {
  return withVaultMutation(session, async mutation => {
    const sendId = (plan.v === 2 && plan.transferIntent?.clientMsgId) || plan.clientMsgId;
    if (sendId && (await loadUiPreferences(session)).hiddenChatMessageIds?.includes(sendId)) {
      throw new DOMException('Send cancelled', 'AbortError');
    }
    await putLocalRecord(session, 'uploads', plan.blobId, plan, mutation);
  });
}

export function loadUploadPlans(session: VaultSession): Promise<ImageUploadPlan[]> {
  return loadLocalRecords<ImageUploadPlan>(session, 'uploads');
}

export function deleteUploadPlan(session: VaultSession, blobId: string): Promise<void> {
  return deleteLocalRecord(session, 'uploads', blobId);
}

/** Encrypted collection data shares the same cross-tab lease as room writes. */
export async function readLocalSpaceDirectory(id: string): Promise<unknown> {
  return transaction('spaces', 'readonly', store => store.get(id));
}
/** A separate encrypted browser shell, never interpreted as a room vault. */
export async function readBrowserAccessRecord(): Promise<unknown> {
  return transaction('spaces', 'readonly', store => store.get('browser-access-profile'));
}
export async function writeBrowserAccessRecord(value: unknown, signal: AbortSignal, expected: unknown): Promise<void> {
  await withVaultLifecycle(async () => {
    signal.throwIfAborted();
    const db = await openDatabase();
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction('spaces','readwrite'), store = tx.objectStore('spaces');
      const abort = () => { try { tx.abort(); } catch { /* Already committed. */ } };
      signal.addEventListener('abort',abort,{once:true});
      const request = store.get('browser-access-profile');
      request.onsuccess = () => {
        if(signal.aborted || JSON.stringify(request.result ?? null) !== JSON.stringify(expected ?? null)) { abort(); return; }
        store.put(value,'browser-access-profile');
      };
      const cleanup = () => { signal.removeEventListener('abort',abort);db.close(); };
      tx.oncomplete = () => { cleanup();resolve(); };
      tx.onabort = () => { cleanup();reject(new Error(uiLiteral('接入状态已在其他标签页更新或锁定，请重新验证'))); };
    });
  });
}
export async function writeLocalSpaceDirectory(session: VaultSession, id: string, value: unknown, mutation: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) throw staleVaultError();
  await transaction('spaces', 'readwrite', store => store.put(value, id), session.stored);
}


/** Public label only. Shared by local spaces, never sent to room/catalog APIs. */
export async function readPasskeyName(record: PlatformCredentialRecord): Promise<string | undefined> {
  const saved = await transaction('security', 'readonly', store => store.get(`passkey-name:${record.credentialId}`));
  return typeof saved === 'string' ? saved : record.userName;
}
export async function writePasskeyName(session: VaultSession, record: PlatformCredentialRecord, name: string, signal: AbortSignal): Promise<void> {
  await withVaultLifecycle(async () => {
    signal.throwIfAborted();
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['security', 'vault'], 'readwrite');
      const abort = () => { try { tx.abort(); } catch { /* Already committed. */ } };
      signal.addEventListener('abort', abort, { once: true });
      const request = tx.objectStore('vault').get(vaultSpaceId(session.stored));
      request.onsuccess = () => {
        if (signal.aborted || !sameStoredVault(request.result, session.stored)) { abort(); return; }
        tx.objectStore('security').put(name, `passkey-name:${record.credentialId}`);
      };
      const cleanup = () => { signal.removeEventListener('abort', abort); db.close(); };
      tx.oncomplete = () => { cleanup(); resolve(); };
      tx.onabort = () => { cleanup(); reject(staleVaultError()); };
    });
  });
}

type StagedPrivateRecord = {id:string;roomId:string;record:StoredLocalRecord;previous?:StoredLocalRecord};
type StagedPrivateMedia = {id:string;roomId:string;kind:'media';mediaId:string;witness:string;retain:boolean};
type StagedPrivateImport = StagedPrivateRecord | StagedPrivateMedia;
const isStagedPrivateMedia = (value:StagedPrivateImport):value is StagedPrivateMedia => 'kind' in value && value.kind==='media';
const privateMediaWitness = (record:StoredLocalRecord):string => toBase64Url(sha256(encoder.encode(canonicalStringify(record))));

function privateImportMediaSession(session:VaultSession,scope:string):VaultSession {
  const root=localDataScope(session.vault),prefix=`${root}:private:`;
  if(scope!==root&&(!scope.startsWith(prefix)||!/^[0-9a-f-]{36}$/i.test(scope.slice(prefix.length))))throw new Error(uiLiteral('恢复原件范围不正确'));
  return {...session,get stored(){return session.stored;},vault:{...session.vault,localDataScope:scope}};
}

/** The caller allocates fresh, unguessable namespaces for unpublished imports.
 * Another run (including legacy clients) cannot borrow them before publication.
 * Save one original and a small ownership witness together; moving a large IDB
 * value between stores can require a second quota-sized allocation. Published
 * copies reuse their original scope, and repairs of those copies are retained. */
export async function stagePrivateArchiveMedia(session:VaultSession,runId:string,scope:string,blobId:string,index:number,raw:ArrayBuffer,signal:AbortSignal,published=false):Promise<void>{
  await withVaultMutation(session,async()=>{
    signal.throwIfAborted();const root=localDataScope(session.vault),source=privateImportMediaSession(session,scope),id=`${blobId}:${index}`,encoded=toBase64Url(raw);
    if(scope===root&&!published)throw new Error(uiLiteral('未发布原件必须使用本次恢复的独立范围'));
    const mediaId=`${scope}:${id}`,current=await transaction<StoredLocalRecord|undefined>('privateMedia','readonly',store=>store.get(mediaId));
    if(current){if(await decryptLocalRecord<string>(source,'privateMedia',current)!==encoded)throw new Error(uiLiteral('导入原文件与本机历史冲突'));return;}
    const stagedId=`${root}:${runId}:media:${mediaId}`,record=await encryptLocalRecord(source,'privateMedia',id,encoded);
    const marker:StagedPrivateMedia={id:stagedId,roomId:root,kind:'media',mediaId,witness:privateMediaWitness(record),retain:published};
    signal.throwIfAborted();const db=await openDatabase();
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(['vault','privateMedia','privateArchiveStaging'],'readwrite');
      const guard=tx.objectStore('vault').get(vaultSpaceId(session.stored));guard.onsuccess=()=>{if(!sameStoredVault(guard.result,session.stored))tx.abort();};
      const check=tx.objectStore('privateMedia').get(mediaId);check.onsuccess=()=>{if(check.result){tx.abort();return;}tx.objectStore('privateMedia').put(record);tx.objectStore('privateArchiveStaging').put(marker);};
      tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error??staleVaultError());};
    });
  });signal.throwIfAborted();
}

export async function loadStagedPrivateArchiveMedia(session:VaultSession,runId:string,scope:string,blobId:string,index:number,size:number):Promise<ArrayBuffer|null>{
  const source=privateImportMediaSession(session,scope),mediaId=`${scope}:${blobId}:${index}`,id=`${localDataScope(session.vault)}:${runId}:media:${mediaId}`;
  const marker=await transaction<StagedPrivateMedia|undefined>('privateArchiveStaging','readonly',store=>store.get(id));
  const record=await transaction<StoredLocalRecord|undefined>('privateMedia','readonly',store=>store.get(mediaId));
  if(!record)return null;
  if(marker&&(!isStagedPrivateMedia(marker)||marker.mediaId!==mediaId||marker.witness!==privateMediaWitness(record)))throw new Error(uiLiteral('暂存原文件归属不正确'));
  const raw=fromBase64Url(await decryptLocalRecord<string>(source,'privateMedia',record));
  if(raw.length!==size)throw new Error(uiLiteral('历史原文件分块不完整'));return raw.buffer;
}

export async function stagePrivateArchiveItem(session:VaultSession,runId:string,item:import('./room-archive').PrivateArchiveItem,signal:AbortSignal):Promise<void> {
  await withVaultMutation(session,async()=>{
    signal.throwIfAborted();const scope=localDataScope(session.vault),id=`${item.originRoomId}:${item.message.clientMsgId}`;
    const previous=await transaction<StoredLocalRecord|undefined>('privateArchive','readonly',store=>store.get(`${scope}:${id}`));
    const staged=await transaction<StagedPrivateRecord|undefined>('privateArchiveStaging','readonly',store=>store.get(`${scope}:${runId}:${id}`));
    if(staged&&canonicalStringify(await decryptLocalRecord(session,'privateArchive',staged.record))!==canonicalStringify(item))throw new Error(uiLiteral('导入记录与本次暂存的历史冲突'));
    if(previous&&canonicalStringify(await decryptLocalRecord(session,'privateArchive',previous))!==canonicalStringify(item))throw new Error(uiLiteral('导入记录与已保存的历史冲突'));
    const record=previous??await encryptLocalRecord(session,'privateArchive',id,item);signal.throwIfAborted();
    await transaction('privateArchiveStaging','readwrite',store=>store.put({id:`${scope}:${runId}:${id}`,roomId:scope,record,previous} satisfies StagedPrivateRecord),session.stored);
  });
}
/** Publish every validated message/deletion event together; unfinished imports
 * never participate in rendering, notifications, receipts or automatic backup. */
export async function commitPrivateArchiveImport(session:VaultSession,runId:string,signal:AbortSignal):Promise<void> {
  await withVaultMutation(session,async()=>{
    signal.throwIfAborted();const database=await openDatabase(),prefix=`${localDataScope(session.vault)}:${runId}:`;
    try {
    const meta=await readPrivateCatalogMeta(session,signal);
    const added=await new Promise<number>((resolve,reject)=>{const tx=database.transaction('privateArchiveStaging','readonly');let n=0;const cursor=tx.objectStore('privateArchiveStaging').openCursor(IDBKeyRange.bound(prefix,`${prefix}\uffff`));cursor.onsuccess=()=>{const c=cursor.result;if(c){const row=c.value as StagedPrivateImport;if(!isStagedPrivateMedia(row)&&!row.previous)n++;c.continue();}};tx.oncomplete=()=>resolve(n);tx.onabort=()=>reject(tx.error);});
    const metaRecord=await encryptLocalRecord(session,'privateCatalog','meta',added?{revision:crypto.randomUUID(),rawCount:meta.rawCount+added,retired:[...(meta.retired??[]),...(meta.catalog?[meta.catalog.generation]:[])]}:meta);
    signal.throwIfAborted();
    await new Promise<void>((resolve,reject)=>{
      const tx=database.transaction(['vault','privateArchive','privateMedia','privateArchiveStaging','privateCatalog'],'readwrite');
      tx.objectStore('privateCatalog').put(metaRecord);
      const abort=()=>{try{tx.abort();}catch{/* Already committed. */}};signal.addEventListener('abort',abort,{once:true});
      const vault=tx.objectStore('vault').get(vaultSpaceId(session.stored));vault.onsuccess=()=>{if(!sameStoredVault(vault.result,session.stored))abort();};
      const cursor=tx.objectStore('privateArchiveStaging').openCursor(IDBKeyRange.bound(prefix,`${prefix}\uffff`));
      cursor.onsuccess=()=>{const entry=cursor.result;if(!entry)return;const staged=entry.value as StagedPrivateImport;
        if(isStagedPrivateMedia(staged)){
          const current=tx.objectStore('privateMedia').get(staged.mediaId);current.onsuccess=()=>{
            if(!current.result||privateMediaWitness(current.result)!==staged.witness){abort();return;}
            // Publish ownership with the messages; the original stays in place.
            entry.delete();entry.continue();
          };return;
        }
        const current=tx.objectStore('privateArchive').get(staged.record.id);current.onsuccess=()=>{
          if(canonicalStringify(current.result??null)!==canonicalStringify(staged.previous??null)){abort();return;}
          tx.objectStore('privateArchive').put(staged.record);entry.delete();entry.continue();
        };
      };
      const finish=()=>{signal.removeEventListener('abort',abort);database.close();};
      tx.oncomplete=()=>{finish();resolve();};tx.onabort=()=>{finish();reject(tx.error??new Error(uiLiteral('恢复提交中断，请重新恢复；原记录仍保留')));};
    });
    } finally {database.close();}
  });privateArchiveChanged();
}
/** A run can remove only its unchanged originals in its unpublished namespaces.
 * Publication removes these witnesses atomically with the messages, so a later
 * failed reimport cannot delete published originals. Repaired published chunks
 * and records replaced by another writer are retained. */
export async function discardPrivateArchiveStaging(session:VaultSession,runId:string):Promise<void> {
  await withVaultMutation(session,async()=>{
    const db=await openDatabase(),prefix=`${localDataScope(session.vault)}:${runId}:`;
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(['vault','privateMedia','privateArchiveStaging'],'readwrite');
      const guard=tx.objectStore('vault').get(vaultSpaceId(session.stored));guard.onsuccess=()=>{if(!sameStoredVault(guard.result,session.stored))tx.abort();};
      const cursor=tx.objectStore('privateArchiveStaging').openCursor(IDBKeyRange.bound(prefix,`${prefix}\uffff`));
      cursor.onsuccess=()=>{const entry=cursor.result;if(!entry)return;const row=entry.value as StagedPrivateImport;
        if(isStagedPrivateMedia(row)&&!row.retain){
          const current=tx.objectStore('privateMedia').get(row.mediaId);current.onsuccess=()=>{if(current.result&&privateMediaWitness(current.result)===row.witness)tx.objectStore('privateMedia').delete(row.mediaId);entry.delete();entry.continue();};
        }else{entry.delete();entry.continue();}
      };
      tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error??staleVaultError());};
    });
  });
}

/** Only the caller holding its restore task lock may reclaim abandoned imports.
 * Query while holding the global vault lease: a legacy task starting after the
 * query cannot write before collection ends. Any other active restore, unknown
 * lock support, corrupt history or stale vault keeps original data untouched. */
export async function collectAbandonedPrivateArchiveImports(session:VaultSession,lockName:string):Promise<void>{
  if(typeof navigator==='undefined'||!navigator.locks?.query)return;
  await withVaultMutation(session,async()=>{
    let held:LockInfo[];try{held=(await navigator.locks.query()).held??[];}catch{return;}
    if(!held.some(lock=>lock.name===lockName&&lock.mode==='exclusive')||held.some(lock=>lock.name?.startsWith('quiet-room:archive-restore:')&&lock.name!==lockName))return;
    const scope=localDataScope(session.vault),references=new Map<string,number>();
    for await(const item of scanPrivateArchiveItems(session)){
      if(!item?.message||!isMessagePayload(item.message.payload)||typeof item.sourceScope!=='string')throw new Error(uiLiteral('私有历史完整性检查失败，原文件已保留'));
      if(item.sourceScope!==scope&&(!item.sourceScope.startsWith(`${scope}:private:`)||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(item.sourceScope.slice(`${scope}:private:`.length))))return;
      const p=item.message.payload,media='images'in p?p.images:'image'in p?[p.image]:'file'in p?[p.file]:'audio'in p?[p.audio]:[];
      for(const manifest of media){const key=`${item.sourceScope}:${manifest.blobId}`;references.set(key,Math.max(references.get(key)??0,manifest.chunkCount));}
    }
    const mediaPrefix=`${scope}:private:`,stagingPrefix=`${scope}:`,db=await openDatabase();
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction(['vault','privateArchiveStaging','privateMedia'],'readwrite');
      const guard=tx.objectStore('vault').get(vaultSpaceId(session.stored));guard.onsuccess=()=>{if(!sameStoredVault(guard.result,session.stored))tx.abort();};
      const staging=tx.objectStore('privateArchiveStaging').openKeyCursor(IDBKeyRange.bound(stagingPrefix,`${stagingPrefix}\uffff`));
      staging.onsuccess=()=>{const c=staging.result;if(c){tx.objectStore('privateArchiveStaging').delete(c.primaryKey);c.continue();}};
      const media=tx.objectStore('privateMedia').openKeyCursor(IDBKeyRange.bound(mediaPrefix,`${mediaPrefix}\uffff`));
      media.onsuccess=()=>{const c=media.result;if(!c)return;const id=String(c.primaryKey),suffix=id.slice(mediaPrefix.length),match=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):(0|[1-9]\d*)$/i.exec(suffix);
        if(match){const index=Number(match[2]),blob=id.slice(0,id.lastIndexOf(':'));if(Number.isSafeInteger(index)&&index>=(references.get(blob)??0))tx.objectStore('privateMedia').delete(c.primaryKey);}c.continue();};
      tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error??staleVaultError());};
    });
  });
}

/** Private imports never enter the shared history, outbox, receipt or projection stores. */
export async function savePrivateArchiveItem(session:VaultSession,item:import('./room-archive').PrivateArchiveItem):Promise<void>{
  const id=`${item.originRoomId}:${item.message.clientMsgId}`;
  await withVaultMutation(session,async()=>{
    const existing=await loadPrivateArchiveItem(session,id);
    if(existing&&canonicalStringify(existing)!==canonicalStringify(item))throw new Error(uiLiteral('导入记录与已保存的历史冲突'));
    if(existing)return;
    const meta=await readPrivateCatalogMeta(session),record=await encryptLocalRecord(session,'privateArchive',id,item);
    const next=await encryptLocalRecord(session,'privateCatalog','meta',{revision:crypto.randomUUID(),rawCount:meta.rawCount+1,retired:[...(meta.retired??[]),...(meta.catalog?[meta.catalog.generation]:[])]});
    const db=await openDatabase();await new Promise<void>((resolve,reject)=>{const tx=db.transaction(['vault','privateArchive','privateCatalog'],'readwrite');
      const guard=tx.objectStore('vault').get(vaultSpaceId(session.stored));guard.onsuccess=()=>{if(!sameStoredVault(guard.result,session.stored))tx.abort();};
      tx.objectStore('privateArchive').put(record);tx.objectStore('privateCatalog').put(next);
      tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error??staleVaultError());};
    });
  });privateArchiveChanged();
}
export type PrivateCatalogMeta = { retired?:string[]; revision: string; rawCount: number; catalog?: { generation: string; pages: string[]; visibleCount: number; version: 1 } };
export async function readPrivateCatalogMeta(session: VaultSession, signal?: AbortSignal): Promise<PrivateCatalogMeta> {
  signal?.throwIfAborted();
  const record=await transaction<StoredLocalRecord|undefined>('privateCatalog','readonly',store=>store.get(`${localDataScope(session.vault)}:meta`));
  const meta=record?await decryptLocalRecord<PrivateCatalogMeta>(session,'privateCatalog',record):{
    revision:'legacy',rawCount:await transaction<number>('privateArchive','readonly',store=>store.index('roomId').count(IDBKeyRange.only(localDataScope(session.vault))))};
  signal?.throwIfAborted();
  if(!meta||typeof meta.revision!=='string'||!Number.isSafeInteger(meta.rawCount)||meta.rawCount<0)throw new Error(uiLiteral('私有历史目录已损坏'));
  return meta;
}
export async function readPrivateCatalogRecord<T>(session:VaultSession,id:string,signal?:AbortSignal):Promise<T|null>{
  signal?.throwIfAborted();const record=await transaction<StoredLocalRecord|undefined>('privateCatalog','readonly',store=>store.get(`${localDataScope(session.vault)}:${id}`));
  const result=record?await decryptLocalRecord<T>(session,'privateCatalog',record):null;signal?.throwIfAborted();return result;
}
export async function writePrivateCatalogRecord(session:VaultSession,id:string,value:unknown,signal:AbortSignal):Promise<void>{
  await withVaultMutation(session,async lease=>{signal.throwIfAborted();const record=await encryptLocalRecord(session,'privateCatalog',id,value);signal.throwIfAborted();await transaction('privateCatalog','readwrite',store=>store.put(record),session.stored);});
}
export async function adoptPrivateCatalog(session:VaultSession,expected:PrivateCatalogMeta,next:PrivateCatalogMeta,signal:AbortSignal):Promise<void>{
  await withVaultMutation(session,async()=>{signal.throwIfAborted();if(canonicalStringify(await readPrivateCatalogMeta(session,signal))!==canonicalStringify(expected))throw new DOMException(uiLiteral('私有历史已更新'),'AbortError');
    const record=await encryptLocalRecord(session,'privateCatalog','meta',next);signal.throwIfAborted();await transaction('privateCatalog','readwrite',store=>store.put(record),session.stored);
  });
}
export async function discardPrivateCatalogGeneration(session:VaultSession,generation:string,keep:ReadonlySet<string>=new Set()):Promise<void>{
  const prefix=`${localDataScope(session.vault)}:catalog:${generation}:`,db=await openDatabase();
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction('privateCatalog','readwrite'),cursor=tx.objectStore('privateCatalog').openKeyCursor(IDBKeyRange.bound(prefix,`${prefix}\uffff`));cursor.onsuccess=()=>{const c=cursor.result;if(c){if(!keep.has(String(c.primaryKey).slice(localDataScope(session.vault).length+1)))tx.objectStore('privateCatalog').delete(c.primaryKey);c.continue();}};tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(tx.error);};});
}
/** Only under the catalog's cross-tab task lease, before starting a new build. */
export async function discardUnpublishedPrivateCatalog(session:VaultSession,signal:AbortSignal):Promise<void>{
  await withVaultMutation(session,async()=>{
    signal.throwIfAborted();if((await readPrivateCatalogMeta(session,signal)).catalog)return;
    const db=await openDatabase(),prefix=`${localDataScope(session.vault)}:catalog:`;
    await new Promise<void>((resolve,reject)=>{const tx=db.transaction('privateCatalog','readwrite'),q=tx.objectStore('privateCatalog').openKeyCursor(IDBKeyRange.bound(prefix,`${prefix}\uffff`));
      const abort=()=>{try{tx.abort();}catch{/* settled */}};signal.addEventListener('abort',abort,{once:true});q.onsuccess=()=>{const c=q.result;if(c){tx.objectStore('privateCatalog').delete(c.primaryKey);c.continue();}};
      const done=()=>{signal.removeEventListener('abort',abort);db.close();};tx.oncomplete=()=>{done();resolve();};tx.onabort=()=>{done();reject(signal.reason??tx.error);};
    });
  });
}
export function privateArchiveChanged():void{
  if(typeof window==='undefined')return;
  window.dispatchEvent(new Event('quiet-room:private-archive-change'));
  try{localStorage.setItem('quiet-room:private-archive-change',crypto.randomUUID());}catch{/* Same-tab notification already delivered. */}
}
export async function loadPrivateArchiveItem(session:VaultSession,id:string,signal?:AbortSignal):Promise<import('./room-archive').PrivateArchiveItem|null>{
  signal?.throwIfAborted();const record=await transaction<StoredLocalRecord|undefined>('privateArchive','readonly',store=>store.get(`${localDataScope(session.vault)}:${id}`));
  const item=record?await decryptLocalRecord<import('./room-archive').PrivateArchiveItem>(session,'privateArchive',record):null;signal?.throwIfAborted();return item;
}
export async function* scanPrivateArchiveItems(session:VaultSession,{signal,exclude=new Set<string>(),afterId}:{signal?:AbortSignal;exclude?:ReadonlySet<string>;afterId?:string}={}):AsyncGenerator<import('./room-archive').PrivateArchiveItem>{
  const scope=localDataScope(session.vault);let after=afterId?`${scope}:${afterId}`:'';
  for(;;){
    signal?.throwIfAborted();const db=await openDatabase();
    const records=await new Promise<StoredLocalRecord[]>((resolve,reject)=>{
      const tx=db.transaction('privateArchive','readonly'),rows:StoredLocalRecord[]=[];
      const range=IDBKeyRange.bound(after||`${scope}:`,`${scope}:\uffff`,!!after,false),cursor=tx.objectStore('privateArchive').openCursor(range);
      const abort=()=>{try{tx.abort();}catch{/* already settled */}};signal?.addEventListener('abort',abort,{once:true});
      cursor.onsuccess=()=>{const c=cursor.result;if(c&&rows.length<128){rows.push(c.value);c.continue();}};
      const done=()=>{signal?.removeEventListener('abort',abort);db.close();};
      tx.oncomplete=()=>{done();resolve(rows);};tx.onabort=()=>{done();reject(signal?.reason??tx.error);};
    });
    signal?.throwIfAborted();
    for(const record of records){after=record.id;signal?.throwIfAborted();if(exclude.has(record.id.slice(scope.length+1)))continue;
      const item=await decryptLocalRecord<import('./room-archive').PrivateArchiveItem>(session,'privateArchive',record);signal?.throwIfAborted();yield item;
    }
    if(records.length<128)return;
  }
}
/** Compatibility/export reader. Interactive consumers use the catalog or exact-key reads. */
export async function loadPrivateArchiveItems(session:VaultSession,signal?:AbortSignal):Promise<import('./room-archive').PrivateArchiveItem[]>{
  const items:import('./room-archive').PrivateArchiveItem[]=[];for await(const item of scanPrivateArchiveItems(session,{signal}))items.push(item);return items;
}

export async function withRoomUnlockThrottle<T>(operation: () => Promise<T>): Promise<T> {
  const scope='room-protection-v2-throttle';
  const wait=Math.max(0,(await readUnlockThrottle(scope)).nextAllowedAt-Date.now());
  if(wait) throw new Error(uiTemplate`尝试次数过多，请 ${Math.ceil(wait/1000)} 秒后重试`);
  try { const value=await operation();await clearUnlockThrottle(scope);return value; }
  catch(cause) { await recordUnlockFailure(scope);throw cause; }
}

/** Management read does not navigate or change the browser's selected room. */
export function readStoredRoom(id:string):Promise<StoredVault|null> {
  return withVaultLifecycle(()=>readStoredVaultUnlocked(id));
}
/** One local transaction removes the room and every private-media namespace.
 * It deliberately makes no server request and cannot close the peer's room. */
export async function deleteNewRoomLocal(session:VaultSession, directory?: {owner:VaultSession;mutation:VaultMutation;id:string;value:unknown}):Promise<void> {
  if(!session.vault.roomArchiveV2)throw new Error(uiLiteral('此操作仅适用于新密室'));
  const remove=async()=>{
    if(directory&&!ownsVaultMutation(directory.owner,directory.mutation))throw staleVaultError();
    const database=await openDatabase(),scope=localDataScope(session.vault);
    await new Promise<void>((resolve,reject)=>{
      const tx=database.transaction(['vault','spaces',...ROOM_SCOPED_STORES],'readwrite');
      if(directory){const owner=tx.objectStore('vault').get(vaultSpaceId(directory.owner.stored));owner.onsuccess=()=>{if(!sameStoredVault(owner.result,directory.owner.stored))tx.abort();else tx.objectStore('spaces').put(directory.value,directory.id);};}
      const request=tx.objectStore('vault').get(vaultSpaceId(session.stored));
      request.onsuccess=()=>{
        if(!sameStoredVault(request.result,session.stored)){tx.abort();return;}
        tx.objectStore('vault').delete(vaultSpaceId(session.stored));
        deleteRoomScopedRecords(tx,scope);
      };
      tx.oncomplete=()=>{database.close();resolve();};tx.onabort=()=>{database.close();reject(tx.error??staleVaultError());};
    });
    clearDraftCheckpoints(vaultSpaceId(session.stored));
  };
  if(directory)await remove();else await withVaultLifecycle(remove);
}

/** Imported originals are durable private data, never an evictable media cache. */
export async function savePrivateMediaChunk(session:VaultSession,blobId:string,index:number,raw:ArrayBuffer,signal:AbortSignal):Promise<void>{
  signal.throwIfAborted();await withVaultMutation(session,async mutation=>{
    signal.throwIfAborted();const id=`${blobId}:${index}`,encoded=toBase64Url(raw);
    const record=await transaction<StoredLocalRecord|undefined>('privateMedia','readonly',store=>store.get(`${localDataScope(session.vault)}:${id}`));
    if(record){if(await decryptLocalRecord<string>(session,'privateMedia',record)!==encoded)throw new Error(uiLiteral('导入原文件与本机历史冲突'));return;}
    signal.throwIfAborted();await putLocalRecord(session,'privateMedia',id,encoded,mutation);
  });signal.throwIfAborted();
}
export async function loadPrivateMediaChunk(session:VaultSession,blobId:string,index:number,size:number):Promise<ArrayBuffer|null>{
  const record=await transaction<StoredLocalRecord|undefined>('privateMedia','readonly',store=>store.get(`${localDataScope(session.vault)}:${blobId}:${index}`));
  if(!record)return null;const encoded=await decryptLocalRecord<string>(session,'privateMedia',record),raw=fromBase64Url(encoded);
  if(raw.length!==size)throw new Error(uiLiteral('历史原文件分块不完整'));return raw.buffer;
}

// This room/device-scoped store is deliberately outside history, galleries exchanged with peers, and recovery exports.
export interface LinkVideoBatch {batchId: string; batchCreatedAt: number; orderIndex: number}
export interface SavedLinkVideo extends Partial<LinkVideoBatch> {id:string; key:string; name:string; size:number; created:number; duration:number; poster?:string; shared?:boolean; sendId?:string; sendIds?:string[]; confirmedSendId?:string; pendingSend?:boolean}
export function isLinkVideoSendConfirmed(item:SavedLinkVideo,sendId=item.sendId??item.id):boolean {
  return sendId===(item.confirmedSendId??(item.shared?item.sendId??item.id:undefined));
}
export interface PendingLinkDownload extends Partial<LinkVideoBatch> {kind:'link-source-v1';id:string;taskId:string;sendId?:string;clip:import('./link-video').LinkClip;share:boolean;key:string;ivPrefix:string;created:number}
const linkChunk = 2 ** 20;
const linkAAD = (id: string, index: number) => encoder.encode(`chamber-link-video-body-v1:${id}:${index}`);
type LinkVideoPart = { id: string; roomId: string; iv: Uint8Array<ArrayBuffer>; ciphertext: ArrayBuffer };

export async function listLinkVideos(session: VaultSession, signal: AbortSignal): Promise<SavedLinkVideo[]> {
  return (await loadLocalRecords<SavedLinkVideo & {kind?:string}>(session, 'linkVideos', signal)).filter(row=>row.kind!=='link-source-v1').sort((a,b) => b.created-a.created);
}

export async function listPendingLinkSends(session:VaultSession,signal:AbortSignal):Promise<SavedLinkVideo[]> {
  const items=(await listLinkVideos(session,signal)).filter(item=>item.pendingSend&&!isLinkVideoSendConfirmed(item));
  signal.throwIfAborted();
  // Legacy history-owner repair may leave an invalid preference namespace.
  // With no authorized video sends there is no cancellation state to read.
  if(!items.length)return [];
  const preferences=await loadUiPreferences(session);
  signal.throwIfAborted();
  return items.filter(item=>!preferences.hiddenChatMessageIds?.includes(item.sendId??item.id));
}

/** Conflict prompt only. Accepted outbox work must never be restarted by source recovery. */
export async function listLinkVideoSendKeys(session: VaultSession, signal: AbortSignal): Promise<Set<string>> {
  const records = await loadLocalRecords<(SavedLinkVideo & {kind?: never}) | PendingLinkDownload>(session, 'linkVideos', signal);
  const saved: SavedLinkVideo[] = [], sources: PendingLinkDownload[] = [];
  for (const item of records) {
    if (item.kind === 'link-source-v1') {
      if (item.share) sources.push(item);
    } else if (!isLinkVideoSendConfirmed(item)) saved.push(item);
  }
  const keys = new Set<string>();
  if (!sources.length && !saved.length) return keys;
  const hidden = new Set((await loadUiPreferences(session)).hiddenChatMessageIds);
  for (const plan of sources) if (!hidden.has(plan.sendId ?? plan.id)) keys.add(plan.clip.key);
  const unconfirmed = saved.filter(item => !hidden.has(item.sendId ?? item.id));
  if (unconfirmed.length) {
    const scope = localDataScope(session.vault);
    const [outbox, uploads] = await Promise.all([
      transaction<IDBValidKey[]>('outbox', 'readonly', store => store.index('roomId').getAllKeys(scope)),
      loadUploadPlans(session),
    ]);
    const ids = new Set(outbox.map(key => String(key).slice(scope.length + 1)));
    for (const plan of uploads) {
      if (plan.clientMsgId) ids.add(plan.clientMsgId);
      if (plan.v === 2 && plan.transferIntent) ids.add(plan.transferIntent.clientMsgId);
    }
    for (const item of unconfirmed) if (item.pendingSend || ids.has(item.sendId ?? item.id)) keys.add(item.key);
  }
  signal.throwIfAborted();
  return keys;
}

export async function setLinkVideoPendingSend(session:VaultSession,id:string,pendingSend:boolean,expectedSendId?:string):Promise<void> {
  await withVaultMutation(session,async mutation=>{
    const row=await transaction<StoredLocalRecord|undefined>('linkVideos','readonly',store=>store.get(localDataScope(session.vault)+':'+id));
    if(!row)throw Error('Private video unavailable');
    const item=await decryptLocalRecord<SavedLinkVideo>(session,'linkVideos',row);
    if(expectedSendId && (expectedSendId !== (item.sendId ?? id) || (pendingSend && !item.pendingSend))) {
      throw new DOMException('Send superseded', 'AbortError');
    }
    if(pendingSend&&(await loadUiPreferences(session)).hiddenChatMessageIds?.includes(item.sendId??id))throw new DOMException('Send cancelled','AbortError');
    await putLocalRecord(session,'linkVideos',id,{...item,pendingSend:pendingSend&&!isLinkVideoSendConfirmed(item)},mutation);
  });
}

export async function listPendingLinkDownloads(session:VaultSession,signal:AbortSignal):Promise<PendingLinkDownload[]> {
  const rows=await loadLocalRecords<PendingLinkDownload>(session,'linkVideos',signal);
  return rows.filter(row=>row.kind==='link-source-v1');
}
async function readLinkRecord<T>(session: VaultSession, id: string): Promise<T | undefined> {
  const row = await transaction<StoredLocalRecord | undefined>('linkVideos', 'readonly', store =>
    store.get(localDataScope(session.vault) + ':' + id));
  return row && decryptLocalRecord<T>(session, 'linkVideos', row);
}

export async function savePendingLinkDownload(session: VaultSession, plan: PendingLinkDownload, mutation?: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, lease => savePendingLinkDownload(session, plan, lease));
  if ((await loadUiPreferences(session)).hiddenChatMessageIds?.includes(plan.sendId ?? plan.id)) throw new DOMException('Download cancelled', 'AbortError');
  await putLocalRecord(session, 'linkVideos', 'pending-source:' + plan.id, plan, mutation);
}

async function commitLinkRecords(session: VaultSession, rows: StoredLocalRecord[], deleteIds: string[] = []): Promise<void> {
  if (!rows.length) return;
  await transaction('linkVideos', 'readwrite', store => {
    for (const row of rows.slice(1)) store.put(row);
    for (const id of deleteIds) store.delete(localDataScope(session.vault) + ':' + id);
    return store.put(rows[0]!);
  }, session.stored);
}

/** Persist a local-only source selection and reconcile an album item published since the sheet read it. */
export async function selectLocalLinkDownload(session: VaultSession, plan: PendingLinkDownload, signal: AbortSignal,
  mutation: VaultMutation, duplicateIds: string[] = []): Promise<string | undefined> {
  if (!ownsVaultMutation(session, mutation) || plan.share) throw staleVaultError();
  const saved = (await listLinkVideos(session, signal)).find(item => item.key === plan.clip.key);
  if (saved) return revokeLinkSendLocked(session, saved, mutation, plan, duplicateIds);
  if ((await loadUiPreferences(session)).hiddenChatMessageIds?.includes(plan.sendId ?? plan.id)) throw new DOMException('Download cancelled', 'AbortError');
  await commitLinkRecords(session, [await encryptLocalRecord(session,'linkVideos','pending-source:'+plan.id,plan)], duplicateIds);
}

/** Only a fresh explicit selection may replace the send ID of an already-fenced source owner. */
export async function selectSharedLinkDownload(session: VaultSession, plan: PendingLinkDownload,
  mutation: VaultMutation, duplicateIds: string[] = []): Promise<PendingLinkDownload> {
  if (!ownsVaultMutation(session, mutation) || !plan.share) throw staleVaultError();
  const hidden = (await loadUiPreferences(session)).hiddenChatMessageIds ?? [];
  if (hidden.includes(plan.sendId ?? plan.id)) {
    const previous = await readLinkRecord<PendingLinkDownload>(session, 'pending-source:' + plan.id);
    if (!previous) throw new DOMException('Download cancelled', 'AbortError');
    plan = {...plan, sendId:crypto.randomUUID()};
  }
  await commitLinkRecords(session, [await encryptLocalRecord(session,'linkVideos','pending-source:'+plan.id,plan)], duplicateIds);
  return plan;
}

function uploadBelongsToSend(plan: ImageUploadPlan, sendId: string): boolean {
  return plan.clientMsgId === sendId || (plan.v === 2 && plan.transferIntent?.clientMsgId === sendId);
}

/** A local-only selection supersedes an unfinished send. A confirmed message keeps its history. */
export function revokeLinkVideoPendingSend(session: VaultSession, id: string, expectedSendId?: string): Promise<string | undefined> {
  return withVaultMutation(session, async mutation => {
    let saved = await readLinkRecord<SavedLinkVideo>(session, id);
    if (!saved && expectedSendId) {
      const signal = new AbortController().signal;
      const plan = await readLinkRecord<PendingLinkDownload>(session, 'pending-source:' + id)
        ?? (await listPendingLinkDownloads(session, signal)).find(plan => plan.sendId === expectedSendId);
      if (plan && (plan.sendId ?? plan.id) !== expectedSendId) return;
      saved = (await listLinkVideos(session, signal)).find(item => item.sendId === expectedSendId || item.sendIds?.includes(expectedSendId));
      if (!saved) {
        // A deleted confirmed album item can still have a stale placeholder in another tab.
        if (!plan?.share && !await hasOutboxItem(session, expectedSendId, mutation)
          && !(await loadUploadPlans(session)).some(plan => uploadBelongsToSend(plan, expectedSendId))) return;
        const writes = plan?.share
          ? [await encryptLocalRecord(session, 'linkVideos', 'pending-source:' + plan.id, {...plan,share:false})] : [];
        await cancelOutboxItemLocked(session, expectedSendId, writes);
        return expectedSendId;
      }
    }
    if (!saved || (expectedSendId && (expectedSendId !== (saved.sendId ?? saved.id) || isLinkVideoSendConfirmed(saved)))) return;
    return revokeLinkSendLocked(session, saved, mutation);
  });
}

async function revokeLinkSendLocked(session: VaultSession, saved: SavedLinkVideo, mutation: VaultMutation,
  selectedPlan?: PendingLinkDownload, duplicateIds: string[] = []): Promise<string | undefined> {
  const writes: StoredLocalRecord[] = [];
  for (const plan of await listPendingLinkDownloads(session, new AbortController().signal)) {
    if (plan.share && plan.clip.key === saved.key && plan.id !== selectedPlan?.id && !duplicateIds.includes('pending-source:'+plan.id)) {
      writes.push(await encryptLocalRecord(session, 'linkVideos', 'pending-source:' + plan.id, {...plan, share:false}));
    }
  }
  if (selectedPlan) writes.push(await encryptLocalRecord(session, 'linkVideos', 'pending-source:' + selectedPlan.id, selectedPlan));
  const sendId = saved.sendId ?? saved.id;
  if (!isLinkVideoSendConfirmed(saved) && (saved.pendingSend || await hasOutboxItem(session, sendId, mutation)
    || (await loadUploadPlans(session)).some(plan => uploadBelongsToSend(plan, sendId)))) {
    writes.push(await encryptLocalRecord(session, 'linkVideos', saved.id, {...saved,pendingSend:false}));
    await cancelOutboxItemLocked(session, sendId, writes, duplicateIds);
    return sendId;
  }
  await commitLinkRecords(session, writes, duplicateIds);
}

export function readPendingLinkDownload(session: VaultSession, id: string): Promise<PendingLinkDownload | undefined> {
  return readLinkRecord<PendingLinkDownload>(session, 'pending-source:' + id);
}

/** Publish the current source intent under the same lease that verified its generation and retires its worker. */
export async function commitLinkSourceResult(session: VaultSession, plan: PendingLinkDownload, savedId: string,
  signal: AbortSignal, mutation: VaultMutation): Promise<SavedLinkVideo | undefined> {
  if (!ownsVaultMutation(session, mutation)) throw staleVaultError();
  signal.throwIfAborted();
  const sourceId = plan.id, planKey = 'pending-source:' + sourceId;
  const saved = await readLinkRecord<SavedLinkVideo>(session, savedId);
  if (!saved || saved.key !== plan.clip.key) throw Error('Source result mismatch');
  const hidden = plan.share ? (await loadUiPreferences(session)).hiddenChatMessageIds ?? [] : [];
  const result = {...saved};
  if (plan.batchId) Object.assign(result, {batchId:plan.batchId,batchCreatedAt:plan.batchCreatedAt,orderIndex:plan.orderIndex});
  const previousId = saved.sendId ?? saved.id;
  const sourceSendId = plan.sendId ?? sourceId;
  // A separate explicit source selection may finish against a previously confirmed or cancelled album item.
  if (plan.share && sourceSendId !== previousId && (isLinkVideoSendConfirmed(saved) || hidden.includes(previousId))
    && !hidden.includes(sourceSendId) && !saved.sendIds?.includes(sourceSendId)) {
    result.confirmedSendId = saved.confirmedSendId ?? (saved.shared ? previousId : undefined);
    result.sendId = sourceSendId;
    result.sendIds = [...new Set([...(saved.sendIds ?? [savedId]), sourceSendId])].slice(-100);
  }
  if (plan.share && hidden.includes(sourceSendId) && saved.pendingSend && previousId !== sourceSendId && !hidden.includes(previousId)) {
    // An older source cannot clear a newer independently authorized saved send.
    await deleteLocalRecord(session, 'linkVideos', planKey, mutation);
    return;
  }
  result.pendingSend = plan.share && !hidden.includes(sourceSendId) && !hidden.includes(result.sendId ?? savedId)
    && !isLinkVideoSendConfirmed(result);
  const row = await encryptLocalRecord(session, 'linkVideos', savedId, result);
  signal.throwIfAborted();
  await commitLinkRecords(session, [row], [planKey]);
  return result;
}

export async function deletePendingLinkDownload(session:VaultSession,id:string,taskId?:string,mutation?:VaultMutation):Promise<void> {
  if (!ownsVaultMutation(session, mutation)) return withVaultMutation(session, lease => deletePendingLinkDownload(session,id,taskId,lease));
  if (taskId && (await readLinkRecord<PendingLinkDownload>(session,'pending-source:'+id))?.taskId !== taskId) return;
  await deleteLocalRecord(session,'linkVideos','pending-source:'+id,mutation);
}

export async function storeLinkVideo(session: VaultSession, meta: SavedLinkVideo, file: Blob, signal: AbortSignal, sourceTaskId?: string): Promise<SavedLinkVideo> {
  const scope = localDataScope(session.vault);
  const slot = vaultSpaceId(session.stored), key = session.key, device = session.vault.identity.publicBundle.deviceId;
  const currentVault = () => {
    if (vaultSpaceId(session.stored) !== slot || session.key !== key || localDataScope(session.vault) !== scope ||
        session.vault.identity.publicBundle.deviceId !== device) throw staleVaultError();
    return session.stored;
  };
  function stageGuard() {
    let snapshot: StoredVault | undefined;
    return () => snapshot ??= currentVault();
  }
  const attempt = crypto.randomUUID();
  const record = await encryptLocalRecord(session, 'linkVideos', meta.id, meta);
  if (!file.size || file.size !== meta.size || file.size > MAX_VIDEO_BYTES) throw new Error(uiLiteral('本机视频校验失败'));
  const pendingPrefix = scope + ':pending:';
  const pendingKey = pendingPrefix + meta.id;
  const partsFor = (id: string) => IDBKeyRange.bound(id + ':', id + ':\uffff');
  async function discard(id: string, marker: string, owner?: string) {
    const db = await openDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['linkVideos', 'linkVideoParts'], 'readwrite');
        const store = tx.objectStore('linkVideoParts');
        const published = tx.objectStore('linkVideos').getKey(id);
        const guard = store.get(marker);
        guard.onsuccess = () => {
          if (!guard.result || (owner && guard.result.attempt !== owner)) return;
          if (published.result === undefined) store.delete(partsFor(id));
          store.delete(marker);
        };
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error ?? staleVaultError());
      });
    } finally { db.close(); }
  }
  async function reserve(): Promise<StoredLocalRecord | undefined> {
    const db = await openDatabase();
    try {
      const expected = currentVault();
      return await new Promise<StoredLocalRecord | undefined>((resolve, reject) => {
        const tx = db.transaction(['vault', 'linkVideos', 'linkVideoParts'], 'readwrite');
        const guard = tx.objectStore('vault').get(slot);
        guard.onsuccess = () => { if (!sameStoredVault(guard.result, expected)) tx.abort(); };
        const published = tx.objectStore('linkVideos').get(record.id);
        published.onsuccess = () => {
          if (!published.result) tx.objectStore('linkVideoParts').add({ id: pendingKey, roomId: scope, attempt });
        };
        tx.oncomplete = () => resolve(published.result);
        tx.onabort = () => reject(tx.error ?? staleVaultError());
      });
    } finally { db.close(); }
  }
  function requireMarker(store: IDBObjectStore) {
    const guard = store.get(pendingKey);
    guard.onsuccess = () => { if (guard.result?.attempt !== attempt) store.transaction.abort(); };
  }
  async function save() {
    // A vanished owner releases this cross-tab lock. Only its invisible, incomplete
    // imports carry a marker; publication removes it in the metadata transaction.
    if (navigator.locks) {
      const markers = await transaction<IDBValidKey[]>('linkVideoParts','readonly',store =>
        store.getAllKeys(IDBKeyRange.bound(pendingPrefix, pendingPrefix + '\uffff')));
      for (const marker of markers) {
        signal.throwIfAborted();
        const id = String(marker).slice(pendingPrefix.length);
        if (/^[a-f0-9-]{36}$/i.test(id)) await discard(scope + ':' + id, String(marker));
      }
    }
    currentVault();
    const previous = (await listLinkVideos(session, signal)).find(item => item.key === meta.key);
    if (previous) return previous;
    const published = await reserve();
    if (published) {
      const existing = await decryptLocalRecord<SavedLinkVideo>(session, 'linkVideos', published);
      if (existing.key !== meta.key || existing.id !== meta.id) throw new Error(uiLiteral('本机视频校验失败'));
      return existing;
    }
    try {
      // At most four MiB of ciphertext await a write. These bytes are invisible
      // to the album and the send path until the complete manifest is published.
      for (let pos=0; pos<file.size;) {
        const batch: LinkVideoPart[] = [];
        for (; pos<file.size && batch.length<4; pos+=linkChunk) {
          signal.throwIfAborted();
          const index = pos / linkChunk;
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const bytes = await file.slice(pos,pos+linkChunk).arrayBuffer();
          const ciphertext = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:linkAAD(record.id,index)},session.key,bytes);
          batch.push({id:record.id+':'+index,roomId:scope,iv,ciphertext});
        }
        signal.throwIfAborted();
        await transaction('linkVideoParts','readwrite',store => {
          requireMarker(store);
          for (const part of batch.slice(1)) store.add(part);
          return store.add(batch[0]!);
        },stageGuard());
      }
      return await withVaultMutation(session, async () => {
        if (sourceTaskId && (await readLinkRecord<PendingLinkDownload>(session,'pending-source:'+meta.id))?.taskId !== sourceTaskId) {
          throw new DOMException('Download superseded', 'AbortError');
        }
        const existing = (await listLinkVideos(session, signal)).find(item => item.key === meta.key);
        if (existing) { await discard(record.id,pendingKey,attempt); return existing; }
        const db = await openDatabase();
        try {
          signal.throwIfAborted();
          const expected = currentVault();
          await new Promise<void>((resolve,reject) => {
            const tx = db.transaction(['vault','linkVideos','linkVideoParts'],'readwrite');
            const abort = () => tx.abort();
            signal.addEventListener('abort',abort,{once:true});
            requireMarker(tx.objectStore('linkVideoParts'));
            const guard=tx.objectStore('vault').get(slot);
            guard.onsuccess=()=>{
              if (!sameStoredVault(guard.result,expected)) { tx.abort(); return; }
              tx.objectStore('linkVideos').add(record);
              tx.objectStore('linkVideoParts').delete(pendingKey);
            };
            tx.oncomplete=()=>{signal.removeEventListener('abort',abort);resolve()};
            tx.onabort=()=>{signal.removeEventListener('abort',abort);reject(signal.reason??tx.error??staleVaultError())};
          });
        } finally { db.close(); }
        return meta;
      });
    } catch (cause) { await discard(record.id,pendingKey,attempt); throw cause; }
  }
  return navigator.locks ? navigator.locks.request('chamber-link-import:'+scope,{signal},save) : save();
}
/** Delete the local album original and its recovery owners without touching confirmed chat history. */
export async function deleteLinkVideo(session: VaultSession, id: string, signal: AbortSignal): Promise<void> {
  const scope = localDataScope(session.vault);
  const remove = () => withVaultMutation(session, async mutation => {
    signal.throwIfAborted();
    const saved = await readLinkRecord<SavedLinkVideo>(session, id);
    if (!saved) return;
    const sources = (await listPendingLinkDownloads(session, signal)).filter(plan => plan.id === id || plan.clip.key === saved.key);
    const sendId = saved.sendId ?? id;
    const uploads = isLinkVideoSendConfirmed(saved) ? [] : (await loadUploadPlans(session)).filter(plan => uploadBelongsToSend(plan, sendId));
    if (!isLinkVideoSendConfirmed(saved) && (saved.pendingSend || uploads.length || await hasOutboxItem(session, sendId, mutation))) {
      await cancelOutboxItem(session, sendId, mutation);
    }
    for (const plan of sources) await cancelCipherTransfer(plan.taskId);
    for (const upload of uploads) {
      if (upload.v === 2 && upload.transferIntent) await cancelCipherTransfer(upload.transferIntent.transferId);
    }
    const db = await openDatabase();
    try {
      const expected = session.stored;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['vault', 'linkVideos', 'linkVideoParts', 'uploads'], 'readwrite');
        const guard = tx.objectStore('vault').get(vaultSpaceId(expected));
        guard.onsuccess = () => { if (!sameStoredVault(guard.result, expected)) tx.abort(); };
        const records = tx.objectStore('linkVideos'), parts = tx.objectStore('linkVideoParts');
        records.delete(scope + ':' + id);
        for (const plan of sources) records.delete(scope + ':pending-source:' + plan.id);
        for (const upload of uploads) tx.objectStore('uploads').delete(scope + ':' + upload.blobId);
        parts.delete(IDBKeyRange.bound(scope + ':' + id + ':', scope + ':' + id + ':\uffff'));
        parts.delete(scope + ':pending:' + id);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error ?? staleVaultError());
      });
    } finally { db.close(); }
  });
  if (navigator.locks) await navigator.locks.request('chamber-link-import:' + scope, {signal}, remove);
  else await remove();
}
export async function readLinkVideo(session: VaultSession, id: string, signal: AbortSignal): Promise<File> {
  const recordId = localDataScope(session.vault) + ':' + id;
  let db: IDBDatabase | undefined;
  const read = <T>(name: string, recordKey: string): Promise<T | undefined> => recoverDatabaseRead(async () => {
    signal.throwIfAborted();
    db ??= await openDatabaseOnce();
    try {
      return await new Promise<T | undefined>((resolve, reject) => {
        const tx = db!.transaction(name, 'readonly');
        const request = tx.objectStore(name).get(recordKey);
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error ?? request.error ?? new DOMException('Read aborted', 'AbortError'));
      });
    } catch (cause) {
      db.close();
      db = undefined;
      throw cause;
    }
  });
  try {
    const row = await read<StoredLocalRecord>('linkVideos', recordId);
    if (!row) throw new Error(uiLiteral('找不到本机视频'));
    const meta = await decryptLocalRecord<SavedLinkVideo>(session,'linkVideos',row);
    if (meta.id !== id) throw new Error(uiLiteral('本机视频校验失败'));
    const parts: Blob[] = [];
    for (let offset = 0; offset < meta.size; offset += linkChunk) {
      signal.throwIfAborted();
      const index = offset / linkChunk;
      const block = await read<LinkVideoPart>('linkVideoParts', recordId+':'+index);
      if (!block || block.ciphertext.byteLength !== 16 + Math.min(linkChunk,meta.size-offset)) throw new Error(uiLiteral('本机视频校验失败'));
      const clear = await crypto.subtle.decrypt({name:'AES-GCM',iv:block.iv,additionalData:linkAAD(recordId,index)},session.key,block.ciphertext);
      parts.push(new Blob([clear]));
    }
    signal.throwIfAborted();
    return new File(parts,meta.name,{type:'video/mp4',lastModified:meta.created});
  } finally { db?.close(); }
}
/** A new explicit send after confirmation or cancellation owns a fresh message ID. */
export async function linkVideoSendId(session:VaultSession,id:string,batch?:LinkVideoBatch):Promise<string> {
  return withVaultMutation(session,async ()=>{
    const row=await transaction<StoredLocalRecord|undefined>('linkVideos','readonly',store=>store.get(localDataScope(session.vault)+':'+id));
    if(!row)throw Error('Private video unavailable');
    const item=await decryptLocalRecord<SavedLinkVideo>(session,'linkVideos',row);
    const preferences=await loadUiPreferences(session);
    let sendId=item.sendId??id;
    const confirmedSendId=item.confirmedSendId??(item.shared?sendId:undefined);
    if(isLinkVideoSendConfirmed(item)||preferences.hiddenChatMessageIds?.includes(sendId))sendId=crypto.randomUUID();
    const sendIds=[...new Set([...(item.sendIds??[id]),sendId])].slice(-100);
    const writes = [await encryptLocalRecord(session,'linkVideos',id,{...item,...batch,sendId,sendIds,confirmedSendId,pendingSend:true})];
    // A menu send can supersede a still-running local-only import of the same clip.
    for (const plan of await listPendingLinkDownloads(session, new AbortController().signal)) {
      if (plan.clip.key === item.key && (!plan.share || batch || (plan.sendId ?? plan.id) !== sendId)) {
        writes.push(await encryptLocalRecord(session, 'linkVideos', 'pending-source:' + plan.id, {...plan, ...batch, share:true, sendId}));
      }
    }
    await commitLinkRecords(session, writes);
    return sendId;
  });
}
/** Prepare under the vault lease; publish with the authenticated own-device history. */
async function prepareLinkVideoShared(session: VaultSession, id: string): Promise<StoredLocalRecord | undefined> {
  const row = await transaction<StoredLocalRecord|undefined>('linkVideos','readonly',store=>store.get(localDataScope(session.vault)+':'+id));
  const meta = row ? await decryptLocalRecord<SavedLinkVideo>(session,'linkVideos',row)
    : (await listLinkVideos(session,new AbortController().signal)).find(item=>item.sendIds?.includes(id));
  if (!meta) return;
  const current=(meta.sendId??meta.id)===id;
  const confirmedSendId=current?id:meta.confirmedSendId??(meta.shared?meta.sendId??meta.id:id);
  if(meta.shared&&meta.confirmedSendId===confirmedSendId&&(!current||!meta.pendingSend))return;
  return encryptLocalRecord(session,'linkVideos',meta.id,{...meta,shared:true,confirmedSendId,
    pendingSend:current?false:meta.pendingSend});
}

export async function confirmLinkVideoShared(session: VaultSession, id: string, mutation: VaultMutation): Promise<void> {
  if (!ownsVaultMutation(session, mutation)) throw staleVaultError();
  const record = await prepareLinkVideoShared(session, id);
  if (record) await transaction('linkVideos','readwrite',store=>store.put(record),()=>session.stored);
}
