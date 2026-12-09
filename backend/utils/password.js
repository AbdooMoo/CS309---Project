import crypto from 'crypto';
import bcrypt from 'bcryptjs';

const BCRYPT_HASH_REGEX = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
const BCRYPT_ROUNDS = 12;

export function isBcryptHash(value) {
  return BCRYPT_HASH_REGEX.test(String(value || ''));
}

export function validatePasswordPolicy(password) {
  if (!password || typeof password !== 'string') {
    return { valid: false, message: 'Password is required.' };
  }
  if (password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters long.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number.' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one special character.' };
  }
  return { valid: true };
}

export async function hashPassword(plainPassword) {
  return bcrypt.hash(String(plainPassword), BCRYPT_ROUNDS);
}

export async function verifyAndMigratePassword(userDoc, candidatePassword) {
  if (!userDoc || !userDoc.password || !candidatePassword) {
    return false;
  }

  const stored = String(userDoc.password);
  const candidate = String(candidatePassword);

  if (isBcryptHash(stored)) {
    return bcrypt.compare(candidate, stored);
  }

  const storedBuf = Buffer.from(stored, 'utf8');
  const candidateBuf = Buffer.from(candidate, 'utf8');
  const matches =
    storedBuf.length === candidateBuf.length &&
    crypto.timingSafeEqual(storedBuf, candidateBuf);

  if (!matches) {
    return false;
  }

  userDoc.password = await hashPassword(candidate);
  await userDoc.save();
  return true;
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}
