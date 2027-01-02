/**
 * Storage backend for savegames. The Tauri implementation writes atomically
 * with rotating backups; other backends (multiple slots, cloud) can be added later.
 */
export interface SaveStore {
  save(json: string): Promise<void>;
  /** Stored saves, newest first (main file, then backups). The caller picks the first valid one. */
  loadCandidates(): Promise<string[]>;
}
