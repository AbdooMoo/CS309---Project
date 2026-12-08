const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const FALLBACK_API_URL = 'http://localhost:5000/api';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithTimeout(url, options, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function sendRequest(baseUrl, endpoint, options) {
  const response = await fetchWithTimeout(`${baseUrl}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  return { response, data };
}

async function apiRequest(endpoint, options = {}) {
  const bases = API_BASE_URL.startsWith('http')
    ? [API_BASE_URL]
    : [API_BASE_URL, FALLBACK_API_URL];

  let lastError = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    for (const base of bases) {
      try {
        const { response, data } = await sendRequest(base, endpoint, options);

        if (response.ok) {
          return data;
        }

        if (data && data.message) {
          throw new Error(data.message);
        }

        if (response.status >= 500 || response.status === 404) {
          lastError = new Error('Unable to reach the backend server. Make sure Back End is running on port 5000.');
          continue;
        }

        throw new Error(`Request failed (${response.status})`);
      } catch (error) {
        if (error.name === 'AbortError') {
          lastError = new Error('Server request timed out. Please try again.');
        } else if (error.message && !error.message.includes('Failed to fetch') && !error.message.includes('Unable to reach')) {
          throw error;
        } else {
          lastError = error;
        }
      }
    }

    if (attempt === 0) {
      await wait(400);
    }
  }

  throw lastError || new Error('Unable to connect to the server. Please check that the Back End is running.');
}

export const authApi = {
  login: (credentials) =>
    apiRequest('/users/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
  register: (payload) =>
    apiRequest('/users/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyEmail: (payload) =>
    apiRequest('/users/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const usersApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    if (params?.role) query.set('role', params.role);
    if (params?.search && String(params.search).trim()) {
      query.set('search', String(params.search).trim());
    }
    const qs = query.toString();
    return apiRequest(`/users${qs ? `?${qs}` : ''}`);
  },
  getById: (id, email) =>
    apiRequest(`/users/${id}${email ? `?email=${encodeURIComponent(email)}` : ''}`),
  getByCode: (universityId) => apiRequest(`/users/by-code/${encodeURIComponent(universityId)}`),
  create: (payload) =>
    apiRequest('/users/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  enrollCourse: (id, courseCode, userMeta = {}) =>
    apiRequest(`/users/${id}/enroll`, {
      method: 'POST',
      body: JSON.stringify({ courseCode, ...userMeta }),
    }),
  unenrollCourse: (id, courseCode, userMeta = {}) => {
    const qs = userMeta?.email ? `?email=${encodeURIComponent(userMeta.email)}` : '';
    return apiRequest(`/users/${id}/enroll/${encodeURIComponent(courseCode)}${qs}`, {
      method: 'DELETE',
    });
  },
  remove: (id) =>
    apiRequest(`/users/${id}`, {
      method: 'DELETE',
    }),
};

export const coursesApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    if (params?.search && String(params.search).trim()) {
      query.set('search', String(params.search).trim());
    }
    const qs = query.toString();
    return apiRequest(`/courses${qs ? `?${qs}` : ''}`);
  },
  create: (payload) =>
    apiRequest('/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/courses/${id}`, {
      method: 'DELETE',
    }),
};

export const sessionsApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    if (params?.search && String(params.search).trim()) {
      query.set('search', String(params.search).trim());
    }
    const qs = query.toString();
    return apiRequest(`/sessions${qs ? `?${qs}` : ''}`);
  },
  create: (payload) =>
    apiRequest('/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/sessions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/sessions/${id}`, {
      method: 'DELETE',
    }),
};

export const attendanceApi = {
  getAll: (params = '') => {
    if (typeof params === 'string') {
      return apiRequest(`/attendance${params}`);
    }
    const query = new URLSearchParams();
    if (params?.courseCode) query.set('courseCode', params.courseCode);
    if (params?.sessionId) query.set('sessionId', params.sessionId);
    if (params?.studentId) query.set('studentId', params.studentId);
    if (params?.search && String(params.search).trim()) {
      query.set('search', String(params.search).trim());
    }
    const qs = query.toString();
    return apiRequest(`/attendance${qs ? `?${qs}` : ''}`);
  },
  create: (payload) =>
    apiRequest('/attendance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  checkIn: (payload) =>
    apiRequest('/attendance/checkin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/attendance/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/attendance/${id}`, {
      method: 'DELETE',
    }),
};

export const reviewsApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    if (params.includeAll) query.set('includeAll', 'true');
    if (params.status) query.set('status', params.status);
    if (params.search && String(params.search).trim()) {
      query.set('search', String(params.search).trim());
    }
    const qs = query.toString();
    return apiRequest(`/reviews${qs ? `?${qs}` : ''}`);
  },
  create: (payload) =>
    apiRequest('/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStatus: (id, payload) =>
    apiRequest(`/reviews/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/reviews/${id}`, {
      method: 'DELETE',
    }),
};

function buildCartQuery(params = {}) {
  const qs = new URLSearchParams();
  if (params.userId) qs.set('userId', params.userId);
  if (params.email) qs.set('email', params.email);
  if (params.clientId) qs.set('clientId', params.clientId);
  if (params.ownerKey) qs.set('ownerKey', params.ownerKey);
  const queryStr = qs.toString();
  return queryStr ? `?${queryStr}` : '';
}

export const cartApi = {
  get: (params = {}) => apiRequest(`/cart${buildCartQuery(params)}`),
  toggle: (payload) =>
    apiRequest('/cart/toggle', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addItem: (payload) =>
    apiRequest('/cart/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeItem: (courseCode, params = {}) =>
    apiRequest(`/cart/items/${encodeURIComponent(courseCode)}${buildCartQuery(params)}`, {
      method: 'DELETE',
    }),
  replace: (payload) =>
    apiRequest('/cart', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  clear: (params = {}) =>
    apiRequest(`/cart${buildCartQuery(params)}`, {
      method: 'DELETE',
    }),
  merge: (payload) =>
    apiRequest('/cart/merge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
