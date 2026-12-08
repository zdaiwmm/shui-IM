import { createHash, timingSafeEqual } from 'node:crypto';

const tokenHash = value => createHash('sha256').update(value).digest();
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const backupId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{22}$/.test(value);
const sameToken = (value, expected) => validId(value) && expected?.length === 32 && timingSafeEqual(tokenHash(value), expected);
const fail = code => { throw new Error(code); };
function sealedValue(value) {
  if (!value || typeof value.iv !== 'string' || !/^[A-Za-z0-9_-]{16}$/.test(value.iv) ||
      typeof value.ciphertext !== 'string' || !/^[A-Za-z0-9_-]{22,1800000}$/.test(value.ciphertext) ||
      Object.keys(value).sort().join(',') !== 'ciphertext,iv') fail('INVALID_BACKUP');
  return JSON.stringify({ iv: value.iv, ciphertext: value.ciphertext });
}

/** The database holds ciphertext and scoped capability hashes, never recovery codes or archive keys. */
export function createCloudBackups(db, { authenticatedDevice }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS recovery_backups (
      backup_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      device_id TEXT NOT NULL,
      revision INTEGER NOT NULL,
      fetch_hash BLOB NOT NULL,
      sealed TEXT NOT NULL,
      request_hash TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(room_id, device_id) REFERENCES members(room_id, device_id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_device_backup ON recovery_backups(room_id, device_id) WHERE active = 1;
    CREATE TABLE IF NOT EXISTS history_archives (
      archive_id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      backup_id TEXT NOT NULL REFERENCES recovery_backups(backup_id) ON DELETE CASCADE,
      read_hash BLOB NOT NULL,
      writable INTEGER NOT NULL,
      byte_count INTEGER NOT NULL DEFAULT 0,
      chat_count INTEGER NOT NULL DEFAULT 0,
      gallery_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS history_archives_backup ON history_archives(backup_id);
    CREATE INDEX IF NOT EXISTS history_archives_room ON history_archives(room_id);
    CREATE TABLE IF NOT EXISTS history_archive_parts (
      archive_id TEXT NOT NULL REFERENCES history_archives(archive_id) ON DELETE CASCADE,
      part_id TEXT NOT NULL,
      sealed TEXT NOT NULL,
      PRIMARY KEY(archive_id, part_id)
    );
    CREATE TABLE IF NOT EXISTS history_backup_preferences (
      room_id TEXT NOT NULL REFERENCES rooms(room_id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('creator','joiner')),
      enabled INTEGER NOT NULL,
      revision INTEGER NOT NULL,
      PRIMARY KEY(room_id, role)
    );
    CREATE TABLE IF NOT EXISTS admin_events (
      id INTEGER PRIMARY KEY,
      action TEXT NOT NULL,
      room_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pending_room_cleanup (room_id TEXT PRIMARY KEY, blob_bytes INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS admin_totp_counters (config_id TEXT PRIMARY KEY, counter INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS admin_auth_failures (
      config_id TEXT PRIMARY KEY,
      failures INTEGER NOT NULL,
      blocked_until INTEGER NOT NULL
    );
  `);
  if (!db.prepare('PRAGMA table_info(pending_room_cleanup)').all().some(column => column.name === 'blob_bytes')) {
    db.exec('ALTER TABLE pending_room_cleanup ADD COLUMN blob_bytes INTEGER NOT NULL DEFAULT 0');
  }
  // Migration only: participants with an existing backup keep their actual setting.
  // New checkpoints must never implicitly turn history uploads on.
  db.exec(`INSERT OR IGNORE INTO history_backup_preferences(room_id,role,enabled,revision)
    SELECT DISTINCT b.room_id,m.role,1,1 FROM recovery_backups b
    JOIN members m ON m.room_id=b.room_id AND m.device_id=b.device_id WHERE b.active=1`);
  const archiveColumns = db.prepare('PRAGMA table_info(history_archives)').all().map(column => column.name);
  if (!archiveColumns.includes('chat_count')) db.exec('ALTER TABLE history_archives ADD COLUMN chat_count INTEGER NOT NULL DEFAULT 0');
  if (!archiveColumns.includes('gallery_count')) db.exec('ALTER TABLE history_archives ADD COLUMN gallery_count INTEGER NOT NULL DEFAULT 0');
  const row = id => db.prepare('SELECT * FROM recovery_backups WHERE backup_id = ?').get(id);
  const archiveRow = id => db.prepare('SELECT * FROM history_archives WHERE archive_id = ?').get(id);

  function preference(roomId, deviceToken, change) {
    const member = authenticatedDevice(roomId, deviceToken);
    if (!member) fail('UNAUTHORIZED');
    const current = db.prepare('SELECT enabled,revision FROM history_backup_preferences WHERE room_id=? AND role=?').get(roomId, member.role);
    const chamberTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='chamber_rooms'").get();
    const chamberDefault = chamberTable && db.prepare('SELECT room_id FROM chamber_rooms WHERE room_id=?').get(roomId);
    const state = current ? { enabled: Boolean(current.enabled), revision: current.revision } : { enabled: Boolean(chamberDefault), revision: 0 };
    if (change === undefined) return state;
    if (!change || typeof change.enabled !== 'boolean' || !Number.isSafeInteger(change.revision) ||
        Object.keys(change).sort().join(',') !== 'enabled,revision') fail('INVALID_BACKUP');
    if (change.revision !== state.revision + 1) {
      if (change.revision === state.revision && change.enabled === state.enabled) return state;
      fail('BACKUP_PREFERENCE_CONFLICT');
    }
    db.prepare(`INSERT INTO history_backup_preferences VALUES(?,?,?,?)
      ON CONFLICT(room_id,role) DO UPDATE SET enabled=excluded.enabled,revision=excluded.revision`)
      .run(roomId, member.role, Number(change.enabled), change.revision);
    return change;
  }

  function save(roomId, deviceToken, value) {
    const member = authenticatedDevice(roomId, deviceToken);
    if (!member) fail('UNAUTHORIZED');
    if (!value || !backupId(value.id) || !validId(value.fetchToken) || !Number.isSafeInteger(value.revision) || value.revision < 1 ||
        !Array.isArray(value.archives) || value.archives.length < 1 || value.archives.length > 100 ||
        value.archives.some(a => !validId(a.id) || !validId(a.token) || typeof a.writable !== 'boolean' ||
          Object.keys(a).some(key => !['id', 'token', 'writable', 'chatCount', 'galleryCount'].includes(key)) ||
          [a.chatCount, a.galleryCount].some(count => count !== undefined && (!Number.isSafeInteger(count) || count < 0))) ||
        new Set(value.archives.map(a => a.id)).size !== value.archives.length || value.archives.filter(a => a.writable).length !== 1 ||
        (value.replaces !== undefined && !backupId(value.replaces)) ||
        Object.keys(value).some(key => !['id', 'revision', 'fetchToken', 'sealed', 'archives', 'replaces'].includes(key))) fail('INVALID_BACKUP');
    const sealed = sealedValue(value.sealed);
    const requestHash = createHash('sha256').update(JSON.stringify(value)).digest('hex');
    db.exec('BEGIN IMMEDIATE');
    try {
      // Persist the default before creating the first identity checkpoint. This
      // also prevents the next server restart from treating it as a legacy opt-in.
      db.prepare('INSERT OR IGNORE INTO history_backup_preferences VALUES(?,?,0,0)').run(roomId, member.role);
      const current = row(value.id);
      if (current) {
        if (current.room_id !== roomId || current.device_id !== member.deviceId || !current.active) fail('BACKUP_CONFLICT');
        if (current.revision === value.revision && current.request_hash === requestHash) {
          db.exec('COMMIT'); return { revision: current.revision, updatedAt: current.updated_at };
        }
        if (value.revision !== current.revision + 1 || !sameToken(value.fetchToken, current.fetch_hash)) fail('BACKUP_CONFLICT');
      } else if (value.revision !== 1 || db.prepare('SELECT 1 FROM recovery_backups WHERE room_id = ? AND device_id = ? AND active = 1').get(roomId, member.deviceId)) {
        fail('BACKUP_CONFLICT');
      }
      const source = !current && value.replaces ? row(value.replaces) : null;
      if (!current && value.replaces && (!source?.active || source.room_id !== roomId ||
          !db.prepare("SELECT 1 FROM recovery_requests WHERE room_id = ? AND source_device_id = ? AND replacement_device_id = ? AND status = 'completed'")
            .get(roomId, source.device_id, member.deviceId) && !db.prepare('SELECT 1 FROM joint_recovery_replacements WHERE room_id=? AND source_device_id=? AND replacement_device_id=?')
            .get(roomId, source.device_id, member.deviceId))) fail('INVALID_BACKUP_REPLACEMENT');
      const existing = db.prepare('SELECT archive_id FROM history_archives WHERE backup_id = ?').all(source?.backup_id ?? value.id);
      if (existing.some(a => !value.archives.some(next => next.id === a.archive_id))) fail('BACKUP_ARCHIVE_MISSING');
      for (const archive of value.archives) {
        const previous = archiveRow(archive.id);
        if (previous && (previous.room_id !== roomId || previous.backup_id !== (source?.backup_id ?? value.id) ||
            (source && archive.writable) || (!source && (Boolean(previous.writable) !== archive.writable || !sameToken(archive.token, previous.read_hash))))) fail('BACKUP_ARCHIVE_CONFLICT');
        if (!previous && !archive.writable) fail('INVALID_BACKUP');
      }
      const now = new Date().toISOString();
      if (!current) db.prepare('INSERT INTO recovery_backups(backup_id,room_id,device_id,revision,fetch_hash,sealed,request_hash,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(value.id, roomId, member.deviceId, value.revision, tokenHash(value.fetchToken), sealed, requestHash, now, now);
      else db.prepare('UPDATE recovery_backups SET revision = ?, sealed = ?, request_hash = ?, updated_at = ? WHERE backup_id = ?')
        .run(value.revision, sealed, requestHash, now, value.id);
      for (const archive of value.archives) {
        db.prepare(`INSERT INTO history_archives(archive_id,room_id,backup_id,read_hash,writable,chat_count,gallery_count) VALUES(?,?,?,?,?,?,?)
          ON CONFLICT(archive_id) DO UPDATE SET backup_id=excluded.backup_id, read_hash=excluded.read_hash, writable=excluded.writable,
            chat_count=excluded.chat_count, gallery_count=excluded.gallery_count`)
          .run(archive.id, roomId, value.id, tokenHash(archive.token), Number(archive.writable), archive.chatCount ?? 0, archive.galleryCount ?? 0);
      }
      // Rotation is one transaction. A lost response can retry the exact new request.
      if (source) db.prepare("UPDATE recovery_backups SET active = 0, sealed = '', fetch_hash = zeroblob(32), updated_at = ? WHERE backup_id = ?").run(now, source.backup_id);
      db.exec('COMMIT');
      return { revision: value.revision, updatedAt: now };
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  function fetch(id, token) {
    const backup = row(id);
    if (!backup?.active || !sameToken(token, backup.fetch_hash)) fail('BACKUP_UNAVAILABLE');
    const member = db.prepare('SELECT status FROM members WHERE room_id = ? AND device_id = ?').get(backup.room_id, backup.device_id);
    // A completed replacement may still be waiting to upload the new wrapper.
    const recoverableReplacement = db.prepare("SELECT 1 FROM recovery_requests WHERE room_id = ? AND source_device_id = ? AND status = 'completed'").get(backup.room_id, backup.device_id);
    if (member?.status !== 'active' && !recoverableReplacement && !db.prepare('SELECT 1 FROM joint_recovery_replacements WHERE room_id=? AND source_device_id=?').get(backup.room_id, backup.device_id)) fail('BACKUP_UNAVAILABLE');
    return { revision: backup.revision, sealed: JSON.parse(backup.sealed) };
  }

  function putPart(roomId, deviceToken, archiveId, partId, sealedInput) {
    const member = authenticatedDevice(roomId, deviceToken);
    if (!member) fail('UNAUTHORIZED');
    const archive = archiveRow(archiveId);
    const backup = archive && row(archive.backup_id);
    if (!validId(partId) || !archive?.writable || archive.room_id !== roomId || !backup?.active || backup.device_id !== member.deviceId) fail('UNAUTHORIZED');
    const sealed = sealedValue(sealedInput);
    const previous = db.prepare('SELECT sealed FROM history_archive_parts WHERE archive_id = ? AND part_id = ?').get(archiveId, partId);
    if (previous) { if (previous.sealed !== sealed) fail('BACKUP_CONFLICT'); return { stored: true }; }
    // Applies to old clients too. Already stored exact retries can still finish
    // their index; disabling never removes existing recoverable ciphertext.
    if (!preference(roomId, deviceToken).enabled) fail('BACKUP_DISABLED');
    const bytes = Buffer.byteLength(sealed);
    const roomBytes = db.prepare('SELECT COALESCE(SUM(byte_count),0) AS size FROM history_archives WHERE room_id = ?').get(roomId).size;
    const totalBytes = db.prepare('SELECT COALESCE(SUM(byte_count),0) AS size FROM history_archives').get().size;
    if (roomBytes + bytes > 512 * 1024 * 1024 || totalBytes + bytes > 5 * 1024 * 1024 * 1024) fail('BACKUP_QUOTA');
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('INSERT INTO history_archive_parts VALUES(?,?,?)').run(archiveId, partId, sealed);
      db.prepare('UPDATE history_archives SET byte_count = byte_count + ? WHERE archive_id = ?').run(bytes, archiveId);
      db.exec('COMMIT'); return { stored: true };
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  function authorizeArchiveRead(archiveId, token) {
    const archive = archiveRow(archiveId);
    const backup = archive && row(archive.backup_id);
    if (!archive || !backup?.active || !sameToken(token, archive.read_hash)) fail('BACKUP_UNAVAILABLE');
    const owner = db.prepare('SELECT status FROM members WHERE room_id=? AND device_id=?').get(backup.room_id, backup.device_id);
    if (owner?.status !== 'active' && !db.prepare("SELECT 1 FROM recovery_requests WHERE room_id=? AND source_device_id=? AND status='completed'").get(backup.room_id, backup.device_id) &&
        !db.prepare('SELECT 1 FROM joint_recovery_replacements WHERE room_id=? AND source_device_id=?').get(backup.room_id, backup.device_id)) fail('BACKUP_UNAVAILABLE');
  }

  function getPart(archiveId, partId, token) {
    authorizeArchiveRead(archiveId, token);
    const part = db.prepare('SELECT sealed FROM history_archive_parts WHERE archive_id = ? AND part_id = ?').get(archiveId, partId);
    if (!part) fail('BACKUP_UNAVAILABLE');
    return JSON.parse(part.sealed);
  }

  function getParts(archiveId, partIds, token) {
    authorizeArchiveRead(archiveId, token);
    if (!Array.isArray(partIds) || partIds.length < 1 || partIds.length > 20 ||
      partIds.some(id => !validId(id)) || new Set(partIds).size !== partIds.length) fail('INVALID_BACKUP');
    const parts = [];
    let bytes = 12;
    for (const id of partIds) {
      const part = db.prepare('SELECT sealed FROM history_archive_parts WHERE archive_id = ? AND part_id = ?').get(archiveId, id);
      if (!part) fail('BACKUP_UNAVAILABLE');
      // Return a nonempty prefix; one valid part is always below this bound.
      const size = Buffer.byteLength(part.sealed) + id.length + 32;
      if (bytes + size > 4 * 1024 * 1024) break;
      parts.push({ id, sealed: JSON.parse(part.sealed) }); bytes += size;
    }
    return { parts };
  }

  function rooms(offset = 0) {
    return db.prepare(`SELECT r.room_id AS roomId,r.created_at AS createdAt,r.sealed_at AS sealedAt,r.message_count AS messageCount,
      (SELECT COUNT(*) FROM members m WHERE m.room_id=r.room_id AND m.status='active') AS devices,
      (SELECT COUNT(*) FROM recovery_backups b WHERE b.room_id=r.room_id AND b.active=1) AS backups,
      (SELECT COALESCE(SUM(a.chat_count),0) FROM history_archives a JOIN recovery_backups b ON b.backup_id=a.backup_id WHERE b.room_id=r.room_id AND b.active=1) AS backupChatCount,
      (SELECT COALESCE(SUM(a.gallery_count),0) FROM history_archives a JOIN recovery_backups b ON b.backup_id=a.backup_id WHERE b.room_id=r.room_id AND b.active=1) AS backupGalleryCount,
      (SELECT MAX(last_seen_at) FROM members m WHERE m.room_id=r.room_id) AS lastSeenAt
      FROM rooms r ORDER BY r.created_at DESC LIMIT 50 OFFSET ?`).all(offset);
  }

  function room(roomId) {
    if (!db.prepare('SELECT 1 FROM rooms WHERE room_id=?').get(roomId)) fail('BACKUP_UNAVAILABLE');
    const devices = db.prepare(`SELECT device_id AS deviceId,role,device_name AS name,status,last_seen_at AS lastSeenAt,created_at AS createdAt
      FROM members WHERE room_id=? ORDER BY role,created_at`).all(roomId);
    const backups = db.prepare(`SELECT b.backup_id AS id,b.device_id AS deviceId,b.revision,b.active,b.updated_at AS updatedAt,
      LENGTH(b.sealed) AS recoveryBytes,(SELECT COALESCE(SUM(a.byte_count),0) FROM history_archives a WHERE a.backup_id=b.backup_id) AS historyBytes,
      (SELECT COALESCE(SUM(a.chat_count),0) FROM history_archives a WHERE a.backup_id=b.backup_id) AS chatCount,
      (SELECT COALESCE(SUM(a.gallery_count),0) FROM history_archives a WHERE a.backup_id=b.backup_id) AS galleryCount
      FROM recovery_backups b WHERE b.room_id=? ORDER BY b.created_at`).all(roomId);
    return { roomId, devices, backups };
  }

  // Call inside the room-deletion transaction, before cascading blob metadata.
  function enqueueRoomCleanup(roomId) {
    db.prepare(`INSERT INTO pending_room_cleanup(room_id,blob_bytes)
      SELECT ?,COALESCE(SUM(expected_bytes),0) FROM blobs WHERE room_id=?
      ON CONFLICT(room_id) DO UPDATE SET blob_bytes=MAX(blob_bytes,excluded.blob_bytes)`).run(roomId, roomId);
  }

  function deleteRoom(roomId) {
    db.exec('BEGIN IMMEDIATE');
    try {
      enqueueRoomCleanup(roomId);
      const result = db.prepare('DELETE FROM rooms WHERE room_id=?').run(roomId);
      db.prepare('INSERT INTO admin_events(action,room_id,created_at) VALUES(?,?,?)').run('delete-room', roomId, new Date().toISOString());
      db.exec('COMMIT'); return { deleted: Boolean(result.changes) };
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  return { save, fetch, putPart, getPart, getParts, preference, rooms, room, deleteRoom,
    adminCounter: id => db.prepare('SELECT counter FROM admin_totp_counters WHERE config_id=?').get(id)?.counter ?? -1,
    consumeAdminCounter: (id, counter) => Boolean(db.prepare(`INSERT INTO admin_totp_counters VALUES(?,?)
      ON CONFLICT(config_id) DO UPDATE SET counter=excluded.counter WHERE excluded.counter > admin_totp_counters.counter`).run(id, counter).changes),
    adminAuthRetryAfter: (id, now) => Math.max(0, Math.ceil(((db.prepare('SELECT blocked_until FROM admin_auth_failures WHERE config_id=?').get(id)?.blocked_until ?? 0) - now) / 1_000)),
    recordAdminAuthFailure: (id, now) => {
      db.prepare(`INSERT INTO admin_auth_failures VALUES(?,1,0)
        ON CONFLICT(config_id) DO UPDATE SET
          failures=CASE WHEN blocked_until>0 AND blocked_until<=? THEN 1 ELSE failures+1 END,
          blocked_until=CASE WHEN blocked_until>0 AND blocked_until<=? THEN 0
            WHEN failures+1>=5 THEN ? ELSE 0 END`).run(id, now, now, now + 15 * 60_000);
    },
    clearAdminAuthFailures: id => db.prepare('DELETE FROM admin_auth_failures WHERE config_id=?').run(id),
    enqueueRoomCleanup,
    cleanupPending: id => Boolean(db.prepare('SELECT 1 FROM pending_room_cleanup WHERE room_id=?').get(id)),
    pendingCleanup: () => db.prepare('SELECT room_id FROM pending_room_cleanup').all().map(r => r.room_id),
    finishCleanup: id => db.prepare('DELETE FROM pending_room_cleanup WHERE room_id=?').run(id) };
}
