import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5005/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('portal_token') || localStorage.getItem('adminToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      if (!window.location.pathname.includes('/login')) {
        localStorage.removeItem('adminToken');
        localStorage.removeItem('portal_token');
        window.location.href = '/email/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  verify: () => api.get('/auth/verify'),
};

export const appsAPI = {
  list: () => api.get('/apps'),
  get: (id) => api.get(`/apps/${id}`),
  create: (data) => api.post('/apps', data),
  update: (id, data) => api.patch(`/apps/${id}`, data),
  regenerateSecret: (id) => api.post(`/apps/${id}/regenerate-secret`),
  delete: (id) => api.delete(`/apps/${id}`),
};

export const settingsAPI = {
  get: () => api.get('/settings'),
  update: (data) => api.put('/settings', data),
};

export const smtpAPI = {
  list: () => api.get('/smtp'),
  get: (id) => api.get(`/smtp/${id}`),
  create: (data) => api.post('/smtp', data),
  update: (id, data) => api.put(`/smtp/${id}`, data),
  delete: (id) => api.delete(`/smtp/${id}`),
  test: (id, recipientEmail) => api.post(`/smtp/${id}/test${recipientEmail ? `?recipient_email=${recipientEmail}` : ''}`),
  setDefault: (id) => api.post(`/smtp/${id}/set-default`),
};

export const templatesAPI = {
  list: (category, search) => {
    const params = new URLSearchParams();
    if (category) params.append('category', category);
    if (search) params.append('search', search);
    return api.get(`/templates?${params.toString()}`);
  },
  get: (id) => api.get(`/templates/${id}`),
  create: (data) => api.post('/templates', data),
  update: (id, data) => api.put(`/templates/${id}`, data),
  delete: (id) => api.delete(`/templates/${id}`),
  preview: (id, variables) => api.post(`/templates/${id}/preview`, { variables }),
  duplicate: (id) => api.post(`/templates/${id}/duplicate`),
};

const extractErrorMessage = (payload, fallback) => {
  const detail = payload?.detail;
  if (typeof detail === 'string' && detail) return detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join('; ');
  }
  return fallback;
};

const parseSseBlock = (block) => {
  const dataLines = [];
  for (const line of block.split('\n')) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0) return null;
  return JSON.parse(dataLines.join('\n'));
};

const streamPost = async (path, body, { onEvent, signal } = {}) => {
  const token = localStorage.getItem('portal_token') || localStorage.getItem('adminToken');
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  });

  if (response.status === 401) {
    if (!window.location.pathname.includes('/login')) {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('portal_token');
      window.location.href = '/email/login';
    }
    throw new Error('Authentication required.');
  }

  if (!response.ok) {
    const errPayload = await response.json().catch(() => null);
    throw new Error(extractErrorMessage(errPayload, `Request failed with status ${response.status}`));
  }

  if (!response.body) {
    throw new Error('Streaming response is not supported in this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const flushBlocks = (flushAll = false) => {
    const normalized = buffer.replace(/\r\n/g, '\n');
    const parts = normalized.split('\n\n');
    buffer = flushAll ? '' : (parts.pop() ?? '');

    for (const part of parts) {
      if (!part.trim()) continue;
      const parsed = parseSseBlock(part);
      if (parsed && onEvent) {
        onEvent(parsed);
      }
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        buffer += decoder.decode();
        flushBlocks(true);
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      flushBlocks(false);
    }
  } finally {
    try {
      await reader.cancel();
    } catch {
      // Stream already closed
    }
  }
};

export const sendAPI = {
  sendTemplated: (data) => api.post('/send', data),
  sendRaw: (data) => api.post('/send/raw', data),
  sendBulk: (data) => api.post('/send/bulk', data),
  sendBulkRaw: (data) => api.post('/send/bulk/raw', data),
  sendBulkStream: (data, options) => streamPost('/send/bulk/stream', data, options),
  sendBulkRawStream: (data, options) => streamPost('/send/bulk/raw/stream', data, options),
  sendBulkUpload: (formData) =>
    api.post('/send/bulk/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export const otpAPI = {
  generate: (data) => api.post('/otp/generate', data),
  verify: (data) => api.post('/otp/verify', data),
};

export const logsAPI = {
  list: (params) => api.get('/logs', { params }),
  stats: () => api.get('/logs/stats'),
  summary: () => api.get('/logs/summary'),
};

export default api;
