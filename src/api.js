const keyStore = (id) => `gameround:key:${id}`;
const recentStore = 'gameround:recent-sessions';

export function getSessionKey(id) {
  try {
    return localStorage.getItem(keyStore(id));
  } catch {
    return null;
  }
}

export function saveSessionKey(id, key) {
  try {
    localStorage.setItem(keyStore(id), key);
  } catch {
    // Private mode can block storage; the session still works this tab.
  }
}

export function rememberSession(id, role) {
  try {
    const raw = JSON.parse(localStorage.getItem(recentStore) ?? '[]');
    const next = [
      { id, role, at: Date.now() },
      ...raw.filter((entry) => entry.id !== id),
    ].slice(0, 8);
    localStorage.setItem(recentStore, JSON.stringify(next));
  } catch {
    // Non-fatal.
  }
}

export function getRecentSessions() {
  try {
    return JSON.parse(localStorage.getItem(recentStore) ?? '[]');
  } catch {
    return [];
  }
}

async function request(path, { method = 'GET', body, sessionId } = {}) {
  let response;
  try {
    const headers = body ? { 'Content-Type': 'application/json' } : {};
    if (sessionId) {
      const key = getSessionKey(sessionId);
      if (key) headers['X-Session-Key'] = key;
    }
    response = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      'No connection — reconnect to the server and try again.',
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response; fall through to the status-based error.
  }

  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed (${response.status}).`);
  }

  return data;
}

const sessionPath = (id, suffix = '') =>
  `/api/sessions/${encodeURIComponent(id)}${suffix}`;

export const api = {
  createSession: () => request('/api/sessions', { method: 'POST' }),
  getSession: (id) => request(sessionPath(id), { sessionId: id }),
  addPlayer: (id, name) =>
    request(sessionPath(id, '/players'), {
      method: 'POST',
      body: { name },
      sessionId: id,
    }),
  removePlayer: (id, playerId) =>
    request(sessionPath(id, `/players/${encodeURIComponent(playerId)}`), {
      method: 'DELETE',
      sessionId: id,
    }),
  startSession: (id) =>
    request(sessionPath(id, '/start'), { method: 'POST', sessionId: id }),
  setCourtLimit: (id, courtLimit) =>
    request(sessionPath(id, '/settings'), {
      method: 'PATCH',
      body: { courtLimit },
      sessionId: id,
    }),
  generateRound: (id) =>
    request(sessionPath(id, '/rounds'), { method: 'POST', sessionId: id }),
  startCourt: (id, court) =>
    request(sessionPath(id, `/courts/${court}/next`), {
      method: 'POST',
      sessionId: id,
    }),
  createManualRound: (id, games) =>
    request(sessionPath(id, '/rounds/manual'), {
      method: 'POST',
      body: { games },
      sessionId: id,
    }),
  undoRound: (id) =>
    request(sessionPath(id, '/rounds/last'), {
      method: 'DELETE',
      sessionId: id,
    }),
  setWinner: (id, gameId, winner) =>
    request(sessionPath(id, `/games/${encodeURIComponent(gameId)}`), {
      method: 'PATCH',
      body: { winner },
      sessionId: id,
    }),
  reset: (id, clearPlayers = false) =>
    request(sessionPath(id, '/reset'), {
      method: 'POST',
      body: { clearPlayers },
      sessionId: id,
    }),
  legacyStatus: () => request('/api/legacy-status'),
  migrateLegacy: () => request('/api/legacy-migrate', { method: 'POST' }),
};
