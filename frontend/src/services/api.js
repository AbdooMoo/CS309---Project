function normalizeApiBaseUrl(rawUrl) {
  if (
    typeof window !== 'undefined' &&
    window.location.hostname === 'uni-track-app.vercel.app'
  ) {
    return '/api';
  }
  const cleaned = String(rawUrl || '')
    .trim()
    .replace(/^[~"'\s]+/, '')
    .replace(/["'\s]+$/, '')
    .replace(/\/+$/, '');
  if (!cleaned) return '/api';
  if (cleaned === '/api' || cleaned.endsWith('/api')) return cleaned;
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    return `${cleaned}/api`;
  }
  return cleaned;
}

const API_BASE_URL = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);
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
      credentials: 'include',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function sendRequest(baseUrl, endpoint, options) {
  const response = await fetchWithTimeout(`${baseUrl}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'UniTrack',
      ...(options.headers || {}),
    },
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
          const err = new Error(data.message);
          err.status = response.status;
          err.data = data;
          throw err;
        }

        if (response.status >= 500 || response.status === 404) {
          lastError = new Error('Unable to reach the backend server. Make sure Back End is running on port 5000.');
          continue;
        }

        const err = new Error(`Request failed (${response.status})`);
        err.status = response.status;
        throw err;
      } catch (error) {
        if (error.name === 'AbortError') {
          lastError = new Error('Server request timed out. Please try again.');
        } else if (
          error.message &&
          !error.message.includes('Failed to fetch') &&
          !error.message.includes('Unable to reach')
        ) {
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
  resendVerification: (payload) =>
    apiRequest('/users/resend-verification', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest('/users/me'),
  logout: () =>
    apiRequest('/users/logout', {
      method: 'POST',
    }),
  forgotPassword: (payload) =>
    apiRequest('/users/forgot-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetPassword: (payload) =>
    apiRequest('/users/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload) =>
    apiRequest('/users/change-password', {
      method: 'PUT',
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
    apiRequest('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createByAdmin: (payload) =>
    apiRequest('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateApproval: (id, approvalStatus) =>
    apiRequest(`/users/${id}/approval`, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus }),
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

function buildOwnerQuery(params = {}) {
  const qs = new URLSearchParams();
  if (params.userId) qs.set('userId', params.userId);
  if (params.email) qs.set('email', params.email);
  if (params.clientId) qs.set('clientId', params.clientId);
  if (params.ownerKey) qs.set('ownerKey', params.ownerKey);
  const queryStr = qs.toString();
  return queryStr ? `?${queryStr}` : '';
}

function createCourseListApi(basePath) {
  return {
    get: (params = {}) => apiRequest(`${basePath}${buildOwnerQuery(params)}`),
    toggle: (payload) =>
      apiRequest(`${basePath}/toggle`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    addItem: (payload) =>
      apiRequest(`${basePath}/items`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    removeItem: (courseCode, params = {}) =>
      apiRequest(`${basePath}/items/${encodeURIComponent(courseCode)}${buildOwnerQuery(params)}`, {
        method: 'DELETE',
      }),
    replace: (payload) =>
      apiRequest(basePath, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    clear: (params = {}) =>
      apiRequest(`${basePath}${buildOwnerQuery(params)}`, {
        method: 'DELETE',
      }),
    merge: (payload) =>
      apiRequest(`${basePath}/merge`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  };
}

export const cartApi = createCourseListApi('/cart');
export const favoritesApi = createCourseListApi('/favorites');
