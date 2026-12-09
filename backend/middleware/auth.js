import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const AUTH_COOKIE_NAME = 'unitrack_token';

const FALLBACK_DEV_SECRET = crypto.randomBytes(32).toString('hex');
let warnedMissingSecret = false;

export function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be configured in production.');
  }
  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn('JWT_SECRET is not set; using ephemeral development secret.');
  }
  return FALLBACK_DEV_SECRET;
}

export function getAllowedOrigins() {
  const configured = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const frontendUrl = String(process.env.FRONTEND_URL || '').trim();
  const defaults = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://uni-track-app.vercel.app',
  ];
  return Array.from(new Set([...configured, ...(frontendUrl ? [frontendUrl] : []), ...defaults]));
}

export function signAuthToken(user, rememberMe = true) {
  const payload = {
    sub: String(user._id),
    role: user.role,
    tokenVersion: user.tokenVersion || 0,
  };
  const expiresIn = rememberMe ? process.env.JWT_EXPIRES_IN || '7d' : '12h';
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

function getCookieOptions(rememberMe = true) {
  const isVercel = Boolean(process.env.VERCEL);
  const isProd = process.env.NODE_ENV === 'production' || isVercel;
  const secure = isVercel
    ? true
    : process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : isProd;
  const sameSite = isVercel
    ? 'none'
    : process.env.COOKIE_SAMESITE || (secure ? 'none' : 'lax');
  const options = {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
  };
  if (rememberMe) {
    options.maxAge = 7 * 24 * 60 * 60 * 1000;
  }
  return options;
}

export function setAuthCookie(res, token, rememberMe = true) {
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions(rememberMe));
}

export function clearAuthCookie(res) {
  const options = getCookieOptions(false);
  delete options.maxAge;
  res.clearCookie(AUTH_COOKIE_NAME, options);
}

export function getAccountAccessError(user) {
  if (!user) {
    return { status: 401, message: 'Authentication required.' };
  }
  if (user.status === 'Inactive') {
    return { status: 403, message: 'This account is inactive. Contact an administrator.' };
  }
  if (!user.isVerified) {
    return { status: 403, message: 'Please verify your email address before signing in.' };
  }
  if (user.role === 'instructor') {
    if (user.approvalStatus === 'Pending') {
      return {
        status: 403,
        message: 'Your instructor account is pending administrator approval.',
      };
    }
    if (user.approvalStatus === 'Rejected') {
      return {
        status: 403,
        message: 'Your instructor access request was rejected by an administrator.',
      };
    }
  }
  return null;
}

export async function resolveUserFromRequest(req) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return { error: { status: 401, message: 'Authentication required.' } };
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    return { error: { status: 401, message: 'Session expired or invalid. Please sign in again.' } };
  }

  const user = await User.findById(decoded.sub).select('-password');
  if (!user) {
    return { error: { status: 401, message: 'Authenticated user no longer exists.' } };
  }

  if ((user.tokenVersion || 0) !== (decoded.tokenVersion || 0)) {
    return { error: { status: 401, message: 'Session invalidated. Please sign in again.' } };
  }

  const accessError = getAccountAccessError(user);
  if (accessError) {
    return { error: accessError };
  }

  return { user };
}

export async function requireAuth(req, res, next) {
  try {
    const { user, error } = await resolveUserFromRequest(req);
    if (error) {
      return res.status(error.status).json({ message: error.message });
    }
    req.user = user;
    return next();
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

export async function optionalAuth(req, res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      req.user = null;
      return next();
    }
    const { user } = await resolveUserFromRequest(req);
    req.user = user || null;
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to perform this action.' });
    }
    return next();
  };
}

export function csrfProtection(req, res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method.toUpperCase())) {
    return next();
  }

  const origin = req.get('origin');
  if (origin && !getAllowedOrigins().includes(origin)) {
    return res.status(403).json({ message: 'Cross-origin request blocked by CSRF protection.' });
  }

  const requestedWith = req.get('x-requested-with');
  if (requestedWith !== 'UniTrack') {
    return res.status(403).json({ message: 'Missing or invalid CSRF protection header.' });
  }

  return next();
}
