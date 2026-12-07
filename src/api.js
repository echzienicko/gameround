async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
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

export const api = {
  getState: () => request('/api/state'),
  addPlayer: (name) =>
    request('/api/players', { method: 'POST', body: { name } }),
  removePlayer: (id) =>
    request(`/api/players/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  startSession: () => request('/api/start', { method: 'POST' }),
  setCourtLimit: (courtLimit) =>
    request('/api/settings', { method: 'PATCH', body: { courtLimit } }),
  generateRound: () => request('/api/rounds', { method: 'POST' }),
  undoRound: () => request('/api/rounds/last', { method: 'DELETE' }),
  setWinner: (gameId, winner) =>
    request(`/api/games/${encodeURIComponent(gameId)}`, {
      method: 'PATCH',
      body: { winner },
    }),
  reset: (clearPlayers = false) =>
    request('/api/reset', { method: 'POST', body: { clearPlayers } }),
};
