/**
 * Loading a page's code on demand. After a deploy, a tab that was already open asks for a file
 * that no longer exists; reloading picks up the new build, at the address it was going to.
 */

const RELOADED_AT = 'chunkReloadAt';
/** If a reload this recent didn't help, another won't: show the error instead. */
const RELOAD_EVERY_MS = 60_000;

/** Whether to reload now, noting it if so. No storage means no way to stop a loop, so no reload. */
export function claimReload(storage: Pick<Storage, 'getItem' | 'setItem'>, now: number): boolean {
  try {
    const last = Number(storage.getItem(RELOADED_AT) ?? -Infinity);
    if (now - last < RELOAD_EVERY_MS) return false;
    storage.setItem(RELOADED_AT, String(now));
    return true;
  } catch {
    return false;
  }
}

export async function loadChunk<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    // Offline, a reload would trade this page for the browser's error page.
    if (!navigator.onLine || !claimReload(window.sessionStorage, Date.now())) throw error;
    window.location.reload();
    return new Promise<never>(() => {}); // The page is going away; keep showing what's there.
  }
}
