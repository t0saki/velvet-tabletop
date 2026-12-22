/** Where this tab sits: who it is, and which room it returns to after a reload. */

const MAX_AGE_MS = 6 * 3600_000;

export interface SavedSession {
  roomCode: string;
  role: 'player' | 'tv';
}

const params = new URLSearchParams(window.location.search);

/** `?client=p2` gives a tab its own identity, for trying a full table on one computer. */
const tag = params.get('client') || 'default';
export const invitedRoom = (params.get('room') ?? '').trim().toUpperCase();
export const openedAsTv = params.get('mode') === 'tv';

function readStorage(store: Storage, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(store: Storage, key: string, value: string | null): void {
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
  } catch {
    // Private mode: the session simply does not survive a reload.
  }
}

function randomToken(): string {
  // crypto.randomUUID needs HTTPS; getRandomValues works everywhere.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export const playerToken: string = (() => {
  const key = `vt_player_token_${tag}`;
  const saved = readStorage(localStorage, key);
  if (saved) return saved;
  const created = randomToken();
  writeStorage(localStorage, key, created);
  return created;
})();

const sessionKey = `vt_session_${tag}`;

// A phone's seat survives closing the browser. A TV is just whatever tab is open right now,
// so it stays in the tab and never takes over a second window on the same laptop.
export function loadSession(): SavedSession | null {
  const raw = readStorage(sessionStorage, sessionKey) ?? readStorage(localStorage, sessionKey);
  if (!raw) return null;
  try {
    const { roomCode, role, at } = JSON.parse(raw) as SavedSession & { at: number };
    if (Date.now() - at > MAX_AGE_MS) return null;
    if (invitedRoom && invitedRoom !== roomCode) return null;
    if (openedAsTv && role !== 'tv') return null;
    return { roomCode, role };
  } catch {
    return null;
  }
}

export function saveSession(session: SavedSession): void {
  const raw = JSON.stringify({ ...session, at: Date.now() });
  writeStorage(sessionStorage, sessionKey, raw);
  if (session.role === 'player') writeStorage(localStorage, sessionKey, raw);
  showInUrl(session);
}

export function clearSession(role: SavedSession['role'] = 'player'): void {
  writeStorage(sessionStorage, sessionKey, null);
  // Closing a TV tab must not cost the player in the next tab their seat.
  if (role === 'player') writeStorage(localStorage, sessionKey, null);
  showInUrl(null);
}

function showInUrl(session: SavedSession | null): void {
  const url = new URL(window.location.href);
  if (session) url.searchParams.set('room', session.roomCode);
  else url.searchParams.delete('room');
  if (session?.role === 'tv') url.searchParams.set('mode', 'tv');
  else url.searchParams.delete('mode');
  window.history.replaceState(null, '', url);
}

export interface Profile {
  name: string;
  avatarId: string | null;
}

export function loadProfile(): Profile {
  return {
    name: readStorage(localStorage, 'vt_nickname') ?? '',
    avatarId: readStorage(localStorage, 'vt_avatar'),
  };
}

export function saveProfile(profile: Profile): void {
  writeStorage(localStorage, 'vt_nickname', profile.name);
  if (profile.avatarId) writeStorage(localStorage, 'vt_avatar', profile.avatarId);
}
