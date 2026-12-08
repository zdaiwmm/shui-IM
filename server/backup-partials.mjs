import { lstat, readdir } from 'node:fs/promises';
import path from 'node:path';

// Sample only under the writer lock, before creating this attempt's staging directory.
// Count allocated blocks once per inode within the inventoried directories.
export async function reportInterruptedBackups(root, warn = line => process.stderr.write(line + '\n')) {
  try {
    const entries = await readdir(root, { withFileTypes: true });
    const directories = entries.filter(entry => entry.isDirectory() &&
      /^(?:\.mac-[\da-f-]+\.partial|\.quiet-room-\d{4}-\d{2}-\d{2}T[\dZ-]+\.partial-[\da-f-]+)$/i.test(entry.name));
    if (!directories.length) return;
    const pending = directories.map(entry => path.join(root, entry.name));
    const seen = new Set();
    let bytes = 0;
    while (pending.length) {
      const item = pending.pop();
      const info = await lstat(item);
      const inode = `${info.dev}:${info.ino}`;
      if (seen.has(inode)) continue;
      seen.add(inode);
      bytes += info.blocks * 512;
      if (info.isDirectory()) {
        for (const name of await readdir(item)) pending.push(path.join(item, name));
      }
    }
    warn(JSON.stringify({ event: 'backup_partials_present', count: directories.length, allocatedBytes: bytes }));
  } catch {
    warn(JSON.stringify({ event: 'backup_partial_inventory_failed' }));
  }
}
