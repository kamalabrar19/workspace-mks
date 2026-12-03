export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, options = {}) {
  const { method = 'GET', body } = options;
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(path, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data.error || `Permintaan gagal (${res.status})`, res.status);
  }
  return data;
}

export const api = {
  auth: {
    status: () => request('/api/auth/status'),
    setup: (payload) => request('/api/auth/setup', { method: 'POST', body: payload }),
    login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    me: () => request('/api/auth/me'),
  },
  users: {
    list: (includeInactive = false) =>
      request(`/api/users${includeInactive ? '?includeInactive=1' : ''}`),
    create: (payload) => request('/api/users', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/api/users/${id}`, { method: 'PATCH', body: payload }),
  },
  boards: {
    list: () => request('/api/boards'),
    create: (payload) => request('/api/boards', { method: 'POST', body: payload }),
    get: (id) => request(`/api/boards/${id}`),
    update: (id, payload) => request(`/api/boards/${id}`, { method: 'PATCH', body: payload }),
    toggleStar: (id) => request(`/api/boards/${id}/star`, { method: 'POST' }),
    addMember: (id, userId) =>
      request(`/api/boards/${id}/members`, { method: 'POST', body: { userId } }),
    removeMember: (id, userId) =>
      request(`/api/boards/${id}/members/${userId}`, { method: 'DELETE' }),
    activities: (id) => request(`/api/boards/${id}/activities`),
    archive: (id) => request(`/api/boards/${id}`, { method: 'DELETE' }),
  },
  lists: {
    create: (boardId, title) =>
      request(`/api/boards/${boardId}/lists`, { method: 'POST', body: { title } }),
    update: (id, payload) => request(`/api/lists/${id}`, { method: 'PATCH', body: payload }),
    move: (id, targetIndex) =>
      request(`/api/lists/${id}/move`, { method: 'PATCH', body: { targetIndex } }),
  },
  labels: {
    list: (boardId) => request(`/api/boards/${boardId}/labels`),
    create: (boardId, payload) =>
      request(`/api/boards/${boardId}/labels`, { method: 'POST', body: payload }),
    update: (labelId, payload) =>
      request(`/api/labels/${labelId}`, { method: 'PATCH', body: payload }),
    remove: (labelId) => request(`/api/labels/${labelId}`, { method: 'DELETE' }),
  },
  cards: {
    get: (id) => request(`/api/cards/${id}`),
    create: (listId, payload) =>
      request(`/api/lists/${listId}/cards`, { method: 'POST', body: payload }),
    update: (id, payload) => request(`/api/cards/${id}`, { method: 'PATCH', body: payload }),
    move: (id, targetListId, targetIndex) =>
      request(`/api/cards/${id}/move`, {
        method: 'PATCH',
        body: { targetListId, targetIndex },
      }),
    setAssignees: (id, userIds) =>
      request(`/api/cards/${id}/assignees`, { method: 'PUT', body: { userIds } }),
    setStickers: (id, stickers) =>
      request(`/api/cards/${id}/stickers`, { method: 'PUT', body: { stickers } }),
    setLabels: (id, labelIds) =>
      request(`/api/cards/${id}/labels`, { method: 'PUT', body: { labelIds } }),
    setCover: (id, payload) =>
      request(`/api/cards/${id}/cover`, { method: 'PATCH', body: payload }),
    setDue: (id, payload) =>
      request(`/api/cards/${id}/due`, { method: 'PATCH', body: payload }),
    remove: (id) => request(`/api/cards/${id}`, { method: 'DELETE' }),
  },
  checklists: {
    create: (cardId, title) =>
      request(`/api/cards/${cardId}/checklists`, { method: 'POST', body: { title } }),
    update: (checklistId, title) =>
      request(`/api/checklists/${checklistId}`, { method: 'PATCH', body: { title } }),
    remove: (checklistId) =>
      request(`/api/checklists/${checklistId}`, { method: 'DELETE' }),
    addItem: (checklistId, text) =>
      request(`/api/checklists/${checklistId}/items`, { method: 'POST', body: { text } }),
    updateItem: (itemId, payload) =>
      request(`/api/checklist-items/${itemId}`, { method: 'PATCH', body: payload }),
    removeItem: (itemId) =>
      request(`/api/checklist-items/${itemId}`, { method: 'DELETE' }),
  },
  comments: {
    list: (cardId) => request(`/api/cards/${cardId}/comments`),
    create: (cardId, content) =>
      request(`/api/cards/${cardId}/comments`, { method: 'POST', body: { content } }),
    update: (commentId, content) =>
      request(`/api/comments/${commentId}`, { method: 'PATCH', body: { content } }),
    remove: (commentId) => request(`/api/comments/${commentId}`, { method: 'DELETE' }),
  },
};
