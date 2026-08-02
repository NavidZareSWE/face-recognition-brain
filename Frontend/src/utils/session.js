/**
 * Session persistence helpers.
 *
 * Every access is wrapped in try/catch: localStorage throws rather than
 * returning null when storage is disabled or full — Safari private browsing
 * historically threw QuotaExceededError on every setItem, and some
 * enterprise/embedded browsers block it entirely. An unguarded read here
 * would take down the whole app at startup.
 * https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage#exceptions
 */

export const STORAGE_KEY = "smartbrain.session";

export const EMPTY_USER = {
  id: "",
  name: "",
  email: "",
  entries: 0,
  joined: "",
};

/**
 * Reads the persisted user, or EMPTY_USER if there isn't a usable one.
 * Never throws — a corrupt or hand-edited value just reads as signed out.
 */
export const readSession = () => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_USER;

    const parsed = JSON.parse(raw);

    // Guard the shape, not just the parse. JSON.parse succeeds on "null",
    // "42" and "[]", any of which would otherwise spread into the user object
    // and leave the app in a half-signed-in state.
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return EMPTY_USER;
    }
    if (!parsed.id) return EMPTY_USER;

    return { ...EMPTY_USER, ...parsed };
  } catch {
    return EMPTY_USER;
  }
};

/**
 * Persists the user. Writes an explicit allowlist of fields rather than the
 * whole object, so a stray `password` or `hash` can never reach localStorage
 * just because something upstream started including it.
 */
export const writeSession = (user) => {
  try {
    if (!user?.id) {
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const { id, name, email, entries, joined } = user;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ id, name, email, entries, joined })
    );
  } catch {
    // Storage unavailable or full. The session simply won't survive a
    // refresh, which is the pre-existing behaviour — not worth an error.
  }
};

export const clearSession = () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do; the in-memory state is cleared by the caller regardless.
  }
};
