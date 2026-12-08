import {createShortInvites} from './short-invites.mjs';
import { createFeedbackStore } from './feedback.mjs';
import { createAdminData } from './admin-data.mjs';
import { ROOM_LINK_TTL_MS } from '../src/lib/room-link-lifetime.mjs';
import { createRoomArchives } from './room-archives.mjs';
import { createSpaceDirectories } from './space-directories.mjs';
import { createOwnSpaceDirectory } from './own-space-directory.mjs';
import { createBrowserAccess } from './browser-access.mjs';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { constants as fsConstants } from 'node:fs';
import { access, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { canonicalStringify, isCanonicalUtcTimestamp, validRetentionBoundary, validMessageRetention } from './protocol.mjs';
import { createCloudBackups } from './cloud-backups.mjs';
import { createJointRecovery } from './joint-recovery.mjs';
import { createChamberInvitations } from './chamber-invitations.mjs';
import { createChamberHistory } from './chamber-history.mjs';
import { createChamberHistoryRecovery } from './chamber-history-recovery.mjs';
import { createChamberLifecycle } from './chamber-lifecycle.mjs';
import { createPersonalDirectory } from './personal-directory.mjs';
import { createPersonalDevices } from './personal-devices.mjs';
import { verifyPendingDeletion } from '../src/lib/pending-space-proof.mjs';

function nowIso() {
  return new Date().toISOString();
}

function hashToken(token) {
  return createHash('sha256').update(token, 'utf8').digest();
}

function hasColumn(db, tableName, columnName) {
  return db.prepare(`PRAGMA table_info(${tableName})`).all().some((column) => column.name === columnName);
}

export async function createStore({
  dataDir,
  maxBlobBytes = 2 * 1024 ** 3 + 16 * 1024,
  maxRoomStorageBytes = 3 * 1024 ** 3,
  maxTotalStorageBytes = 10 * 1024 * 1024 * 1024,
  maxIncompleteBlobsPerRoom = 4,
  maxMessagesPerRoom = 100_000,
  maxRoomMessageBytes = 512 * 1024 * 1024,
  maxTotalMessageBytes = 1024 * 1024 * 1024,
  maxWindowEvents = 1024,
  maxWindowEventBytes = 8 * 1024 * 1024,
} = {}) {
  await mkdir(dataDir, { recursive: true });
  const blobDir = path.join(dataDir, 'blobs');
  await mkdir(blobDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'quiet-room.sqlite'));
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = FULL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      room_id TEXT PRIMARY KEY,
      access_hash BLOB NOT NULL,
      next_seq INTEGER NOT NULL DEFAULT 0,
      next_receipt_seq INTEGER NOT NULL DEFAULT 0,
      message_count INTEGER NOT NULL DEFAULT 0,
      message_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      sealed_at TEXT,
      mls_welcome TEXT,
      next_mls_event_seq INTEGER NOT NULL DEFAULT 0,
      protocol TEXT NOT NULL DEFAULT 'legacy-v1' CHECK(protocol IN ('legacy-v1', 'mls-rfc9420'))
    );

    CREATE TABLE IF NOT EXISTS members (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      device_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('creator', 'joiner')),
      encryption_jwk TEXT NOT NULL,
      signing_jwk TEXT NOT NULL,
      mls_key_package TEXT,
      join_proof TEXT,
      access_hash BLOB NOT NULL,
      device_name TEXT NOT NULL DEFAULT '未命名设备',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending', 'active', 'revoked')),
      added_by TEXT,
      join_seq INTEGER NOT NULL DEFAULT 0,
      join_receipt_seq INTEGER NOT NULL DEFAULT 0,
      last_seen_at TEXT,
      revoked_at TEXT,
      capabilities TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      PRIMARY KEY(room_id, device_id)
    );

    CREATE TABLE IF NOT EXISTS chat_presence (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('creator', 'joiner')),
      last_seen_at INTEGER NOT NULL CHECK(last_seen_at > 0),
      PRIMARY KEY(room_id, role)
    );

    CREATE TABLE IF NOT EXISTS messages (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      server_seq INTEGER NOT NULL,
      client_msg_id TEXT NOT NULL,
      sender_device_id TEXT NOT NULL,
      envelope TEXT NOT NULL,
      accepted_at TEXT NOT NULL,
      count_unread INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY(room_id, server_seq),
      UNIQUE(room_id, client_msg_id)
    );

    CREATE TABLE IF NOT EXISTS receipts (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      receipt_seq INTEGER NOT NULL,
      client_msg_id TEXT NOT NULL,
      message_seq INTEGER NOT NULL,
      receiver_id TEXT NOT NULL,
      receipt TEXT NOT NULL,
      accepted_at TEXT NOT NULL,
      PRIMARY KEY(room_id, receipt_seq),
      UNIQUE(room_id, client_msg_id, receiver_id)
    );

    CREATE TABLE IF NOT EXISTS blobs (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      blob_id TEXT NOT NULL,
      chunk_count INTEGER NOT NULL,
      expected_bytes INTEGER NOT NULL DEFAULT 0,
      received_bytes INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT '',
      PRIMARY KEY(room_id, blob_id)
    );

    CREATE TABLE IF NOT EXISTS blob_chunks (
      room_id TEXT NOT NULL,
      blob_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      byte_length INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY(room_id, blob_id, chunk_index),
      FOREIGN KEY(room_id, blob_id) REFERENCES blobs(room_id, blob_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      device_id TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY(room_id, device_id),
      UNIQUE(room_id, endpoint),
      FOREIGN KEY(room_id, device_id) REFERENCES members(room_id, device_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS unread_observers (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      device_id TEXT NOT NULL,
      token_hash BLOB NOT NULL,
      read_seq INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(room_id, device_id),
      FOREIGN KEY(room_id, device_id) REFERENCES members(room_id, device_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS device_links (
      link_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      authorizer_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('creator', 'joiner')),
      secret_hash BLOB NOT NULL,
      expires_at TEXT NOT NULL,
      claimed_device_id TEXT,
      created_at TEXT NOT NULL,
      claimed_at TEXT,
      used_at TEXT,
      FOREIGN KEY(room_id, authorizer_id) REFERENCES members(room_id, device_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mls_events (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      event_seq INTEGER NOT NULL,
      event_id TEXT NOT NULL,
      sender_device_id TEXT NOT NULL,
      target_device_id TEXT NOT NULL,
      action TEXT NOT NULL CHECK(action IN ('add', 'remove', 'replace', 'update')),
      envelope TEXT NOT NULL,
      accepted_at TEXT NOT NULL,
      PRIMARY KEY(room_id, event_seq),
      UNIQUE(room_id, event_id)
    );

    CREATE TABLE IF NOT EXISTS recovery_requests (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      request_id TEXT NOT NULL,
      source_device_id TEXT NOT NULL,
      replacement_device_id TEXT NOT NULL,
      token_hash BLOB NOT NULL,
      request TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'completed', 'expired')),
      created_at TEXT NOT NULL,
      PRIMARY KEY(room_id, request_id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_pending_recovery ON recovery_requests(room_id, source_device_id) WHERE status = 'pending';
    CREATE UNIQUE INDEX IF NOT EXISTS one_room_recovery ON recovery_requests(room_id) WHERE status = 'pending';

    CREATE TABLE IF NOT EXISTS repair_links (
      link_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      initiator_id TEXT NOT NULL,
      source_device_id TEXT NOT NULL,
      secret_hash BLOB NOT NULL,
      expires_at TEXT NOT NULL,
      claimed_device_id TEXT,
      claimed_at TEXT,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(room_id, initiator_id) REFERENCES members(room_id, device_id) ON DELETE CASCADE,
      FOREIGN KEY(room_id, source_device_id) REFERENCES members(room_id, device_id) ON DELETE CASCADE
    );
  `);

  // One origin-wide browser endpoint can serve several independent rooms.
  // Keep device ownership and endpoint uniqueness inside each room; migrate old rows atomically.
  const pushSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'push_subscriptions'").get()?.sql ?? '';
  if (/UNIQUE\s*\(\s*endpoint\s*\)/i.test(pushSchema)) {
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE push_subscriptions_v2 (
        room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
        device_id TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
        PRIMARY KEY(room_id, device_id), UNIQUE(room_id, endpoint),
        FOREIGN KEY(room_id, device_id) REFERENCES members(room_id, device_id) ON DELETE CASCADE
      );
      INSERT INTO push_subscriptions_v2 SELECT * FROM push_subscriptions;
      DROP TABLE push_subscriptions;
      ALTER TABLE push_subscriptions_v2 RENAME TO push_subscriptions;
      COMMIT;`);
  }

  const eventsSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'mls_events'").get()?.sql ?? '';
  if (!eventsSchema.includes("'update'")) {
    db.exec(`BEGIN IMMEDIATE;
      ALTER TABLE mls_events RENAME TO mls_events_before_recovery;
      CREATE TABLE mls_events (
        room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
        event_seq INTEGER NOT NULL, event_id TEXT NOT NULL, sender_device_id TEXT NOT NULL,
        target_device_id TEXT NOT NULL, action TEXT NOT NULL CHECK(action IN ('add', 'remove', 'replace', 'update')),
        envelope TEXT NOT NULL, accepted_at TEXT NOT NULL,
        PRIMARY KEY(room_id, event_seq), UNIQUE(room_id, event_id)
      );
      INSERT INTO mls_events SELECT * FROM mls_events_before_recovery;
      DROP TABLE mls_events_before_recovery;
      COMMIT;`);
  }

  if (!hasColumn(db, 'rooms', 'next_receipt_seq')) {
    db.exec('ALTER TABLE rooms ADD COLUMN next_receipt_seq INTEGER NOT NULL DEFAULT 0');
  }
  if (!hasColumn(db, 'messages', 'count_unread')) {
    db.exec('ALTER TABLE messages ADD COLUMN count_unread INTEGER NOT NULL DEFAULT 1');
  }
  // Count ranges without opening ciphertext rows or probing readers per message.
  db.exec(`CREATE INDEX IF NOT EXISTS messages_unread_sender_seq
    ON messages(room_id, sender_device_id, server_seq) WHERE count_unread = 1`);
  if (!hasColumn(db, 'rooms', 'mls_welcome')) {
    db.exec('ALTER TABLE rooms ADD COLUMN mls_welcome TEXT');
  }
  if (!hasColumn(db, 'rooms', 'protocol')) {
    db.exec("ALTER TABLE rooms ADD COLUMN protocol TEXT NOT NULL DEFAULT 'legacy-v1'");
  }
  if (!hasColumn(db, 'rooms', 'message_count')) {
    db.exec('ALTER TABLE rooms ADD COLUMN message_count INTEGER NOT NULL DEFAULT 0');
  }
  if (!hasColumn(db, 'rooms', 'message_bytes')) {
    db.exec('ALTER TABLE rooms ADD COLUMN message_bytes INTEGER NOT NULL DEFAULT 0');
  }
  if (!hasColumn(db, 'rooms', 'next_mls_event_seq')) {
    db.exec('ALTER TABLE rooms ADD COLUMN next_mls_event_seq INTEGER NOT NULL DEFAULT 0');
  }
  db.exec(`UPDATE rooms SET
    message_count = (SELECT COUNT(*) FROM messages WHERE messages.room_id = rooms.room_id),
    message_bytes = (SELECT COALESCE(SUM(LENGTH(CAST(envelope AS BLOB))), 0) FROM messages WHERE messages.room_id = rooms.room_id)
    WHERE message_count = 0 AND message_bytes = 0`);
  if (!hasColumn(db, 'members', 'mls_key_package')) {
    db.exec('ALTER TABLE members ADD COLUMN mls_key_package TEXT');
  }
  if (!hasColumn(db, 'members', 'status')) {
    db.exec('PRAGMA foreign_keys = OFF');
    let migrationError;
    try {
      db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE members_v2 (
        room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
        device_id TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('creator', 'joiner')),
        encryption_jwk TEXT NOT NULL,
        signing_jwk TEXT NOT NULL,
        mls_key_package TEXT,
        join_proof TEXT,
        access_hash BLOB NOT NULL,
        device_name TEXT NOT NULL DEFAULT '已迁移设备',
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('pending', 'active', 'revoked')),
        added_by TEXT,
        join_seq INTEGER NOT NULL DEFAULT 0,
        join_receipt_seq INTEGER NOT NULL DEFAULT 0,
        last_seen_at TEXT,
        revoked_at TEXT,
        capabilities TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        PRIMARY KEY(room_id, device_id)
      );
      INSERT INTO members_v2(
        room_id, device_id, role, encryption_jwk, signing_jwk, mls_key_package, join_proof,
        access_hash, device_name, status, join_seq, join_receipt_seq, created_at
      )
      SELECT members.room_id, device_id, role, encryption_jwk, signing_jwk, mls_key_package, join_proof,
        rooms.access_hash, '已迁移设备', 'active', 0, 0, members.created_at
      FROM members JOIN rooms ON rooms.room_id = members.room_id;
      DROP TABLE members;
      ALTER TABLE members_v2 RENAME TO members;
      COMMIT;`);
    } catch (error) {
      migrationError = error;
    }
    try {
      if (db.isTransaction) db.exec('ROLLBACK');
      db.exec('PRAGMA foreign_keys = ON');
      if (db.prepare('PRAGMA foreign_keys').get().foreign_keys !== 1) throw new Error('FOREIGN_KEYS_DISABLED');
    } catch (error) {
      migrationError ??= error;
    }
    if (migrationError) {
      db.close();
      throw migrationError;
    }
  }
  const receiptsSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'receipts'").get()?.sql ?? '';
  if (!receiptsSchema.includes('UNIQUE(room_id, client_msg_id, receiver_id)')) {
    db.exec(`BEGIN IMMEDIATE;
      CREATE TABLE receipts_v2 (
        room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
        receipt_seq INTEGER NOT NULL,
        client_msg_id TEXT NOT NULL,
        message_seq INTEGER NOT NULL,
        receiver_id TEXT NOT NULL,
        receipt TEXT NOT NULL,
        accepted_at TEXT NOT NULL,
        PRIMARY KEY(room_id, receipt_seq),
        UNIQUE(room_id, client_msg_id, receiver_id)
      );
      INSERT INTO receipts_v2 SELECT * FROM receipts;
      DROP TABLE receipts;
      ALTER TABLE receipts_v2 RENAME TO receipts;
      COMMIT;`);
  }
  if (!hasColumn(db, 'blobs', 'expected_bytes')) {
    db.exec('ALTER TABLE blobs ADD COLUMN expected_bytes INTEGER NOT NULL DEFAULT 0');
  }
  if (!hasColumn(db, 'blobs', 'received_bytes')) {
    db.exec('ALTER TABLE blobs ADD COLUMN received_bytes INTEGER NOT NULL DEFAULT 0');
  }
  if (!hasColumn(db, 'blobs', 'updated_at')) {
    db.exec("ALTER TABLE blobs ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''");
  }
  db.exec("UPDATE blobs SET updated_at = created_at WHERE updated_at = ''");

  db.exec(`CREATE TABLE IF NOT EXISTS recovery_preparation (room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE, device_id TEXT NOT NULL, saved INTEGER NOT NULL, PRIMARY KEY(room_id,device_id));
    CREATE TABLE IF NOT EXISTS invitation_progress (room_id TEXT PRIMARY KEY REFERENCES rooms(room_id) ON DELETE CASCADE, stage TEXT NOT NULL, updated_at TEXT NOT NULL);`);
  for (const [table, column] of [['rooms', 'window_from_seq'], ['rooms', 'window_enabled'], ['members', 'send_watermark'], ['messages', 'window_message']]) {
    if (!hasColumn(db, table, column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`);
  }
  db.exec('CREATE INDEX IF NOT EXISTS window_message_eviction ON messages(room_id, window_message, server_seq)');
  // Build after the legacy members/receipts table rebuilds.
  db.exec(`CREATE INDEX IF NOT EXISTS members_access_hash ON members(access_hash);
    CREATE INDEX IF NOT EXISTS receipts_message ON receipts(room_id,message_seq);`);
  const jointRecovery = createJointRecovery(db, { roomState, getMember, messagesAfter });
  const chamberInvitations = createChamberInvitations(db);
  const personalDirectory = createPersonalDirectory(db, { getMember, chamberInvitations });
  const personalDevices = createPersonalDevices(db, { getMember, roomState, chamberInvitations, personalDirectory });
  if(!db.prepare('PRAGMA table_info(rooms)').all().some(column=>column.name==='new_invite_expiry'))db.exec('ALTER TABLE rooms ADD COLUMN new_invite_expiry INTEGER');
  const shortInvites = createShortInvites(db);
  const roomArchives = createRoomArchives(db, { maxTotalBytes: maxTotalStorageBytes,
    assertWriterActive(roomId, deviceId, role) {
      assertDeviceActive(roomId, deviceId);
      if (getMember(roomId, deviceId)?.role !== role) throw new Error('UNAUTHORIZED');
    } });
  const chamberHistory = createChamberHistory(db, { getMember, chamberInvitations });
  const chamberHistoryRecovery = createChamberHistoryRecovery(db, { getMember, chamberInvitations, personalDirectory });
  const chamberLifecycle = createChamberLifecycle(db, { getMember, roomState, chamberInvitations, personalDirectory });
  const cloudBackups = createCloudBackups(db, { authenticatedDevice });
  const feedback = createFeedbackStore(db);
  const adminData = createAdminData(db, { maxRoomStorageBytes, maxTotalStorageBytes, maxMessagesPerRoom, maxRoomMessageBytes, maxTotalMessageBytes });
  const spaceDirectories = createSpaceDirectories(db, { authenticatedDevice });
  const browserCatalogs = createSpaceDirectories(db, { authenticatedDevice }, true);
  const ownSpaceDirectory = createOwnSpaceDirectory(db, { authenticatedDevice, getMember });
  const ownDeviceAdmission = createOwnSpaceDirectory(db, { authenticatedDevice, getMember, admission:true });
  const browserAccess = createBrowserAccess({ db, getMember, assertDeviceActive: (roomId,deviceId) => {
    assertDeviceActive(roomId,deviceId);
    if(chamberInvitations.exists(roomId))throw new Error('PERSONAL_IDENTITY_REQUIRED');
  }, roomState });
  const unreadRows = `FROM messages
      JOIN members AS sender ON sender.room_id = messages.room_id AND sender.device_id = messages.sender_device_id
      WHERE messages.room_id = ?1 AND messages.server_seq > ?2 AND messages.count_unread = 1 AND sender.role <> ?3
      AND NOT EXISTS (
        SELECT 1 FROM unread_observers AS observer
        JOIN members AS reader ON reader.room_id = observer.room_id AND reader.device_id = observer.device_id
        WHERE observer.room_id = messages.room_id AND reader.role = ?3
          AND messages.server_seq > reader.join_seq AND messages.server_seq <= observer.read_seq
      )`;
  const statements = {
    chatLastSeen: db.prepare('SELECT role, last_seen_at FROM chat_presence WHERE room_id = ?'),
    recordChatPresence: db.prepare(`INSERT INTO chat_presence(room_id, role, last_seen_at)
      SELECT room_id, role, ? FROM members WHERE room_id = ? AND device_id = ? AND status = 'active'
      ON CONFLICT(room_id, role) DO UPDATE SET last_seen_at = excluded.last_seen_at
      WHERE excluded.last_seen_at > chat_presence.last_seen_at
        AND excluded.last_seen_at - chat_presence.last_seen_at >= ?`),
    insertRoom: db.prepare('INSERT INTO rooms(room_id, access_hash, created_at, protocol) VALUES (?, ?, ?, ?)'),
    insertMember: db.prepare(`INSERT INTO members(
      room_id, device_id, role, encryption_jwk, signing_jwk, mls_key_package, join_proof, access_hash,
      device_name, status, added_by, join_seq, join_receipt_seq, capabilities, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    room: db.prepare(`SELECT room_id, access_hash, new_invite_expiry, next_seq, next_receipt_seq, next_mls_event_seq,
      message_count, message_bytes, created_at, sealed_at, mls_welcome, protocol, mls_epoch_offset, window_from_seq, window_enabled
      FROM rooms WHERE room_id = ?`),
    members: db.prepare(`SELECT device_id, role, encryption_jwk, signing_jwk, mls_key_package, join_proof,
      device_name, status, added_by, join_seq, join_receipt_seq, last_seen_at, revoked_at, capabilities, created_at
      FROM members WHERE room_id = ? ORDER BY role, created_at, device_id`),
    member: db.prepare(`SELECT device_id, role, encryption_jwk, signing_jwk, mls_key_package, join_proof,
      device_name, status, added_by, join_seq, join_receipt_seq, last_seen_at, revoked_at, capabilities, created_at
      FROM members WHERE room_id = ? AND device_id = ?`),
    memberCount: db.prepare("SELECT COUNT(*) AS count FROM members WHERE room_id = ? AND status = 'active'"),
    memberCountForRole: db.prepare("SELECT COUNT(*) AS count FROM members WHERE room_id = ? AND role = ? AND status = 'active'"),
    memberReservationCountForRole: db.prepare("SELECT COUNT(*) AS count FROM members WHERE room_id = ? AND role = ? AND status IN ('pending', 'active')"),
    candidateHash: db.prepare('SELECT access_hash FROM members WHERE room_id = ? AND device_id = ?'),
    memberByToken: db.prepare("SELECT device_id FROM members WHERE room_id = ? AND access_hash = ? AND status = 'active'"),
    memberByIdAndToken: db.prepare("SELECT device_id FROM members WHERE room_id = ? AND device_id = ? AND access_hash = ? AND status = 'active'"),
    touchMember: db.prepare("UPDATE members SET last_seen_at = ? WHERE room_id = ? AND device_id = ? AND status = 'active'"),
    updateMemberCapabilities: db.prepare("UPDATE members SET capabilities = ? WHERE room_id = ? AND device_id = ? AND status = 'active'"),
    sealRoom: db.prepare('UPDATE rooms SET sealed_at = ? WHERE room_id = ?'),
    messageByClientId: db.prepare(`SELECT server_seq, sender_device_id, accepted_at, envelope FROM messages
      WHERE room_id = ? AND client_msg_id = ?`),
    messageBySeq: db.prepare(`SELECT server_seq, client_msg_id, sender_device_id, accepted_at, envelope FROM messages
      WHERE room_id = ? AND server_seq = ?`),
    nextSeq: db.prepare('UPDATE rooms SET next_seq = next_seq + 1 WHERE room_id = ? RETURNING next_seq'),
    incrementMessageUsage: db.prepare('UPDATE rooms SET message_count = message_count + 1, message_bytes = message_bytes + ? WHERE room_id = ?'),
    insertMessage: db.prepare(`INSERT INTO messages(
      room_id, server_seq, client_msg_id, sender_device_id, envelope, accepted_at, count_unread
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`),
    messagesAfter: db.prepare(`SELECT server_seq, envelope, accepted_at FROM messages
      WHERE room_id = ? AND server_seq > ? AND server_seq > ? ORDER BY server_seq LIMIT ?`),
    roomMessageUsage: db.prepare('SELECT message_count AS count, message_bytes AS bytes FROM rooms WHERE room_id = ?'),
    receiptByClientId: db.prepare(`SELECT receipt_seq, receipt, accepted_at FROM receipts
      WHERE room_id = ? AND client_msg_id = ? AND receiver_id = ?`),
    nextReceiptSeq: db.prepare(`UPDATE rooms SET next_receipt_seq = next_receipt_seq + 1
      WHERE room_id = ? RETURNING next_receipt_seq`),
    insertReceipt: db.prepare(`INSERT INTO receipts(
      room_id, receipt_seq, client_msg_id, message_seq, receiver_id, receipt, accepted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`),
    receiptsAfter: db.prepare(`SELECT receipt_seq, message_seq, receipt, accepted_at FROM receipts
      WHERE room_id = ? AND receipt_seq > ? AND receipt_seq > ? ORDER BY receipt_seq LIMIT ?`),
    insertBlob: db.prepare(`INSERT INTO blobs(
      room_id, blob_id, chunk_count, expected_bytes, received_bytes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, 0, ?, ?)`),
    blob: db.prepare(`SELECT room_id, blob_id, chunk_count, expected_bytes, received_bytes, completed, created_at, updated_at
      FROM blobs WHERE room_id = ? AND blob_id = ?`),
    roomBlobBytes: db.prepare('SELECT COALESCE(SUM(expected_bytes), 0) AS bytes FROM blobs WHERE room_id = ?'),
    totalBlobBytes: db.prepare(`SELECT
      (SELECT COALESCE(SUM(expected_bytes),0) FROM blobs) +
      (SELECT COALESCE(SUM(blob_bytes),0) FROM pending_room_cleanup) AS bytes`),
    incompleteBlobCount: db.prepare('SELECT COUNT(*) AS count FROM blobs WHERE room_id = ? AND completed = 0'),
    blobChunk: db.prepare(`SELECT byte_length FROM blob_chunks
      WHERE room_id = ? AND blob_id = ? AND chunk_index = ?`),
    blobChunks: db.prepare(`SELECT chunk_index, byte_length FROM blob_chunks
      WHERE room_id = ? AND blob_id = ? ORDER BY chunk_index`),
    insertBlobChunk: db.prepare(`INSERT INTO blob_chunks(
      room_id, blob_id, chunk_index, byte_length, created_at
    ) VALUES (?, ?, ?, ?, ?)`),
    refreshBlobBytes: db.prepare(`UPDATE blobs SET
      received_bytes = (SELECT COALESCE(SUM(byte_length), 0) FROM blob_chunks
        WHERE room_id = ? AND blob_id = ?),
      updated_at = ? WHERE room_id = ? AND blob_id = ?`),
    completeBlob: db.prepare('UPDATE blobs SET completed = 1, updated_at = ? WHERE room_id = ? AND blob_id = ?'),
    expiredBlobs: db.prepare('SELECT room_id, blob_id FROM blobs WHERE completed = 0 AND updated_at < ?'),
    orphanRooms: db.prepare(`SELECT rooms.room_id FROM rooms
      WHERE rooms.sealed_at IS NULL AND rooms.created_at < ?
      AND NOT EXISTS (SELECT 1 FROM chamber_rooms WHERE room_id = rooms.room_id)
      AND NOT EXISTS (SELECT 1 FROM recovery_backups WHERE room_id = rooms.room_id)
      AND NOT EXISTS (SELECT 1 FROM members m, json_each(COALESCE(NULLIF(m.capabilities,''),'[]')) c
        WHERE m.room_id=rooms.room_id AND c.value='room-archive-v2')
      AND (SELECT COUNT(*) FROM members WHERE members.room_id = rooms.room_id) = 1`),
    deleteBlob: db.prepare('DELETE FROM blobs WHERE room_id = ? AND blob_id = ?'),
    upsertPushSubscription: db.prepare(`INSERT INTO push_subscriptions(
      room_id, device_id, endpoint, p256dh, auth, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(room_id, device_id) DO UPDATE SET
      endpoint = excluded.endpoint,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      updated_at = excluded.updated_at`),
    pushSubscriptionsForRoom: db.prepare(`SELECT device_id, endpoint, p256dh, auth, updated_at
      FROM push_subscriptions WHERE room_id = ? AND device_id <> ? ORDER BY device_id`),
    pushSubscription: db.prepare('SELECT endpoint FROM push_subscriptions WHERE room_id = ? AND device_id = ?'),
    deletePushSubscription: db.prepare('DELETE FROM push_subscriptions WHERE room_id = ? AND device_id = ?'),
    deletePushSubscriptionByEndpoint: db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?'),
    unreadObserver: db.prepare('SELECT token_hash, read_seq FROM unread_observers WHERE room_id = ? AND device_id = ?'),
    upsertUnreadObserver: db.prepare(`INSERT INTO unread_observers(room_id, device_id, token_hash, read_seq)
      VALUES (?, ?, ?, ?) ON CONFLICT(room_id, device_id) DO UPDATE SET
      token_hash = excluded.token_hash, read_seq = MAX(unread_observers.read_seq, excluded.read_seq)`),
    // One SQLite snapshot: merge (join_seq, read_seq] first, then count only
    // uncovered ranges through the partial covering index. Revoked readers'
    // past reads still count; a late join never covers an earlier hole.
    unreadCount: db.prepare(`WITH read_ranges AS MATERIALIZED (
      SELECT reader.join_seq AS lower_seq, observer.read_seq AS upper_seq
      FROM unread_observers AS observer
      JOIN members AS reader ON reader.room_id = observer.room_id AND reader.device_id = observer.device_id
      WHERE observer.room_id = ?1 AND reader.role = ?3 AND observer.read_seq > reader.join_seq
    ), frontiers AS (
      SELECT lower_seq, COALESCE(MAX(upper_seq) OVER (
        ORDER BY lower_seq, upper_seq ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
      ), ?2) AS previous_upper FROM read_ranges
    ), gaps AS (
      SELECT MAX(?2, previous_upper) AS lower_seq, lower_seq AS upper_seq FROM frontiers
      WHERE lower_seq > MAX(?2, previous_upper)
      UNION ALL
      SELECT MAX(?2, COALESCE(MAX(upper_seq), ?2)), 9007199254740991 FROM read_ranges
    ) SELECT COALESCE(SUM((SELECT COUNT(*) FROM messages
      WHERE messages.room_id = ?1 AND messages.sender_device_id = sender.device_id
        AND messages.server_seq > gaps.lower_seq AND messages.server_seq <= gaps.upper_seq
        AND messages.count_unread = 1)), 0) AS count
      FROM members AS sender CROSS JOIN gaps WHERE sender.room_id = ?1 AND sender.role <> ?3`),
    unreadPositions: db.prepare(`SELECT messages.server_seq AS seq ${unreadRows} ORDER BY messages.server_seq LIMIT 64`),
    saveMlsWelcome: db.prepare('UPDATE rooms SET mls_welcome = ? WHERE room_id = ? AND mls_welcome IS NULL'),
    insertDeviceLink: db.prepare(`INSERT INTO device_links(
      link_id, room_id, authorizer_id, role, secret_hash, expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`),
    deviceLink: db.prepare(`SELECT link_id, room_id, authorizer_id, role, secret_hash, expires_at,
      claimed_device_id, created_at, claimed_at, used_at FROM device_links WHERE link_id = ?`),
    deviceLinksForRoom: db.prepare(`SELECT link_id, room_id, authorizer_id, role, expires_at,
      claimed_device_id, created_at, claimed_at, used_at FROM device_links
      WHERE room_id = ? AND authorizer_id = ? ORDER BY created_at DESC LIMIT 12`),
    expiredDeviceLinks: db.prepare(`SELECT link_id, room_id, authorizer_id, claimed_device_id FROM device_links
      WHERE used_at IS NULL AND expires_at <= ?`),
    deletePendingLinkedMember: db.prepare(`DELETE FROM members
      WHERE room_id = ? AND device_id = ? AND added_by = ? AND status = 'pending'`),
    deleteDeviceLink: db.prepare('DELETE FROM device_links WHERE link_id = ? AND used_at IS NULL'),
    claimDeviceLink: db.prepare(`UPDATE device_links SET claimed_device_id = ?, claimed_at = ?
      WHERE link_id = ? AND claimed_device_id IS NULL AND used_at IS NULL`),
    useDeviceLink: db.prepare('UPDATE device_links SET used_at = ? WHERE link_id = ? AND used_at IS NULL'),
    nextMlsEventSeq: db.prepare(`UPDATE rooms SET next_mls_event_seq = next_mls_event_seq + 1
      WHERE room_id = ? AND next_mls_event_seq = ? RETURNING next_mls_event_seq`),
    mlsEventById: db.prepare('SELECT event_seq, envelope, accepted_at FROM mls_events WHERE room_id = ? AND event_id = ?'),
    insertMlsEvent: db.prepare(`INSERT INTO mls_events(
      room_id, event_seq, event_id, sender_device_id, target_device_id, action, envelope, accepted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
    mlsEventsAfter: db.prepare(`SELECT event_seq, envelope, accepted_at FROM mls_events
      WHERE room_id = ? AND event_seq > ? ORDER BY event_seq`),
    activateMember: db.prepare(`UPDATE members SET status = 'active', join_seq = ?, join_receipt_seq = ?
      WHERE room_id = ? AND device_id = ? AND status = 'pending'`),
    revokeMember: db.prepare(`UPDATE members SET status = 'revoked', revoked_at = ?
      WHERE room_id = ? AND device_id = ? AND status = 'active'`),
  };

  const blobLocks = new Map();

  function withBlobLock(roomId, blobId, action) {
    const key = `${roomId}:${blobId}`;
    const previous = blobLocks.get(key) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(action);
    blobLocks.set(key, next);
    return next.finally(() => {
      if (blobLocks.get(key) === next) blobLocks.delete(key);
    });
  }

  function memberRow(row) {
    if (!row) return null;
    return {
      deviceId: row.device_id,
      role: row.role,
      encryptionKey: JSON.parse(row.encryption_jwk),
      signingKey: JSON.parse(row.signing_jwk),
      ...(row.mls_key_package ? { mlsKeyPackage: row.mls_key_package } : {}),
      joinProof: row.join_proof,
      deviceName: row.device_name,
      status: row.status,
      addedBy: row.added_by,
      joinSeq: row.join_seq,
      joinReceiptSeq: row.join_receipt_seq,
      lastSeenAt: row.last_seen_at,
      revokedAt: row.revoked_at,
      capabilities: JSON.parse(row.capabilities || '[]'),
      createdAt: row.created_at,
    };
  }

  function validToken(token) {
    return typeof token === 'string' && token.length >= 32 && token.length <= 512;
  }

  function authenticateInvite(roomId, token) {
    if (!validToken(token)) return false;
    const room = statements.room.get(roomId);
    if (!room || room.new_invite_expiry !== null && room.new_invite_expiry <= Date.now()) return false;
    const expected = Buffer.from(room.access_hash);
    const actual = hashToken(token);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  function authenticatedDevice(roomId, token, expectedDeviceId) {
    if (!validToken(token)) return null;
    const digest = hashToken(token);
    const row = expectedDeviceId
      ? statements.memberByIdAndToken.get(roomId, expectedDeviceId, digest)
      : statements.memberByToken.get(roomId, digest);
    if (!row || deviceRecoveryPending(roomId, row.device_id)) return null;
    statements.touchMember.run(nowIso(), roomId, row.device_id);
    return getMember(roomId, row.device_id);
  }

  // Keep one server-observed chat timestamp per participant, never a visit log.
  // Authentication timestamps also include background requests, so cannot seed it.
  function chatLastSeen(roomId) {
    const result = { creator: null, joiner: null };
    for (const row of statements.chatLastSeen.all(roomId)) result[row.role] = row.last_seen_at;
    return result;
  }

  function recordChatPresence(roomId, deviceId, minIntervalMs = 0) {
    if (deviceRecoveryPending(roomId, deviceId)) return;
    statements.recordChatPresence.run(Date.now(), roomId, deviceId, minIntervalMs);
  }

  function updateMemberCapabilities(roomId, deviceId, capabilities) {
    assertDeviceActive(roomId, deviceId);
    const normalized = [...new Set(capabilities)];
    if (statements.room.get(roomId)?.window_enabled && !normalized.includes('message-window-v1')) throw new Error('MESSAGE_WINDOW_UPGRADE_REQUIRED');
    const result = statements.updateMemberCapabilities.run(JSON.stringify(normalized), roomId, deviceId);
    if (result.changes !== 1) throw new Error('MEMBER_NOT_FOUND');
    return getMember(roomId, deviceId);
  }

  function authenticate(roomId, token) {
    return Boolean(authenticatedDevice(roomId, token) || authenticateInvite(roomId, token));
  }

  function deviceTokenHash(token, fallback) {
    if (token === undefined || token === null) return Buffer.from(fallback);
    if (!validToken(token)) throw new Error('INVALID_DEVICE_TOKEN');
    return hashToken(token);
  }

  function createRoom(creatorBundle, accessToken, inviteToken = accessToken, deviceName = '此设备', capabilities = [], personalBinding, requestedRoomId) {
    if (requestedRoomId !== undefined && (!personalBinding && !capabilities.includes('room-archive-v2') || typeof requestedRoomId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedRoomId))) throw new Error('INVALID_JSON');
    const roomId = requestedRoomId ?? randomUUID();
    const createdAt = nowIso();
    const protocol = creatorBundle.mlsKeyPackage ? 'mls-rfc9420' : 'legacy-v1';
    db.exec('BEGIN IMMEDIATE');
    try {
      const existing = statements.room.get(roomId);
      if (!existing && cloudBackups.cleanupPending(roomId)) throw new Error('STORAGE_QUOTA');
      if (existing) {
        const own = getMember(roomId, creatorBundle.deviceId);
        // A retry can recover the original response only with the exact public
        // identity, both capabilities and root certificate saved before POST.
        if ((!personalBinding && !capabilities.includes('room-archive-v2')) || !own || own.role !== 'creator' || own.status !== 'active' || own.addedBy ||
          canonicalStringify({deviceId:own.deviceId,encryptionKey:own.encryptionKey,signingKey:own.signingKey,mlsKeyPackage:own.mlsKeyPackage}) !== canonicalStringify(creatorBundle) ||
          !authenticatedDevice(roomId, accessToken, creatorBundle.deviceId) || !Buffer.from(existing.access_hash).equals(hashToken(inviteToken)) ||
          canonicalStringify(chamberInvitations.state(roomId)?.creatorBinding) !== canonicalStringify(personalBinding)) throw new Error('ROOM_CREATE_CONFLICT');
        db.exec('COMMIT');
        return {roomId, createdAt:existing.created_at, protocol:existing.protocol};
      }
      statements.insertRoom.run(roomId, hashToken(inviteToken), createdAt, protocol);
      statements.insertMember.run(
        roomId,
        creatorBundle.deviceId,
        'creator',
        JSON.stringify(creatorBundle.encryptionKey),
        JSON.stringify(creatorBundle.signingKey),
        creatorBundle.mlsKeyPackage ?? null,
        null,
        hashToken(accessToken),
        deviceName,
        'active',
        null,
        0,
        0,
        JSON.stringify(capabilities),
        createdAt,
      );
      if(!personalBinding&&capabilities.includes('room-archive-v2'))db.prepare('UPDATE rooms SET new_invite_expiry=? WHERE room_id=?').run(Date.now()+ROOM_LINK_TTL_MS,roomId);
      if (personalBinding) { chamberInvitations.register(roomId, personalBinding); personalDirectory.register(personalBinding.identity); }
      db.exec('COMMIT');
      return { roomId, createdAt, protocol };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function deletePendingRoom(roomId, proof, catalog) {
    const source = getMember(roomId, proof?.certificate?.sourceDeviceId);
    if (catalog?.value?.roomId !== roomId || !await verifyPendingDeletion(roomId, proof, catalog, source)) throw new Error('UNAUTHORIZED');
    db.exec('BEGIN IMMEDIATE');
    try {
      const current = getMember(roomId, source.deviceId), room = statements.room.get(roomId);
      if (!room || !current || current.status !== 'active' || canonicalStringify(current.signingKey) !== canonicalStringify(source.signingKey)) throw new Error('UNAUTHORIZED');
      if (room.sealed_at || statements.memberCount.get(roomId).count > 1) throw new Error('ROOM_SEALED');
      browserCatalogs.saveForMember(catalog.id, current, catalog.value);
      cloudBackups.enqueueRoomCleanup(roomId);
      db.prepare('DELETE FROM rooms WHERE room_id = ?').run(roomId);
      db.exec('COMMIT');
      return { deleted: true };
    } catch (cause) { db.exec('ROLLBACK'); throw cause; }
  }

  function deleteRoom(roomId, accessToken, catalog) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const room = statements.room.get(roomId);
      if (!room || !authenticatedDevice(roomId, accessToken)) throw new Error('UNAUTHORIZED');
      const { count } = statements.memberCount.get(roomId);
      if (count > 1 || room.sealed_at) throw new Error('ROOM_SEALED');
      // Commit the participant's opaque catalog tombstone while the room token
      // is still valid. Any revision conflict or failed deletion rolls both back.
      if (catalog !== undefined) {
        if (!catalog || Object.keys(catalog).sort().join(',') !== 'id,value' || catalog.value?.roomId !== roomId) throw new Error('INVALID_BACKUP');
        browserCatalogs.save(catalog.id, accessToken, catalog.value);
      }
      cloudBackups.enqueueRoomCleanup(roomId);
      const deleted = db.prepare('DELETE FROM rooms WHERE room_id = ?').run(roomId).changes > 0;
      db.exec('COMMIT');
      return { deleted };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function joinRoom(roomId, bundle, proof, accessToken, deviceName = '此设备', capabilities = [], chamber, inviteToken) {
    const createdAt = nowIso();
    db.exec('BEGIN IMMEDIATE');
    try {
      const room = statements.room.get(roomId);
      if (!room) throw new Error('ROOM_NOT_FOUND');
      if (room.protocol === 'mls-rfc9420' && !bundle.mlsKeyPackage) throw new Error('PROTOCOL_MISMATCH');
      const existing = statements.member.get(roomId, bundle.deviceId);
      if (existing) {
        const sameJoin = existing.role === 'joiner' &&
          existing.encryption_jwk === JSON.stringify(bundle.encryptionKey) &&
          existing.signing_jwk === JSON.stringify(bundle.signingKey) &&
          existing.mls_key_package === (bundle.mlsKeyPackage ?? null) &&
          existing.join_proof === proof;
        if (!sameJoin) throw new Error('ROOM_SEALED');
        // A public join tuple is not a device credential. Lost-response retries
        // must retain the original token and obey revocation/recovery fencing.
        assertDeviceActive(roomId, bundle.deviceId);
        if (!statements.memberByIdAndToken.get(roomId, bundle.deviceId, deviceTokenHash(accessToken, room.access_hash))) throw new Error('UNAUTHORIZED');
        db.exec('COMMIT');
        return roomState(roomId);
      }
      const { count } = statements.memberCount.get(roomId);
      if (count >= 2 || room.sealed_at) throw new Error('ROOM_SEALED');
      // The transaction is the admission point. A previously authenticated
      // HTTP request may have awaited its body while this capability changed.
      if ((inviteToken !== undefined || room.new_invite_expiry !== null) && !authenticateInvite(roomId, inviteToken)) throw new Error('UNAUTHORIZED');
      if (chamberInvitations.exists(roomId)) {
        chamberInvitations.consume(roomId, chamber?.secret, chamber?.code, { bundle, proof, binding: chamber?.binding }, chamber?.codeRevision);
        personalDirectory.register(chamber.binding.identity);
      }
      statements.insertMember.run(
        roomId,
        bundle.deviceId,
        'joiner',
        JSON.stringify(bundle.encryptionKey),
        JSON.stringify(bundle.signingKey),
        bundle.mlsKeyPackage ?? null,
        proof,
        deviceTokenHash(accessToken, room.access_hash),
        deviceName,
        'active',
        null,
        0,
        0,
        JSON.stringify(capabilities),
        createdAt,
      );
      statements.sealRoom.run(createdAt, roomId);
      db.exec('COMMIT');
      return roomState(roomId);
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function roomState(roomId) {
    const room = statements.room.get(roomId);
    if (!room) return null;
    return {
      roomId,
      chamber: chamberInvitations.state(roomId),
      chamberLifecycle: chamberInvitations.exists(roomId) ? chamberLifecycle.state(roomId) : null,
      recoveryPreparation: db.prepare('SELECT device_id AS deviceId, saved FROM recovery_preparation WHERE room_id=?').all(roomId),
      invitationProgress: db.prepare('SELECT stage, updated_at AS updatedAt FROM invitation_progress WHERE room_id=?').get(roomId) ?? null,
      nextSeq: room.next_seq,
      nextReceiptSeq: room.next_receipt_seq,
      messageWindow: { enabled: Boolean(room.window_enabled), fromSeq: room.window_from_seq, count: room.window_enabled ? room.next_seq - room.window_from_seq + 1 : 0 },
      nextMlsEventSeq: room.next_mls_event_seq,
      mlsEpochOffset: room.mls_epoch_offset ?? 0,
      createdAt: room.created_at,
      sealedAt: room.sealed_at,
      ...(room.new_invite_expiry === null ? {} : { invitationExpiresAt: new Date(room.new_invite_expiry).toISOString() }),
      protocol: room.protocol,
      mlsWelcome: room.mls_welcome ? JSON.parse(room.mls_welcome) : null,
      members: statements.members.all(roomId).map(memberRow),
      recoveryRequests: db.prepare("SELECT request FROM recovery_requests WHERE room_id = ? AND status = 'pending' AND expires_at > ?")
        .all(roomId, nowIso()).map((row) => JSON.parse(row.request)),
      mlsEvents: statements.mlsEventsAfter.all(roomId, 0).map((event) => ({
        eventSeq: event.event_seq,
        event: JSON.parse(event.envelope),
        acceptedAt: event.accepted_at,
      })),
    };
  }

  function saveMlsWelcome(roomId, envelope) {
    assertDeviceActive(roomId, envelope.senderId);
    const room = statements.room.get(roomId);
    if (!room) throw new Error('ROOM_NOT_FOUND');
    const serialized = JSON.stringify(envelope);
    if (room.mls_welcome) {
      if (room.mls_welcome !== serialized) throw new Error('MLS_WELCOME_CONFLICT');
      return roomState(roomId);
    }
    statements.saveMlsWelcome.run(serialized, roomId);
    return roomState(roomId);
  }

  function publicDeviceLink(row) {
    if (!row) return null;
    return {
      linkId: row.link_id,
      roomId: row.room_id,
      authorizerId: row.authorizer_id,
      role: row.role,
      expiresAt: row.expires_at,
      claimedDeviceId: row.claimed_device_id,
      createdAt: row.created_at,
      claimedAt: row.claimed_at,
      usedAt: row.used_at,
    };
  }

  function verifyDeviceLinkSecret(row, secret) {
    if (!row || !validToken(secret)) return false;
    const expected = Buffer.from(row.secret_hash);
    const actual = hashToken(secret);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  function createDeviceLink(roomId, authorizerId, linkId, secret, expiresAt) {
    if (chamberInvitations.exists(roomId)) throw new Error('PERSONAL_IDENTITY_REQUIRED');
    cleanupExpiredRecoveryRequests();
    cleanupExpiredDeviceLinks(nowIso());
    cleanupExpiredRepairLinks();
    const room = statements.room.get(roomId);
    const authorizer = getMember(roomId, authorizerId);
    if (!room || room.protocol !== 'mls-rfc9420') throw new Error('PROTOCOL_MISMATCH');
    assertDeviceActive(roomId, authorizerId);
    if (statements.memberReservationCountForRole.get(roomId, authorizer.role).count >= 3) throw new Error('DEVICE_LIMIT');
    const expires = Date.parse(expiresAt);
    if (!Number.isFinite(expires) || expires <= Date.now() || expires > Date.now() + 15 * 60_000) {
      throw new Error('INVALID_DEVICE_LINK');
    }
    statements.insertDeviceLink.run(linkId, roomId, authorizerId, authorizer.role, hashToken(secret), expiresAt, nowIso());
    return publicDeviceLink(statements.deviceLink.get(linkId));
  }

  function matchesClaimedCandidate(roomId, bundle, token, member) {
    if (!member || member.status !== 'pending' || !validToken(token)) return false;
    const hash = statements.candidateHash.get(roomId, bundle.deviceId)?.access_hash;
    return hash && hash.length === 32 && timingSafeEqual(hash, hashToken(token)) &&
      canonicalStringify({ deviceId: member.deviceId, encryptionKey: member.encryptionKey,
        signingKey: member.signingKey, mlsKeyPackage: member.mlsKeyPackage }) === canonicalStringify(bundle);
  }

  function claimDeviceLink(linkId, secret, bundle, accessToken, deviceName, capabilities = [], candidateProof) {
    cleanupExpiredRecoveryRequests();
    cleanupExpiredDeviceLinks(nowIso());
    cleanupExpiredRepairLinks();
    db.exec('BEGIN IMMEDIATE');
    try {
      const link = statements.deviceLink.get(linkId);
      if (link && chamberInvitations.exists(link.room_id)) throw new Error('PERSONAL_IDENTITY_REQUIRED');
      if (!verifyDeviceLinkSecret(link, secret) || link.used_at || Date.parse(link.expires_at) <= Date.now()) {
        throw new Error('INVALID_DEVICE_LINK');
      }
      assertDeviceActive(link.room_id, link.authorizer_id);
      if (link.claimed_device_id) {
        if (link.claimed_device_id !== bundle.deviceId) throw new Error('DEVICE_LINK_CLAIMED');
        const existing = getMember(link.room_id, bundle.deviceId);
        if ((existing?.joinProof ?? undefined) !== candidateProof ||
            !matchesClaimedCandidate(link.room_id, bundle, accessToken, existing)) throw new Error('DEVICE_LINK_CLAIMED');
        db.exec('COMMIT');
        return { link: publicDeviceLink(link), state: roomState(link.room_id) };
      }
      if (statements.memberReservationCountForRole.get(link.room_id, link.role).count >= 3) throw new Error('DEVICE_LIMIT');
      if (statements.member.get(link.room_id, bundle.deviceId)) throw new Error('DEVICE_LINK_CLAIMED');
      if (!bundle.mlsKeyPackage) throw new Error('PROTOCOL_MISMATCH');
      const createdAt = nowIso();
      statements.insertMember.run(
        link.room_id,
        bundle.deviceId,
        link.role,
        JSON.stringify(bundle.encryptionKey),
        JSON.stringify(bundle.signingKey),
        bundle.mlsKeyPackage ?? null,
        candidateProof ?? null,
        hashToken(accessToken),
        deviceName,
        'pending',
        link.authorizer_id,
        0,
        0,
        JSON.stringify(capabilities),
        createdAt,
      );
      if (statements.claimDeviceLink.run(bundle.deviceId, createdAt, linkId).changes !== 1) {
        throw new Error('DEVICE_LINK_CLAIMED');
      }
      db.exec('COMMIT');
      return { link: publicDeviceLink(statements.deviceLink.get(linkId)), state: roomState(link.room_id) };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function deviceLinkStatus(linkId, secret) {
    const link = statements.deviceLink.get(linkId);
    if (link && chamberInvitations.exists(link.room_id)) throw new Error('PERSONAL_IDENTITY_REQUIRED');
    if (!verifyDeviceLinkSecret(link, secret)) throw new Error('INVALID_DEVICE_LINK');
    if (!link.used_at) assertDeviceActive(link.room_id, link.authorizer_id);
    return { link: publicDeviceLink(link), state: roomState(link.room_id) };
  }

  function deviceLinksForRoom(roomId, authorizerId) {
    cleanupExpiredDeviceLinks(nowIso());
    return statements.deviceLinksForRoom.all(roomId, authorizerId).map(publicDeviceLink);
  }

  if (!db.prepare('PRAGMA table_info(repair_links)').all().some(column=>column.name==='candidate_proof')) db.exec('ALTER TABLE repair_links ADD COLUMN candidate_proof TEXT');

  function publicRepairLink(row) {
    if (!row) return null;
    return { linkId: row.link_id, roomId: row.room_id, initiatorId: row.initiator_id, sourceDeviceId: row.source_device_id,
      expiresAt: row.expires_at, claimedDeviceId: row.claimed_device_id, createdAt: row.created_at,
      claimedAt: row.claimed_at, usedAt: row.used_at, ...(row.candidate_proof?{candidateProof:row.candidate_proof}:{}) };
  }

  function createRepairLink(roomId, initiatorId, sourceDeviceId, linkId, secret, expiresAt) {
    if (chamberInvitations.exists(roomId)) throw new Error('PERSONAL_IDENTITY_REQUIRED');
    cleanupExpiredRepairLinks(nowIso());
    const room = statements.room.get(roomId);
    const initiator = getMember(roomId, initiatorId);
    const source = getMember(roomId, sourceDeviceId);
    if (!room || room.protocol !== 'mls-rfc9420' || !initiator || !source || source.status !== 'active' || sourceDeviceId === initiatorId) throw new Error('INVALID_REPAIR_LINK');
    assertDeviceActive(roomId, initiatorId);
    const modern = initiator.capabilities?.includes('room-archive-v2');
    const expires = Date.parse(expiresAt);
    if (!Number.isFinite(expires) || expires <= Date.now() || expires > Date.now() + (modern ? ROOM_LINK_TTL_MS : 15 * 60_000)) throw new Error('INVALID_REPAIR_LINK');
    db.exec('BEGIN IMMEDIATE');
    try {
      // One outstanding automatic replacement per initiator. A regenerated link
      // invalidates an abandoned claim without touching the still-active source.
      if (modern) for (const old of db.prepare('SELECT * FROM repair_links WHERE room_id=? AND initiator_id=? AND used_at IS NULL').all(roomId,initiatorId)) {
        if (old.claimed_device_id) statements.deletePendingLinkedMember.run(roomId,old.claimed_device_id,initiatorId);
        db.prepare('DELETE FROM repair_links WHERE link_id=?').run(old.link_id);
      }
      if (statements.memberReservationCountForRole.get(roomId, source.role).count >= (modern ? 4 : 3)) throw new Error('DEVICE_LIMIT');
      db.prepare(`INSERT INTO repair_links(link_id, room_id, initiator_id, source_device_id, secret_hash, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(linkId, roomId, initiatorId, sourceDeviceId, hashToken(secret), expiresAt, nowIso());
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
    return publicRepairLink(db.prepare('SELECT * FROM repair_links WHERE link_id = ?').get(linkId));
  }

  function repairLinkRow(linkId) { return db.prepare('SELECT * FROM repair_links WHERE link_id = ?').get(linkId); }
  function claimRepairLink(linkId, secret, bundle, accessToken, deviceName, capabilities = [], candidateProof) {
    if (!validToken(accessToken)) throw new Error('INVALID_REPAIR_LINK');
    cleanupExpiredRepairLinks(nowIso());
    db.exec('BEGIN IMMEDIATE');
    try {
      const link = repairLinkRow(linkId);
      if (link && chamberInvitations.exists(link.room_id)) throw new Error('PERSONAL_IDENTITY_REQUIRED');
      if (!link || !validToken(secret) || !timingSafeEqual(Buffer.from(link.secret_hash), hashToken(secret)) || link.used_at || Date.parse(link.expires_at) <= Date.now()) throw new Error('INVALID_REPAIR_LINK');
      assertDeviceActive(link.room_id, link.initiator_id);
      const source = getMember(link.room_id, link.source_device_id);
      if (!source || source.status !== 'active') throw new Error('REPAIR_SOURCE_UNAVAILABLE');
      if (link.claimed_device_id) {
        if (link.claimed_device_id !== bundle.deviceId || (link.candidate_proof ?? undefined) !== candidateProof ||
            !matchesClaimedCandidate(link.room_id, bundle, accessToken, getMember(link.room_id, bundle.deviceId))) {
          throw new Error('REPAIR_LINK_CLAIMED');
        }
        db.exec('COMMIT');
        return { link: publicRepairLink(link), state: roomState(link.room_id) };
      }
      if (statements.memberReservationCountForRole.get(link.room_id, source.role).count >= (getMember(link.room_id,link.initiator_id)?.capabilities?.includes('room-archive-v2') ? 4 : 3) || statements.member.get(link.room_id, bundle.deviceId)) throw new Error('DEVICE_LIMIT');
      if (!bundle.mlsKeyPackage) throw new Error('PROTOCOL_MISMATCH');
      const createdAt = nowIso();
      statements.insertMember.run(link.room_id, bundle.deviceId, source.role, JSON.stringify(bundle.encryptionKey), JSON.stringify(bundle.signingKey), bundle.mlsKeyPackage, null, hashToken(accessToken), deviceName, 'pending', link.initiator_id, 0, 0, JSON.stringify(capabilities), createdAt);
      const changed = db.prepare('UPDATE repair_links SET claimed_device_id = ?, claimed_at = ?, candidate_proof = ? WHERE link_id = ? AND claimed_device_id IS NULL AND used_at IS NULL').run(bundle.deviceId, createdAt, candidateProof??null, linkId).changes;
      if (changed !== 1) throw new Error('REPAIR_LINK_CLAIMED');
      db.exec('COMMIT');
      return { link: publicRepairLink(repairLinkRow(linkId)), state: roomState(link.room_id) };
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  function repairLinkStatus(linkId, secret) {
    const link = repairLinkRow(linkId);
    if (link && chamberInvitations.exists(link.room_id)) throw new Error('PERSONAL_IDENTITY_REQUIRED');
    if (!link || !validToken(secret) || !timingSafeEqual(Buffer.from(link.secret_hash), hashToken(secret))) throw new Error('INVALID_REPAIR_LINK');
    if (!link.used_at) assertDeviceActive(link.room_id, link.initiator_id);
    return { link: publicRepairLink(link), state: roomState(link.room_id) };
  }

  function cleanupExpiredRepairLinks(cutoffIso = nowIso()) {
    const isExpired = 'used_at IS NULL AND expires_at <= ?';
    if (!db.prepare(`SELECT 1 FROM repair_links WHERE ${isExpired} LIMIT 1`).get(cutoffIso)) return 0;
    db.exec('BEGIN IMMEDIATE');
    try {
      const rows = db.prepare(`SELECT room_id, claimed_device_id, initiator_id FROM repair_links WHERE ${isExpired}`).all(cutoffIso);
      for (const row of rows) {
        if (row.claimed_device_id) statements.deletePendingLinkedMember.run(row.room_id, row.claimed_device_id, row.initiator_id);
      }
      const removed = db.prepare(`DELETE FROM repair_links WHERE ${isExpired}`).run(cutoffIso).changes;
      db.exec('COMMIT');
      return removed;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function cleanupExpiredDeviceLinks(cutoffIso = nowIso()) {
    const expired = statements.expiredDeviceLinks.all(cutoffIso);
    if (expired.length === 0) return 0;
    db.exec('BEGIN IMMEDIATE');
    try {
      let removed = 0;
      for (const link of expired) {
        if (link.claimed_device_id) {
          statements.deletePendingLinkedMember.run(
            link.room_id,
            link.claimed_device_id,
            link.authorizer_id,
          );
        }
        removed += statements.deleteDeviceLink.run(link.link_id).changes;
      }
      db.exec('COMMIT');
      return removed;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function saveMlsEvent(roomId, envelope) {
    db.exec('BEGIN IMMEDIATE');
    try {
      assertDeviceActive(roomId, envelope.senderId);
      const duplicate = statements.mlsEventById.get(roomId, envelope.eventId);
      if (duplicate) {
        if (duplicate.envelope !== JSON.stringify(envelope)) throw new Error('MLS_EVENT_CONFLICT');
        db.exec('COMMIT');
        return {
          eventSeq: duplicate.event_seq,
          event: JSON.parse(duplicate.envelope),
          acceptedAt: duplicate.accepted_at,
          duplicate: true,
        };
      }
      const room = statements.room.get(roomId);
      const sender = getMember(roomId, envelope.senderId);
      const target = getMember(roomId, envelope.targetId);
      if (!room || room.protocol !== 'mls-rfc9420') throw new Error('PROTOCOL_MISMATCH');
      if (!sender || sender.status !== 'active' || deviceRecoveryPending(roomId, sender.deviceId)) throw new Error('UNAUTHORIZED');
      if (envelope.previousEventSeq !== room.next_mls_event_seq) throw new Error('MLS_EVENT_STALE');
      if (room.window_enabled || envelope.action === 'update') {
        const boundary = envelope.retention;
        if (!validRetentionBoundary(boundary) || boundary.afterSeq !== room.next_seq ||
          boundary.fromSeq !== (room.window_enabled ? room.window_from_seq : room.next_seq + 1)) throw new Error('MLS_EVENT_STALE');
        const controls = db.prepare('SELECT server_seq FROM messages WHERE room_id = ? AND server_seq >= ? AND window_message = 0 ORDER BY server_seq')
          .all(roomId, boundary.fromSeq).map(row => row.server_seq);
        if (canonicalStringify(controls) !== canonicalStringify(boundary.controls)) throw new Error('INVALID_MLS_EVENT');
        if (statements.members.all(roomId).map(memberRow).some(member => member.status === 'active' && !member.capabilities.includes('message-window-v1'))) throw new Error('MESSAGE_WINDOW_UPGRADE_REQUIRED');
      } else if (envelope.retention !== undefined) throw new Error('INVALID_MLS_EVENT');
      let pendingRepairLinkId = null;
      if (envelope.action === 'add') {
        if (!target || target.status !== 'pending' || !envelope.target) {
          throw new Error('INVALID_MLS_EVENT');
        }
        const browserRequest = db.prepare('SELECT 1 FROM space_access_requests WHERE room_id=? AND target_id=?').get(roomId, target.deviceId);
        const personalRequest = db.prepare('SELECT 1 FROM chamber_device_requests WHERE room_id=? AND target_id=?').get(roomId, target.deviceId);
        if (personalRequest || envelope.personalAccess) personalDevices.assertCommit(roomId, envelope, sender, target);
        else if (browserRequest || envelope.browserAccess) browserAccess.assertCommit(roomId, envelope, sender, target);
        else if (target.addedBy !== sender.deviceId || target.role !== sender.role) throw new Error('INVALID_MLS_EVENT');
        const expected = canonicalStringify({
          deviceId: target.deviceId,
          encryptionKey: target.encryptionKey,
          signingKey: target.signingKey,
          mlsKeyPackage: target.mlsKeyPackage,
          role: target.role,
          joinProof: target.joinProof,
          deviceName: target.deviceName,
          status: target.status,
          addedBy: target.addedBy,
          joinSeq: target.joinSeq,
          joinReceiptSeq: target.joinReceiptSeq,
          lastSeenAt: target.lastSeenAt,
          revokedAt: target.revokedAt,
          capabilities: target.capabilities,
          createdAt: target.createdAt,
        });
        if (canonicalStringify(envelope.target) !== expected || !envelope.welcome) throw new Error('INVALID_MLS_EVENT');
        if (room.window_enabled && !target.capabilities.includes('message-window-v1')) throw new Error('MESSAGE_WINDOW_UPGRADE_REQUIRED');
        if (statements.memberCountForRole.get(roomId, target.role).count >= 3) throw new Error('DEVICE_LIMIT');
      } else if (envelope.action === 'replace') {
        const pendingRecovery = db.prepare("SELECT * FROM recovery_requests WHERE room_id = ? AND request_id = ? AND status = 'pending' AND expires_at > ?")
          .get(roomId, envelope.recoveryRequest?.requestId ?? '', nowIso());
        const repair = envelope.repairRequest;
        const pendingRepair = repair ? db.prepare("SELECT * FROM repair_links WHERE room_id = ? AND claimed_device_id = ? AND used_at IS NULL AND expires_at > ?")
          .get(roomId, envelope.targetId, nowIso()) : null;
        pendingRepairLinkId = pendingRepair?.link_id ?? null;
        const source = getMember(roomId, envelope.replacedDeviceId);
        const validRecovery = pendingRecovery && !repair && pendingRecovery.source_device_id === source?.deviceId && source.status === 'active' &&
          pendingRecovery.replacement_device_id === target?.deviceId && target.status === 'pending' && target.role === source.role && target.addedBy === source.deviceId && source.deviceId !== sender.deviceId &&
          canonicalStringify(JSON.parse(pendingRecovery.request)) === canonicalStringify(envelope.recoveryRequest);
        const validRepair = pendingRepair && repair && repair.initiatorDeviceId === sender.deviceId && pendingRepair.initiator_id === sender.deviceId &&
          pendingRepair.source_device_id === source?.deviceId && source.status === 'active' && target?.status === 'pending' && target.role === source.role && target.addedBy === sender.deviceId &&
          canonicalStringify(JSON.parse(JSON.stringify(repair.replacement))) === canonicalStringify({ deviceId: target?.deviceId, encryptionKey: target?.encryptionKey, signingKey: target?.signingKey, mlsKeyPackage: target?.mlsKeyPackage }) &&
          timingSafeEqual(Buffer.from(pendingRepair.secret_hash), Buffer.from(repair.tokenHash, 'base64url'));
        if (room.window_enabled && !target?.capabilities.includes('message-window-v1')) throw new Error('MESSAGE_WINDOW_UPGRADE_REQUIRED');
        if ((!validRecovery && !validRepair) || canonicalStringify(target) !== canonicalStringify(envelope.target) || !envelope.welcome) {
          throw new Error('INVALID_RECOVERY_REQUEST');
        }
        if (!validRepair && statements.members.all(roomId).map(memberRow).some((member) =>
          member.status === 'active' && member.deviceId !== source.deviceId && !member.capabilities.includes('recovery-replace-v1'))) {
          throw new Error('RECOVERY_REQUIRES_UPGRADE');
        }
      } else if (envelope.action === 'update') {
        if (envelope.targetId !== sender.deviceId || envelope.target || envelope.welcome) throw new Error('INVALID_MLS_EVENT');
      } else {
        if (
          !target || target.status !== 'active' || target.deviceId === sender.deviceId ||
          target.role !== sender.role || envelope.target || envelope.welcome
        ) {
          throw new Error('INVALID_MLS_EVENT');
        }
        if (statements.memberCountForRole.get(roomId, target.role).count <= 1) throw new Error('LAST_ROLE_DEVICE');
      }
      const advanced = statements.nextMlsEventSeq.get(roomId, envelope.previousEventSeq);
      if (!advanced) throw new Error('MLS_EVENT_STALE');
      const acceptedAt = nowIso();
      statements.insertMlsEvent.run(
        roomId,
        advanced.next_mls_event_seq,
        envelope.eventId,
        envelope.senderId,
        envelope.targetId,
        envelope.action,
        JSON.stringify(envelope),
        acceptedAt,
      );
      if (envelope.action === 'add' || envelope.action === 'replace') {
        if (statements.activateMember.run(room.next_seq, room.next_receipt_seq, roomId, envelope.targetId).changes !== 1) {
          throw new Error('INVALID_MLS_EVENT');
        }
        browserAccess.complete(roomId, envelope);
        if (envelope.action === 'replace') {
          if (statements.revokeMember.run(acceptedAt, roomId, envelope.replacedDeviceId).changes !== 1) throw new Error('INVALID_RECOVERY_REQUEST');
          statements.deletePushSubscription.run(roomId, envelope.replacedDeviceId);
          if (envelope.recoveryRequest) db.prepare("UPDATE recovery_requests SET status = 'completed' WHERE room_id = ? AND request_id = ?").run(roomId, envelope.recoveryRequest.requestId);
          if (envelope.repairRequest && pendingRepairLinkId) db.prepare("UPDATE repair_links SET used_at = ? WHERE link_id = ? AND used_at IS NULL").run(acceptedAt, pendingRepairLinkId);
        }
        const link = db.prepare('SELECT link_id FROM device_links WHERE room_id = ? AND claimed_device_id = ? AND used_at IS NULL')
          .get(roomId, envelope.targetId);
        if (link) statements.useDeviceLink.run(acceptedAt, link.link_id);
      } else if (envelope.action === 'remove') {
        if (statements.revokeMember.run(acceptedAt, roomId, envelope.targetId).changes !== 1) {
          throw new Error('INVALID_MLS_EVENT');
        }
        statements.deletePushSubscription.run(roomId, envelope.targetId);
      }
      if (envelope.retention) {
        db.prepare('UPDATE rooms SET window_enabled = 1, window_from_seq = ? WHERE room_id = ?').run(room.next_seq + 1, roomId);
        // A bounded chain makes indefinite-offline devices explicitly repair instead
        // of silently trusting a server-provided new membership checkpoint.
        const events = db.prepare('SELECT event_seq, envelope, LENGTH(CAST(envelope AS BLOB)) AS bytes FROM mls_events WHERE room_id = ? ORDER BY event_seq DESC').all(roomId);
        if (events[0].bytes > maxWindowEventBytes) throw new Error('MESSAGE_QUOTA');
        let keptBytes = 0;
        const expired = events.find((event, index) => { keptBytes += event.bytes; return index >= maxWindowEvents || keptBytes > maxWindowEventBytes; });
        if (expired) {
          const last = JSON.parse(expired.envelope).retention;
          if (last) evictWindowBefore(roomId, last.afterSeq + 1);
          db.prepare('DELETE FROM mls_events WHERE room_id = ? AND event_seq <= ?').run(roomId, expired.event_seq);
        }
      }
      db.exec('COMMIT');
      return { eventSeq: advanced.next_mls_event_seq, event: envelope, acceptedAt, duplicate: false };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function mlsEventsAfter(roomId, afterEventSeq) {
    return statements.mlsEventsAfter.all(roomId, afterEventSeq).map((event) => ({
      eventSeq: event.event_seq,
      event: JSON.parse(event.envelope),
      acceptedAt: event.accepted_at,
    }));
  }

  function deviceRecoveryPending(roomId, deviceId) {
    return Boolean(db.prepare("SELECT 1 FROM recovery_requests WHERE room_id = ? AND source_device_id = ? AND status = 'pending' AND expires_at > ?")
      .get(roomId, deviceId, nowIso()));
  }

  function assertDeviceActive(roomId, deviceId) {
    if (!deviceId || getMember(roomId, deviceId)?.status !== 'active' || deviceRecoveryPending(roomId, deviceId)) {
      throw new Error('UNAUTHORIZED');
    }
  }

  function cleanupExpiredRecoveryRequests() {
    const expired = db.prepare("SELECT room_id, request_id, source_device_id, replacement_device_id FROM recovery_requests WHERE status = 'pending' AND expires_at <= ?").all(nowIso());
    if (!expired.length) return;
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const row of expired) {
        statements.deletePendingLinkedMember.run(row.room_id, row.replacement_device_id, row.source_device_id);
        db.prepare("UPDATE recovery_requests SET status = 'expired' WHERE room_id = ? AND request_id = ?").run(row.room_id, row.request_id);
      }
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  // Called only after the HTTP boundary verifies the old identity's signature.
  // The signed request binds the fresh identity, token hash, expiry, and room.
  function createRecoveryRequest(roomId, request, accessToken, deviceName, capabilities) {
    if(chamberInvitations.exists(roomId))throw new Error('PERSONAL_IDENTITY_REQUIRED');
    cleanupExpiredRecoveryRequests();
    if (!validToken(accessToken) || hashToken(accessToken).toString('base64url') !== request.tokenHash) throw new Error('INVALID_RECOVERY_REQUEST');
    const serialized = canonicalStringify(request);
    const previous = db.prepare('SELECT * FROM recovery_requests WHERE room_id = ? AND request_id = ?').get(roomId, request.requestId);
    if (previous) {
      if (previous.request !== serialized || previous.status === 'expired') throw new Error('INVALID_RECOVERY_REQUEST');
      if (previous.status === 'completed' && !authenticatedDevice(roomId, accessToken, previous.replacement_device_id)) throw new Error('UNAUTHORIZED');
      return roomState(roomId);
    }
    const expires = Date.parse(request.expiresAt);
    if (!isCanonicalUtcTimestamp(request.expiresAt) || expires <= Date.now() || expires > Date.now() + 15 * 60_000) throw new Error('INVALID_RECOVERY_REQUEST');
    db.exec('BEGIN IMMEDIATE');
    try {
      const room = statements.room.get(roomId);
      const source = getMember(roomId, request.sourceDeviceId);
      if (!room || room.protocol !== 'mls-rfc9420' || !room.mls_welcome || !source || source.status !== 'active') throw new Error('INVALID_RECOVERY_REQUEST');
      if (db.prepare("SELECT 1 FROM recovery_requests WHERE room_id = ? AND status = 'pending'").get(roomId)) throw new Error('RECOVERY_ALREADY_PENDING');
      const helpers = statements.members.all(roomId).map(memberRow).filter((member) => member.status === 'active' && member.deviceId !== source.deviceId);
      if (!helpers.length || helpers.some((member) => !member.capabilities.includes('recovery-replace-v1')) || !capabilities.includes('recovery-replace-v1')) {
        throw new Error('RECOVERY_REQUIRES_UPGRADE');
      }
      if (statements.member.get(roomId, request.replacement.deviceId)) throw new Error('INVALID_RECOVERY_REQUEST');
      const createdAt = nowIso();
      const bundle = request.replacement;
      statements.insertMember.run(roomId, bundle.deviceId, source.role, JSON.stringify(bundle.encryptionKey),
        JSON.stringify(bundle.signingKey), bundle.mlsKeyPackage, null, hashToken(accessToken), deviceName,
        'pending', source.deviceId, 0, 0, JSON.stringify(capabilities), createdAt);
      db.prepare(`INSERT INTO recovery_requests(room_id, request_id, source_device_id, replacement_device_id,
        token_hash, request, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(roomId, request.requestId, source.deviceId, bundle.deviceId, hashToken(accessToken), serialized, request.expiresAt, createdAt);
      db.exec('COMMIT');
      return roomState(roomId);
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  function recoveryStatus(roomId, requestId, token) {
    cleanupExpiredRecoveryRequests();
    const row = db.prepare('SELECT * FROM recovery_requests WHERE room_id = ? AND request_id = ?').get(roomId, requestId);
    if (!row || !validToken(token)) throw new Error('UNAUTHORIZED');
    const digest = hashToken(token);
    if (!timingSafeEqual(Buffer.from(row.token_hash), digest)) throw new Error('UNAUTHORIZED');
    if (row.status === 'expired') throw new Error('RECOVERY_EXPIRED');
    if (row.status === 'completed' && !authenticatedDevice(roomId, token, row.replacement_device_id)) throw new Error('UNAUTHORIZED');
    return roomState(roomId);
  }

  function getMember(roomId, deviceId) {
    return memberRow(statements.member.get(roomId, deviceId));
  }

  function getMessage(roomId, seq) {
    const row = statements.messageBySeq.get(roomId, seq);
    if (!row) return null;
    return {
      seq: row.server_seq,
      clientMsgId: row.client_msg_id,
      senderId: row.sender_device_id,
      acceptedAt: row.accepted_at,
      envelope: JSON.parse(row.envelope),
    };
  }

  function getMessageByClientId(roomId, clientMsgId) {
    const row = statements.messageByClientId.get(roomId, clientMsgId);
    if (!row) return null;
    return {
      seq: row.server_seq,
      senderId: row.sender_device_id,
      acceptedAt: row.accepted_at,
      envelope: JSON.parse(row.envelope),
    };
  }

  function savePushSubscription(roomId, deviceId, subscription) {
    if (getMember(roomId, deviceId)?.status !== 'active') throw new Error('MEMBER_NOT_FOUND');
    assertDeviceActive(roomId, deviceId);
    const now = nowIso();
    statements.upsertPushSubscription.run(
      roomId,
      deviceId,
      subscription.endpoint,
      subscription.keys.p256dh,
      subscription.keys.auth,
      now,
      now,
    );
    return { stored: true, updatedAt: now };
  }

  function pushSubscriptionsForRoom(roomId, excludeDeviceId) {
    return statements.pushSubscriptionsForRoom.all(roomId, excludeDeviceId).map((row) => ({
      deviceId: row.device_id,
      endpoint: row.endpoint,
      keys: { p256dh: row.p256dh, auth: row.auth },
      updatedAt: row.updated_at,
    }));
  }

  function pushSubscriptionStatus(roomId, deviceId) {
    assertDeviceActive(roomId, deviceId);
    return { endpoint: statements.pushSubscription.get(roomId, deviceId)?.endpoint ?? null };
  }

  function deletePushSubscription(roomId, deviceId) {
    assertDeviceActive(roomId, deviceId);
    return statements.deletePushSubscription.run(roomId, deviceId).changes > 0;
  }

  function deletePushSubscriptionByEndpoint(endpoint) {
    return statements.deletePushSubscriptionByEndpoint.run(endpoint).changes > 0;
  }

  function saveUnreadObserver(roomId, deviceId, { token, readSeq } = {}) {
    assertDeviceActive(roomId, deviceId);
    const member = getMember(roomId, deviceId);
    const room = statements.room.get(roomId);
    const previous = statements.unreadObserver.get(roomId, deviceId);
    if ((token !== undefined && (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(token))) ||
      (readSeq !== undefined && (!Number.isSafeInteger(readSeq) || readSeq < 0)) ||
      (!previous && token === undefined)) throw new Error('INVALID_UNREAD_OBSERVER');
    const digest = token === undefined ? previous.token_hash : hashToken(token);
    // A count-only credential must never be an existing room or device key.
    if (Buffer.from(room.access_hash).equals(Buffer.from(digest)) || db.prepare('SELECT 1 FROM members WHERE access_hash = ?').get(digest)) {
      throw new Error('INVALID_UNREAD_OBSERVER');
    }
    const cursor = Math.max(member.joinSeq ?? 0, Math.min(readSeq ?? previous?.read_seq ?? 0, room.next_seq));
    statements.upsertUnreadObserver.run(roomId, deviceId, digest, cursor);
    return { count: statements.unreadCount.get(roomId, Math.max(cursor, previous?.read_seq ?? 0), member.role).count };
  }

  function unreadCount(roomId, deviceId, token) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(token)) throw new Error('UNAUTHORIZED');
    assertDeviceActive(roomId, deviceId);
    const observer = statements.unreadObserver.get(roomId, deviceId);
    if (!observer || !timingSafeEqual(Buffer.from(observer.token_hash), hashToken(token))) throw new Error('UNAUTHORIZED');
    const member = getMember(roomId, deviceId);
    return { count: statements.unreadCount.get(roomId, Math.max(observer.read_seq, member.joinSeq ?? 0), member.role).count };
  }

  function assertFreshWindowSend(roomId, envelope) {
    if (!statements.room.get(roomId)?.window_enabled) return;
    if (!validMessageRetention(envelope.retention)) throw new Error('MESSAGE_WINDOW_UPGRADE_REQUIRED');
    const watermark = db.prepare('SELECT send_watermark FROM members WHERE room_id = ? AND device_id = ?').get(roomId, envelope.senderId)?.send_watermark;
    if (watermark === undefined || envelope.retention.sendSequence <= watermark) throw new Error('MESSAGE_RETRY_EXPIRED');
  }

  function evictStoredMessage(roomId, row) {
    db.prepare('DELETE FROM receipts WHERE room_id = ? AND message_seq = ?').run(roomId, row.server_seq);
    db.prepare('DELETE FROM messages WHERE room_id = ? AND server_seq = ?').run(roomId, row.server_seq);
    db.prepare('UPDATE rooms SET message_count = message_count - 1, message_bytes = message_bytes - ? WHERE room_id = ?').run(row.bytes, roomId);
  }
  function evictWindowBefore(roomId, before) {
    for (const row of db.prepare('SELECT server_seq, LENGTH(CAST(envelope AS BLOB)) AS bytes FROM messages WHERE room_id = ? AND server_seq < ?').all(roomId, before)) evictStoredMessage(roomId, row);
  }
  function evictOneWindowMessage(roomId) {
    const room = statements.room.get(roomId);
    if (!room?.window_enabled) return false;
    // Prefer ordinary messages. Control loss is never skipped by the client.
    const row = db.prepare('SELECT server_seq, window_message, LENGTH(CAST(envelope AS BLOB)) AS bytes FROM messages WHERE room_id = ? AND server_seq < ? ORDER BY window_message DESC, server_seq LIMIT 1').get(roomId, room.window_from_seq);
    if (!row) return false;
    if (!row.window_message && db.prepare('SELECT 1 FROM messages WHERE room_id = ? AND server_seq >= ? AND window_message = 1 LIMIT 1').get(roomId, room.window_from_seq)) return false;
    evictStoredMessage(roomId, row); return true;
  }

  function insertMessage(roomId, envelope, countUnread = true) {
    if (typeof countUnread !== 'boolean') throw new Error('INVALID_MESSAGE');
    db.exec('BEGIN IMMEDIATE');
    try {
      if (getMember(roomId, envelope.senderId)?.status !== 'active' || deviceRecoveryPending(roomId, envelope.senderId)) throw new Error('UNAUTHORIZED');
      const existing = statements.messageByClientId.get(roomId, envelope.clientMsgId);
      if (existing) {
        if (existing.sender_device_id !== envelope.senderId) throw new Error('MESSAGE_CONFLICT');
        if (canonicalStringify(JSON.parse(existing.envelope)) !== canonicalStringify(envelope)) {
          throw new Error('MESSAGE_CONFLICT');
        }
        db.exec('COMMIT');
        return {
          seq: existing.server_seq,
          acceptedAt: existing.accepted_at,
          envelope: JSON.parse(existing.envelope),
          duplicate: true,
        };
      }
      const serializedEnvelope = JSON.stringify(envelope);
      const envelopeBytes = Buffer.byteLength(serializedEnvelope, 'utf8');
      const room = statements.room.get(roomId);
      if (envelopeBytes > maxRoomMessageBytes || envelopeBytes > maxTotalMessageBytes) throw new Error('MESSAGE_QUOTA');
      if (room.window_enabled) {
        assertFreshWindowSend(roomId, envelope);
        if (room.next_seq - room.window_from_seq + 1 >= 128) throw new Error('MLS_UPDATE_REQUIRED');
        while (true) {
          const usage = statements.roomMessageUsage.get(roomId);
          if (usage.count < maxMessagesPerRoom && usage.bytes + envelopeBytes <= maxRoomMessageBytes) break;
          if (!evictOneWindowMessage(roomId)) throw new Error('MLS_UPDATE_REQUIRED');
        }
        while (db.prepare('SELECT COALESCE(SUM(message_bytes), 0) AS bytes FROM rooms').get().bytes + envelopeBytes > maxTotalMessageBytes) {
          const candidate = db.prepare('SELECT room_id FROM rooms WHERE window_enabled = 1 AND message_count > 0 ORDER BY EXISTS(SELECT 1 FROM messages WHERE messages.room_id = rooms.room_id AND window_message = 1 AND server_seq < window_from_seq) DESC, message_bytes DESC').all()
            .find(item => evictOneWindowMessage(item.room_id));
          if (!candidate) {
            if (room.next_seq >= room.window_from_seq) throw new Error('MLS_UPDATE_REQUIRED');
            throw new Error('MESSAGE_QUOTA');
          }
        }
      } else {
        const usage = statements.roomMessageUsage.get(roomId);
        if (usage.count >= maxMessagesPerRoom || usage.bytes + envelopeBytes > maxRoomMessageBytes ||
            db.prepare('SELECT COALESCE(SUM(message_bytes), 0) AS bytes FROM rooms').get().bytes + envelopeBytes > maxTotalMessageBytes) throw new Error('MESSAGE_QUOTA');
      }
      const { next_seq: seq } = statements.nextSeq.get(roomId);
      const acceptedAt = nowIso();
      statements.insertMessage.run(
        roomId,
        seq,
        envelope.clientMsgId,
        envelope.senderId,
        serializedEnvelope,
        acceptedAt,
        countUnread ? 1 : 0,
      );
      statements.incrementMessageUsage.run(envelopeBytes, roomId);
      if (validMessageRetention(envelope.retention)) {
        db.prepare('UPDATE members SET send_watermark = MAX(send_watermark, ?) WHERE room_id = ? AND device_id = ?').run(envelope.retention.sendSequence, roomId, envelope.senderId);
        db.prepare('UPDATE messages SET window_message = ? WHERE room_id = ? AND server_seq = ?').run(envelope.retention.message ? 1 : 0, roomId, seq);
      }
      db.exec('COMMIT');
      return { seq, acceptedAt, envelope, duplicate: false };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function messagesAfter(roomId, afterSeq, limit = 500, deviceId) {
    const joinSeq = deviceId ? getMember(roomId, deviceId)?.joinSeq ?? Number.MAX_SAFE_INTEGER : 0;
    return statements.messagesAfter.all(roomId, afterSeq, joinSeq, Math.min(Math.max(limit, 1), 500)).map((row) => ({
      seq: row.server_seq,
      envelope: JSON.parse(row.envelope),
      acceptedAt: row.accepted_at,
    }));
  }

  // iterate reads at most one candidate beyond the byte/count boundary. Never
  // materialize 500 large envelopes before deciding that a page is too large.
  function messagePage(roomId, afterSeq, deviceId, maxBytes = 1024 ** 2) {
    const joinSeq = getMember(roomId, deviceId)?.joinSeq ?? Number.MAX_SAFE_INTEGER;
    const messages = [];
    let bytes = 256; // Frame keys/cursor reserve, final serialized size is checked by transport too.
    let hasMore = false;
    for (const row of statements.messagesAfter.iterate(roomId, afterSeq, joinSeq, 501)) {
      const size = Buffer.byteLength(row.envelope) + Buffer.byteLength(row.accepted_at) + 96;
      if (messages.length >= 500 || bytes + size > maxBytes) { hasMore = true; break; }
      messages.push({ seq: row.server_seq, envelope: JSON.parse(row.envelope), acceptedAt: row.accepted_at });
      bytes += size;
    }
    if (hasMore && !messages.length) throw new Error('SYNC_RECORD_TOO_LARGE');
    return { messages, hasMore, nextSeq: messages.at(-1)?.seq ?? Math.max(afterSeq, joinSeq) };
  }

  function insertReceipt(roomId, receipt) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const message = statements.messageBySeq.get(roomId, receipt.seq);
      const sender = message ? getMember(roomId, message.sender_device_id) : null;
      const receiver = getMember(roomId, receipt.receiverId);
      if (
        !message ||
        message.client_msg_id !== receipt.clientMsgId ||
        !sender ||
        !receiver ||
        receiver.status !== 'active' ||
        deviceRecoveryPending(roomId, receiver.deviceId) ||
        sender.role === receiver.role
      ) {
        throw new Error('INVALID_RECEIPT');
      }
      const existing = statements.receiptByClientId.get(roomId, receipt.clientMsgId, receipt.receiverId);
      if (existing) {
        if (existing.receipt !== JSON.stringify(receipt)) throw new Error('RECEIPT_CONFLICT');
        db.exec('COMMIT');
        return {
          receiptSeq: existing.receipt_seq,
          receipt: JSON.parse(existing.receipt),
          acceptedAt: existing.accepted_at,
          duplicate: true,
        };
      }
      const { next_receipt_seq: receiptSeq } = statements.nextReceiptSeq.get(roomId);
      const acceptedAt = nowIso();
      statements.insertReceipt.run(
        roomId,
        receiptSeq,
        receipt.clientMsgId,
        receipt.seq,
        receipt.receiverId,
        JSON.stringify(receipt),
        acceptedAt,
      );
      db.exec('COMMIT');
      return { receiptSeq, receipt, acceptedAt, duplicate: false };
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function receiptsAfter(roomId, afterReceiptSeq, limit = 500, deviceId) {
    const member = deviceId ? getMember(roomId, deviceId) : null;
    const joinReceiptSeq = deviceId ? member?.joinReceiptSeq ?? Number.MAX_SAFE_INTEGER : 0;
    const joinSeq = member?.joinSeq ?? 0;
    const after = Math.max(afterReceiptSeq, joinReceiptSeq);
    const until = Math.min(statements.room.get(roomId)?.next_receipt_seq ?? 0, after + Math.min(Math.max(limit, 1), 500));
    const rows = new Map(statements.receiptsAfter.all(roomId, after, joinReceiptSeq, 500).map(row => [row.receipt_seq, row]));
    return Array.from({ length: Math.max(0, until - after) }, (_, i) => {
      const seq = after + i + 1, row = rows.get(seq);
      return !row || (deviceId && row.message_seq <= joinSeq)
        ? { receiptSeq: seq, skipped: true, acceptedAt: row?.accepted_at ?? nowIso() }
        : { receiptSeq: seq, receipt: JSON.parse(row.receipt), acceptedAt: row.accepted_at };
    });
  }

  function createBlob(roomId, blobId, chunkCount, expectedBytes, actorId) {
    assertDeviceActive(roomId, actorId);
    const existing = statements.blob.get(roomId, blobId);
    if (existing) {
      if (existing.chunk_count !== chunkCount || existing.expected_bytes !== expectedBytes) throw new Error('BLOB_CONFLICT');
      return blobStatus(roomId, blobId);
    }
    if (expectedBytes < chunkCount * 17 || expectedBytes > maxBlobBytes) throw new Error('BLOB_QUOTA');
    if (statements.incompleteBlobCount.get(roomId).count >= maxIncompleteBlobsPerRoom) {
      throw new Error('TOO_MANY_UPLOADS');
    }
    if (statements.roomBlobBytes.get(roomId).bytes + expectedBytes > maxRoomStorageBytes) {
      throw new Error('STORAGE_QUOTA');
    }
    if (statements.totalBlobBytes.get().bytes + expectedBytes > maxTotalStorageBytes) {
      throw new Error('STORAGE_QUOTA');
    }
    const createdAt = nowIso();
    statements.insertBlob.run(roomId, blobId, chunkCount, expectedBytes, createdAt, createdAt);
    return blobStatus(roomId, blobId);
  }

  function blobStatus(roomId, blobId) {
    const blob = statements.blob.get(roomId, blobId);
    if (!blob) throw new Error('INVALID_BLOB');
    return {
      blobId,
      chunkCount: blob.chunk_count,
      expectedBytes: blob.expected_bytes,
      receivedBytes: blob.received_bytes,
      uploadedIndexes: statements.blobChunks.all(roomId, blobId).map((chunk) => chunk.chunk_index),
      completed: Boolean(blob.completed),
    };
  }

  async function putBlobChunk(roomId, blobId, index, bytes, actorId) {
    return withBlobLock(roomId, blobId, async () => {
      assertDeviceActive(roomId, actorId);
      const blob = statements.blob.get(roomId, blobId);
      if (!blob || blob.completed || index < 0 || index >= blob.chunk_count || bytes.length < 17) {
        throw new Error('INVALID_BLOB');
      }
      const targetDir = path.join(blobDir, roomId, blobId);
      await mkdir(targetDir, { recursive: true });
      assertDeviceActive(roomId, actorId);
      const target = path.join(targetDir, `${String(index).padStart(8, '0')}.bin`);
      let alreadyExists = false;
      await writeFile(target, bytes, { flag: 'wx' }).catch(async (error) => {
        if (error.code !== 'EEXIST') throw error;
        alreadyExists = true;
        const existing = await readFile(target);
        if (!Buffer.from(existing).equals(Buffer.from(bytes))) throw new Error('CHUNK_CONFLICT');
      });

      // A recovery request may fence this actor while filesystem I/O yields.
      // Discard only bytes created by this attempt; never remove an existing
      // immutable chunk or acknowledge a fenced actor's write.
      try { assertDeviceActive(roomId, actorId); }
      catch (error) {
        if (!alreadyExists) await rm(target, { force: true });
        throw error;
      }

      const storedChunk = statements.blobChunk.get(roomId, blobId, index);
      if (storedChunk && storedChunk.byte_length !== bytes.length) throw new Error('CHUNK_CONFLICT');
      if (!storedChunk) {
        if (blob.received_bytes + bytes.length > blob.expected_bytes) {
          if (!alreadyExists) await rm(target, { force: true });
          throw new Error('BLOB_SIZE_MISMATCH');
        }
        statements.insertBlobChunk.run(roomId, blobId, index, bytes.length, nowIso());
        statements.refreshBlobBytes.run(roomId, blobId, nowIso(), roomId, blobId);
      }
      return blobStatus(roomId, blobId);
    });
  }

  async function completeBlob(roomId, blobId, actorId) {
    return withBlobLock(roomId, blobId, async () => {
      assertDeviceActive(roomId, actorId);
      const blob = statements.blob.get(roomId, blobId);
      if (!blob) throw new Error('INVALID_BLOB');
      if (blob.completed) return blobStatus(roomId, blobId);
      const chunks = statements.blobChunks.all(roomId, blobId);
      if (chunks.length !== blob.chunk_count || blob.received_bytes !== blob.expected_bytes) {
        throw new Error('BLOB_INCOMPLETE');
      }
      const targetDir = path.join(blobDir, roomId, blobId);
      for (let index = 0; index < blob.chunk_count; index += 1) {
        const fileInfo = await stat(path.join(targetDir, `${String(index).padStart(8, '0')}.bin`));
        if (fileInfo.size !== chunks[index].byte_length || chunks[index].chunk_index !== index) {
          throw new Error('BLOB_INCOMPLETE');
        }
      }
      assertDeviceActive(roomId, actorId);
      statements.completeBlob.run(nowIso(), roomId, blobId);
      return blobStatus(roomId, blobId);
    });
  }

  async function getBlobChunk(roomId, blobId, index) {
    const blob = statements.blob.get(roomId, blobId);
    if (!blob || !blob.completed || index < 0 || index >= blob.chunk_count) throw new Error('INVALID_BLOB');
    return readFile(path.join(blobDir, roomId, blobId, `${String(index).padStart(8, '0')}.bin`));
  }

  async function cleanupExpiredBlobs(cutoffIso) {
    const expired = statements.expiredBlobs.all(cutoffIso);
    let removed = 0;
    for (const blob of expired) {
      await withBlobLock(blob.room_id, blob.blob_id, async () => {
        const current = statements.blob.get(blob.room_id, blob.blob_id);
        if (!current || current.completed || current.updated_at >= cutoffIso) return;
        await rm(path.join(blobDir, blob.room_id, blob.blob_id), { recursive: true, force: true });
        statements.deleteBlob.run(blob.room_id, blob.blob_id);
        removed += 1;
      });
    }
    return removed;
  }

  let roomCleanupTask = null;
  function cleanupDeletedRooms() {
    if (roomCleanupTask) return roomCleanupTask;
    roomCleanupTask = (async () => {
      let pending;
      while ((pending = cloudBackups.pendingCleanup()).length) {
        for (const roomId of pending) {
          if (statements.room.get(roomId)) throw new Error('ROOM_CLEANUP_CONFLICT');
          // Keep both the durable task and its quota reservation until all
          // pre-delete writers have drained and filesystem removal succeeds.
          await Promise.allSettled([...blobLocks.entries()].filter(([key]) => key.startsWith(`${roomId}:`)).map(([, promise]) => promise));
          await rm(path.join(blobDir, roomId), { recursive: true, force: true });
          cloudBackups.finishCleanup(roomId);
        }
      }
    })().finally(() => { roomCleanupTask = null; });
    return roomCleanupTask;
  }

  function cleanupOrphanRooms(cutoffIso) {
    let removed = 0;
    db.exec('BEGIN IMMEDIATE');
    try {
      const rooms = statements.orphanRooms.all(cutoffIso);
      const remove = db.prepare('DELETE FROM rooms WHERE room_id=?');
      for (const room of rooms) {
        cloudBackups.enqueueRoomCleanup(room.room_id);
        removed += remove.run(room.room_id).changes;
      }
      db.exec('COMMIT');
      return removed;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  async function healthCheck() {
    const result = { database: false, storage: false };
    try {
      db.exec('BEGIN IMMEDIATE; ROLLBACK;');
      result.database = true;
    } catch {
      result.database = false;
    }
    try {
      await access(dataDir, fsConstants.R_OK | fsConstants.W_OK);
      await access(blobDir, fsConstants.R_OK | fsConstants.W_OK);
      result.storage = true;
    } catch {
      result.storage = false;
    }
    return { ok: result.database && result.storage, ...result };
  }

  return {
    adminData,
    feedback,

    chatLastSeen,
    recordChatPresence,
    ownSpaceDirectory,
    ownDeviceAdmission,
    chamberInvitations,
    chamberHistory,
    roomArchives,
    shortInvites,
    rotateNewRoomInvitation(roomId,previousToken,token){
      if(!validToken(previousToken)||!validToken(token))throw new Error('INVALID_JSON');
      const room=statements.room.get(roomId);
      if(!room||room.new_invite_expiry===null||room.sealed_at)throw new Error('ROOM_SEALED');
      if(Buffer.from(room.access_hash).equals(hashToken(token)))return new Date(room.new_invite_expiry).toISOString();
      if(!Buffer.from(room.access_hash).equals(hashToken(previousToken)))throw new Error('BACKUP_CONFLICT');
      const expiresAt=Date.now()+ROOM_LINK_TTL_MS;
      db.prepare('UPDATE rooms SET access_hash=?,new_invite_expiry=? WHERE room_id=?').run(hashToken(token),expiresAt,roomId);
      return new Date(expiresAt).toISOString();
    },
    chamberHistoryRecovery,
    chamberLifecycle,
    consumedChamberInvite(roomId,token) {
      const room=statements.room.get(roomId);
      if(!room?.sealed_at||!validToken(token)||!chamberInvitations.exists(roomId))return false;
      const expected=Buffer.from(room.access_hash),actual=hashToken(token);
      return expected.length===actual.length&&timingSafeEqual(expected,actual);
    },
    personalDirectory,
    personalDevices,
    rotateChamberInvitation(roomId, token) {
      db.exec('BEGIN IMMEDIATE');
      try {
        if (!validToken(token)) throw new Error('INVALID_DEVICE_TOKEN');
        if (authenticateInvite(roomId, token)) { db.exec('COMMIT'); return chamberInvitations.state(roomId, true); }
        const result = chamberInvitations.rotate(roomId);
        db.prepare('UPDATE rooms SET access_hash=? WHERE room_id=? AND sealed_at IS NULL').run(hashToken(token), roomId);
        db.exec('COMMIT'); return result;
      } catch (cause) { db.exec('ROLLBACK'); throw cause; }
    },
    browserAccess,
    browserCatalogs,
    cloudBackups,
    spaceDirectories,
    jointRecovery,
    saveRecoveryPreparation: (roomId, deviceId, saved) => db.prepare('INSERT INTO recovery_preparation VALUES(?,?,?) ON CONFLICT(room_id,device_id) DO UPDATE SET saved=excluded.saved').run(roomId, deviceId, saved ? 1 : 0),
    saveInvitationProgress: (roomId, stage) => db.prepare("INSERT INTO invitation_progress VALUES(?,?,?) ON CONFLICT(room_id) DO UPDATE SET stage=CASE WHEN invitation_progress.stage='setting' THEN 'setting' ELSE excluded.stage END,updated_at=excluded.updated_at").run(roomId, stage, nowIso()),
    cleanupDeletedRooms,
    authenticate,
    authenticateInvite,
    hasActiveDeviceToken(token) {
      if (!validToken(token)) return false;
      const members = db.prepare("SELECT room_id,device_id FROM members WHERE access_hash=? AND status='active'");
      for (const row of members.iterate(hashToken(token))) {
        if (!deviceRecoveryPending(row.room_id, row.device_id)) return true;
      }
      return false;
    },
    authenticatedDevice,
    authorizeBlobTransfer: (roomId, blobId, deviceId) => { assertDeviceActive(roomId, deviceId); return blobStatus(roomId, blobId); },
    deviceRecoveryPending,
    createRecoveryRequest,
    recoveryStatus,
    cleanupExpiredRecoveryRequests,
    updateMemberCapabilities,
    blobStatus,
    cleanupExpiredBlobs,
    cleanupExpiredDeviceLinks,
    cleanupExpiredRepairLinks,
    cleanupOrphanRooms,
    completeBlob,
    createBlob,
    createRoom,
    createDeviceLink,
    createRepairLink,
    deleteRoom,
    deletePendingRoom,
    getBlobChunk,
    getMember,
    getMessage,
    getMessageByClientId,
    healthCheck,
    insertMessage,
    insertReceipt,
    joinRoom,
    claimDeviceLink,
    deviceLinkStatus,
    claimRepairLink,
    repairLinkStatus,
    deviceLinksForRoom,
    messagesAfter,
    messagePage,
    assertFreshWindowSend,
    currentMlsEpoch(roomId) { const room = statements.room.get(roomId); return room ? room.next_mls_event_seq - room.mls_epoch_offset + 1 : null; },
    mlsEventsAfter,
    putBlobChunk,
    pushSubscriptionsForRoom,
    pushSubscriptionStatus,
    receiptsAfter,
    roomState,
    savePushSubscription,
    unreadPositions(roomId, deviceId, after) {
      const member = getMember(roomId, deviceId);
      const observer = statements.unreadObserver.get(roomId, deviceId);
      return statements.unreadPositions.all(roomId, Math.max(after, member.joinSeq ?? 0, observer?.read_seq ?? 0), member.role).map(row => row.seq);
    },
    saveUnreadObserver,
    unreadCount,
    saveMlsWelcome,
    saveMlsEvent,
    deletePushSubscription,
    deletePushSubscriptionByEndpoint,
    close: () => db.close(),
  };
}
