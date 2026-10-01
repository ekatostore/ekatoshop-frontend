/**
 * The brand changed from Ekatoshop to Ekatostore, and persisted stores are
 * namespaced by brand (`ekatostore.<slice>`). This moves a value saved under
 * the old key to the new one, once, so nobody loses their saved filter
 * views, UI settings or unsaved campaign drafts on the rename.
 *
 * Call at module top, before `create(persist(...))`, so it runs before the
 * store hydrates. No-op on the server, when storage is blocked, or when the
 * new key already exists (a newer value is never overwritten).
 */
export function moveLegacyKey(oldKey: string, newKey: string): void {
  if (typeof window === "undefined") return;
  try {
    const storage = window.localStorage;
    const legacy = storage.getItem(oldKey);
    if (legacy === null) return;
    if (storage.getItem(newKey) === null) storage.setItem(newKey, legacy);
    storage.removeItem(oldKey);
  } catch {
    // Private mode / storage disabled - nothing was persisted anyway.
  }
}
