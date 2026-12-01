export function getInitials(name) {
  if (!name || typeof name !== 'string') return 'A';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}

export function formatRoleLabel(role) {
  if (!role) return 'User';
  const lower = String(role).toLowerCase();
  if (lower === 'admin') return 'Administrator';
  if (lower === 'instructor') return 'Instructor';
  if (lower === 'student') return 'Student';
  return role;
}

export function formatDate(value) {
  if (!value) return 'Not available';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return 'Not available';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function normalizeText(value) {
  return (value ?? '').toString().trim().toLowerCase();
}

export function matchesSearch(fields, query) {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return true;
  return fields.some((field) => normalizeText(field).includes(normalizedQuery));
}

export function getRecordTimestamp(record) {
  if (!record) return 0;
  const candidate = record.updatedAt || record.checkedInAt || record.createdAt;
  if (!candidate) return 0;
  const time = new Date(candidate).getTime();
  return Number.isNaN(time) ? 0 : time;
}
