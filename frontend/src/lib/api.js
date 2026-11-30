import { API_BASE_URL } from './urls';

const buildUrl = (endpoint) => {
  const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE_URL}${normalizedEndpoint}`;
};

const getErrorMessage = (payload, fallback = 'Request failed') => {
  if (!payload || typeof payload !== 'object') return fallback;

  if (typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message;
  }

  if (typeof payload.error === 'string' && payload.error.trim()) {
    return payload.error;
  }

  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    const firstMessage = payload.errors[0]?.message || payload.errors[0];
    if (typeof firstMessage === 'string' && firstMessage.trim()) {
      return firstMessage;
    }
  }

  if (typeof payload.detail === 'string' && payload.detail.trim()) {
    return payload.detail;
  }

  return fallback;
};

// Credential endpoints return 401 for bad credentials, not an expired session.
const CREDENTIAL_ENDPOINTS = ['/login', '/register', '/logout'];
let unauthorizedHandler = null;

// AuthContext registers this to end the session when the backend reports the
// auth cookie is missing, expired, or invalid.
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

async function request(endpoint, options = {}) {
  const config = {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  };

  if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
    config.body = JSON.stringify(config.body);
  }

  try {
    const res = await fetch(buildUrl(endpoint), config);
    let data = {};

    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (!res.ok) {
      const error = new Error(getErrorMessage(data, 'Request failed'));
      error.status = res.status;
      error.code = data?.code;
      if (res.status === 401 && !CREDENTIAL_ENDPOINTS.includes(endpoint)) {
        unauthorizedHandler?.(error);
      }
      throw error;
    }

    return data;
  } catch (error) {
    if (error instanceof TypeError || error?.message === 'Failed to fetch') {
      throw new Error('Unable to connect to the server. Please check your internet connection.');
    }

    throw error;
  }
}

export const api = {
  // Auth
  login: (credentials) =>
    request('/login', { method: 'POST', body: credentials }),

  logout: () => request('/logout', { method: 'POST' }),

  register: (data) => request('/register', { method: 'POST', body: data }),

  getProfile: () => request('/profile'),

  createProfile: (data) => request('/profile', { method: 'POST', body: data }),

  updateProfile: (data) => request('/profile', { method: 'PUT', body: data }),

  // Chats
  getProfiles: (learnId) => request(`/chat/profiles/${learnId}`),

  // The server lists the signed-in user's chats; the id only fills the route.
  getConversations: (profileId) => request(`/chat/${profileId}`),

  getChatMessages: (chatId) => request(`/chat/messages?chat_id=${chatId}`),

  checkChat: (chatId) => request(`/checkChat?chat_id=${chatId}`),

  createChat: (data) => request('/chat', { method: 'POST', body: data }),

  deleteChat: (chatId) => request(`/chat/${chatId}`, { method: 'DELETE' }),

  deleteChatForProfile: (chatId) =>
    request('/chat_profile', { method: 'PUT', body: { chat_id: chatId } }),

  updateChatName: (chatId, data) =>
    request(`/chat/${chatId}`, { method: 'PUT', body: data }),

  // Messages
  sendMessage: (data) =>
    request('/chat/message', { method: 'POST', body: data }),

  removeMessageFor: (messageId) =>
    request('/removeMessageFor', {
      method: 'PUT',
      body: { message_id: messageId },
    }),

  deleteMessage: (messageId) =>
    request(`/message/${messageId}`, { method: 'DELETE' }),

  translate: (data) => request('/translate', { method: 'POST', body: data }),

  getProfileByUsername: (username) => request(`/profiles/${username}`),
};
