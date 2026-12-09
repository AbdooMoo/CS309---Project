import crypto from 'crypto';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Course from '../models/Course.js';
import AttendanceRecord from '../models/AttendanceRecord.js';
import Cart from '../models/Cart.js';
import Favorite from '../models/Favorite.js';
import OtpToken from '../models/OtpToken.js';
import PendingRegistration from '../models/PendingRegistration.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import {
  hashPassword,
  verifyAndMigratePassword,
  validatePasswordPolicy,
  hashToken,
} from '../utils/password.js';
import {
  sendOtpEmail,
  sendPasswordResetEmail,
  isEmailConfigured,
} from '../utils/mailer.js';
import { validateProfileImagePayload } from '../utils/imageValidation.js';
import {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  getAccountAccessError,
} from '../middleware/auth.js';

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const PENDING_REGISTRATION_EXPIRY_MS = 30 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const RESET_TOKEN_EXPIRY_MS = 15 * 60 * 1000;

function sanitizeUserDoc(user) {
  if (!user) return null;
  const obj = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.tokenVersion;
  if (user.enrollmentDates instanceof Map) {
    obj.enrollmentDates = Object.fromEntries(user.enrollmentDates.entries());
  }
  if (obj.role === 'instructor' && !obj.approvalStatus) {
    obj.approvalStatus = 'Approved';
  }
  return obj;
}

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function getFrontendBaseUrl() {
  return String(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

async function createAndSendOtp(email, fullName) {
  const cleanEmail = email.toLowerCase().trim();
  await OtpToken.updateMany(
    { email: cleanEmail, usedAt: null },
    { $set: { usedAt: new Date() } }
  );

  const otp = generateSixDigitOtp();
  const otpRecord = await OtpToken.create({
    email: cleanEmail,
    otpHash: hashToken(otp),
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
    attempts: 0,
  });

  try {
    return await sendOtpEmail({ to: cleanEmail, fullName, otp });
  } catch (error) {
    await OtpToken.deleteOne({ _id: otpRecord._id });
    throw error;
  }
}

export async function registerUser(req, res) {
  let createdPending = null;
  try {
    const {
      fullName,
      email,
      password,
      accountType,
      role,
      universityId,
      department,
      academicYear,
      phone,
      jobTitle,
    } = req.body;

    if (!fullName || !String(fullName).trim() || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }

    const passwordCheck = validatePasswordPolicy(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ message: passwordCheck.message });
    }

    const requestedType = String(accountType || role || 'student').toLowerCase().trim();
    if (requestedType === 'admin') {
      return res.status(403).json({ message: 'Administrator accounts cannot be registered publicly.' });
    }
    if (requestedType !== 'student' && requestedType !== 'instructor') {
      return res.status(400).json({ message: 'Invalid account type selected.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({
        message: 'Email service is not configured. Unable to send verification code.',
      });
    }

    const assignedRole = requestedType === 'instructor' ? 'instructor' : 'student';
    const approvalStatus = assignedRole === 'instructor' ? 'Pending' : 'Approved';
    const hashedPassword = await hashPassword(password);

    const registrationPayload = {
      fullName: String(fullName).trim(),
      email: cleanEmail,
      password: hashedPassword,
      role: assignedRole,
      approvalStatus,
      universityId: universityId ? String(universityId).trim() : '',
      department: department ? String(department).trim() : 'Computer Science',
      academicYear:
        assignedRole === 'student'
          ? academicYear
            ? String(academicYear).trim()
            : '1st Year (Freshman)'
          : '',
      phone: phone ? String(phone).trim() : '',
      jobTitle:
        assignedRole === 'instructor'
          ? jobTitle
            ? String(jobTitle).trim()
            : 'Faculty Instructor'
          : '',
      expiresAt: new Date(Date.now() + PENDING_REGISTRATION_EXPIRY_MS),
    };

    const existingPending = await PendingRegistration.findOne({ email: cleanEmail });
    if (existingPending) {
      Object.assign(existingPending, registrationPayload);
      await existingPending.save();
    } else {
      createdPending = await PendingRegistration.create(registrationPayload);
    }

    const mailResult = await createAndSendOtp(cleanEmail, registrationPayload.fullName);

    const responseBody = {
      message: 'Verification code sent. Please check your email to complete registration.',
      email: cleanEmail,
      role: assignedRole,
      approvalStatus,
    };
    if (process.env.NODE_ENV !== 'production' && mailResult?.previewUrl) {
      responseBody.previewUrl = mailResult.previewUrl;
    }

    return res.status(201).json(responseBody);
  } catch (error) {
    if (createdPending?._id) {
      await PendingRegistration.deleteOne({ _id: createdPending._id }).catch(() => {});
    }
    return res.status(error.status || 500).json({
      message: error.message || 'Registration failed. Please try again.',
    });
  }
}

export async function verifyUserEmail(req, res) {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ message: 'Email and verification code are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanCode = String(code).trim();
    const existingUser = await User.findOne({ email: cleanEmail });

    if (existingUser && existingUser.isVerified) {
      return res.status(400).json({ message: 'Email is already verified. Please sign in.' });
    }

    let pending = null;
    if (!existingUser) {
      pending = await PendingRegistration.findOne({ email: cleanEmail }).select('+password');
      if (!pending) {
        return res.status(404).json({ message: 'No pending registration found for this email.' });
      }
      if (pending.expiresAt && pending.expiresAt.getTime() < Date.now()) {
        await PendingRegistration.deleteOne({ _id: pending._id });
        return res.status(400).json({
          message: 'Registration session has expired. Please sign up again.',
        });
      }
    }

    const otpRecord = await OtpToken.findOne({ email: cleanEmail, usedAt: null }).sort({
      createdAt: -1,
    });

    if (!otpRecord) {
      return res.status(400).json({
        message: 'No active verification code found. Please request a new code.',
      });
    }

    if (otpRecord.expiresAt.getTime() < Date.now()) {
      otpRecord.usedAt = new Date();
      await otpRecord.save();
      return res.status(400).json({
        message: 'Verification code has expired. Please request a new code.',
      });
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      return res.status(429).json({
        message: 'Too many incorrect attempts. Please request a new verification code.',
      });
    }

    const providedHash = Buffer.from(hashToken(cleanCode), 'utf8');
    const storedHash = Buffer.from(otpRecord.otpHash, 'utf8');
    const isMatch =
      providedHash.length === storedHash.length &&
      crypto.timingSafeEqual(providedHash, storedHash);

    if (!isMatch) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - otpRecord.attempts);
      return res.status(400).json({
        message:
          remaining > 0
            ? `Invalid verification code. ${remaining} attempt(s) remaining.`
            : 'Too many incorrect attempts. Please request a new verification code.',
      });
    }

    otpRecord.usedAt = new Date();
    await otpRecord.save();

    let user = existingUser;
    if (user) {
      user.isVerified = true;
      await user.save();
    } else {
      try {
        user = await User.create({
          fullName: pending.fullName,
          email: pending.email,
          password: pending.password,
          role: pending.role,
          approvalStatus: pending.approvalStatus,
          universityId: pending.universityId,
          department: pending.department,
          academicYear: pending.academicYear,
          phone: pending.phone,
          jobTitle: pending.jobTitle,
          isVerified: true,
          status: 'Active',
        });
      } catch (createError) {
        if (createError?.code === 11000) {
          return res.status(409).json({ message: 'An account with this email already exists.' });
        }
        throw createError;
      }
      await PendingRegistration.deleteOne({ _id: pending._id });
    }

    if (user.role === 'instructor' && user.approvalStatus === 'Pending') {
      return res.status(200).json({
        message:
          'Email verified! Your instructor access request is awaiting administrator approval.',
        pendingApproval: true,
        user: sanitizeUserDoc(user),
      });
    }

    if (user.role === 'instructor' && user.approvalStatus === 'Rejected') {
      return res.status(403).json({
        message: 'Your instructor access request was rejected by an administrator.',
        pendingApproval: false,
      });
    }

    const token = signAuthToken(user, true);
    setAuthCookie(res, token, true);

    return res.status(200).json({
      message: 'Email verified successfully.',
      pendingApproval: false,
      user: sanitizeUserDoc(user),
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function resendVerification(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });
    if (user && user.isVerified) {
      return res.status(400).json({ message: 'Email is already verified. Please sign in.' });
    }

    let pending = null;
    if (!user) {
      pending = await PendingRegistration.findOne({ email: cleanEmail });
      if (!pending) {
        return res.status(404).json({ message: 'No pending registration found with this email address.' });
      }
      if (pending.expiresAt && pending.expiresAt.getTime() < Date.now()) {
        await PendingRegistration.deleteOne({ _id: pending._id });
        return res.status(400).json({
          message: 'Registration session has expired. Please sign up again.',
        });
      }
    }

    const latestOtp = await OtpToken.findOne({ email: cleanEmail }).sort({ createdAt: -1 });
    if (latestOtp) {
      const elapsed = Date.now() - new Date(latestOtp.createdAt).getTime();
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          message: `Please wait ${retryAfterSeconds} seconds before requesting a new code.`,
          retryAfterSeconds,
        });
      }
    }

    const target = user || pending;
    const mailResult = await createAndSendOtp(cleanEmail, target.fullName);

    if (pending) {
      pending.expiresAt = new Date(Date.now() + PENDING_REGISTRATION_EXPIRY_MS);
      await pending.save();
    }

    const responseBody = {
      message: 'A new 6-digit verification code has been sent to your email.',
    };
    if (process.env.NODE_ENV !== 'production' && mailResult?.previewUrl) {
      responseBody.previewUrl = mailResult.previewUrl;
    }

    return res.status(200).json(responseBody);
  } catch (error) {
    return res.status(error.status || 500).json({
      message: error.message || 'Failed to resend verification code.',
    });
  }
}

export async function loginUser(req, res) {
  try {
    const { email, password, rememberMe = true } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail }).select('+password');

    if (!user) {
      const pending = await PendingRegistration.findOne({
        email: cleanEmail,
        expiresAt: { $gt: new Date() },
      }).select('+password');
      if (pending && (await verifyAndMigratePassword(pending, password))) {
        return res.status(403).json({
          message: 'Please verify your email address before signing in.',
          requiresVerification: true,
        });
      }
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const passwordValid = await verifyAndMigratePassword(user, password);
    if (!passwordValid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const accessError = getAccountAccessError(user);
    if (accessError) {
      return res.status(accessError.status).json({
        message: accessError.message,
        requiresVerification: !user.isVerified,
        approvalStatus: user.approvalStatus,
      });
    }

    const token = signAuthToken(user, Boolean(rememberMe));
    setAuthCookie(res, token, Boolean(rememberMe));

    return res.status(200).json({
      message: 'Login successful',
      user: sanitizeUserDoc(user),
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function getCurrentUser(req, res) {
  return res.status(200).json({ user: sanitizeUserDoc(req.user) });
}

export async function logoutUser(req, res) {
  clearAuthCookie(res);
  return res.status(200).json({ message: 'Signed out successfully.' });
}

export async function forgotPassword(req, res) {
  const genericMessage =
    'If an account with this email exists, a password reset link will be sent.';

  try {
    const { email } = req.body;
    if (!email || !String(email).trim()) {
      return res.status(400).json({ message: 'Email is required.' });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({
        message: 'Email service is not configured. Unable to send password reset link.',
      });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });

    if (user && user.status !== 'Inactive') {
      await PasswordResetToken.updateMany(
        { email: cleanEmail, usedAt: null },
        { $set: { usedAt: new Date() } }
      );

      const rawToken = crypto.randomBytes(32).toString('hex');
      const resetRecord = await PasswordResetToken.create({
        email: cleanEmail,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + RESET_TOKEN_EXPIRY_MS),
      });

      const resetUrl = `${getFrontendBaseUrl()}/reset-password?token=${rawToken}`;
      try {
        await sendPasswordResetEmail({
          to: cleanEmail,
          fullName: user.fullName,
          resetUrl,
        });
      } catch (mailError) {
        await PasswordResetToken.deleteOne({ _id: resetRecord._id });
        return res.status(mailError.status || 503).json({
          message: mailError.message || 'Unable to send password reset email.',
        });
      }
    }

    return res.status(200).json({ message: genericMessage });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function resetPassword(req, res) {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ message: 'Reset token and new password are required.' });
    }

    const policy = validatePasswordPolicy(newPassword);
    if (!policy.valid) {
      return res.status(400).json({ message: policy.message });
    }

    const tokenHashValue = hashToken(String(token).trim());
    const resetRecord = await PasswordResetToken.findOne({
      tokenHash: tokenHashValue,
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });

    if (!resetRecord) {
      return res.status(400).json({
        message: 'Password reset link is invalid or has expired.',
      });
    }

    const user = await User.findOne({ email: resetRecord.email }).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    user.password = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    await PasswordResetToken.updateMany(
      { email: resetRecord.email, usedAt: null },
      { $set: { usedAt: new Date() } }
    );

    clearAuthCookie(res);

    return res.status(200).json({
      message: 'Your password has been reset successfully. You can now sign in.',
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        message: 'Current password and new password are required.',
      });
    }

    const policy = validatePasswordPolicy(newPassword);
    if (!policy.valid) {
      return res.status(400).json({ message: policy.message });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        message: 'New password must be different from current password.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const validCurrent = await verifyAndMigratePassword(user, currentPassword);
    if (!validCurrent) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.password = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const freshToken = signAuthToken(user, true);
    setAuthCookie(res, freshToken, true);

    return res.status(200).json({ message: 'Password updated successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function createUserByAdmin(req, res) {
  try {
    const {
      fullName,
      email,
      password,
      role,
      universityId,
      department,
      academicYear,
      phone,
      jobTitle,
      status,
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ message: 'Full name, email, and password are required.' });
    }

    const policy = validatePasswordPolicy(password);
    if (!policy.valid) {
      return res.status(400).json({ message: policy.message });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const validRoles = ['student', 'instructor', 'admin'];
    const assignedRole = validRoles.includes(role) ? role : 'student';
    const hashedPassword = await hashPassword(password);

    const created = await User.create({
      fullName: String(fullName).trim(),
      email: cleanEmail,
      password: hashedPassword,
      role: assignedRole,
      approvalStatus: 'Approved',
      universityId: universityId ? String(universityId).trim() : '',
      department: department ? String(department).trim() : 'Computer Science',
      academicYear: academicYear ? String(academicYear).trim() : '',
      phone: phone ? String(phone).trim() : '',
      jobTitle: jobTitle ? String(jobTitle).trim() : '',
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      isVerified: true,
    });

    await PendingRegistration.deleteOne({ email: cleanEmail }).catch(() => {});

    return res.status(201).json(sanitizeUserDoc(created));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function updateUserApproval(req, res) {
  try {
    const { approvalStatus } = req.body;
    if (approvalStatus !== 'Approved' && approvalStatus !== 'Rejected') {
      return res.status(400).json({ message: 'Approval status must be Approved or Rejected.' });
    }

    if (!mongoose.Types.ObjectId.isValid(String(req.params.id || '').trim())) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    if (user.role !== 'instructor') {
      return res.status(400).json({ message: 'Approval status only applies to instructor accounts.' });
    }

    user.approvalStatus = approvalStatus;
    if (approvalStatus === 'Rejected') {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    await user.save();

    return res.status(200).json(sanitizeUserDoc(user));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function getAllUsers(req, res) {
  try {
    const filter = req.user.role === 'instructor' ? { role: 'student' } : {};
    if (req.query.role && req.user.role !== 'instructor') {
      filter.role = String(req.query.role).trim().toLowerCase();
    }
    const rawSearch = String(req.query.search || '').trim();
    if (rawSearch) {
      const escaped = rawSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { universityId: regex },
        { department: regex },
        { role: regex },
      ];
    }
    const users = await User.find(filter).select('-password').sort({ createdAt: -1 });
    return res.status(200).json(users.map(sanitizeUserDoc));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

async function resolveUserById(idParam) {
  const rawId = String(idParam || '').trim();
  if (!mongoose.Types.ObjectId.isValid(rawId)) {
    return null;
  }
  return User.findById(rawId);
}

export async function getUserById(req, res) {
  try {
    const resolved = await resolveUserById(req.params.id);
    if (!resolved) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isSelf = String(req.user._id) === String(resolved._id);
    const isAdmin = req.user.role === 'admin';
    const isInstructorViewingStudent =
      req.user.role === 'instructor' && resolved.role === 'student';

    if (!isSelf && !isAdmin && !isInstructorViewingStudent) {
      return res.status(403).json({ message: 'You do not have permission to view this user.' });
    }

    return res.status(200).json(sanitizeUserDoc(resolved));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function getUserByCode(req, res) {
  try {
    const code = String(req.params.universityId || '').trim();
    const user = await User.findOne({ universityId: code }).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'Student not found with this ID.' });
    }
    return res.status(200).json(sanitizeUserDoc(user));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function updateUserProfile(req, res) {
  try {
    const existing = await resolveUserById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isSelf = String(req.user._id) === String(existing._id);

    if (!isAdmin && !isSelf) {
      return res.status(403).json({ message: 'You can only update your own profile.' });
    }

    const selfAllowedFields = [
      'fullName',
      'phone',
      'department',
      'academicYear',
      'jobTitle',
      'officeHours',
      'officeLocation',
      'researchFocus',
      'profilePicture',
      'favoriteCourses',
    ];

    const adminAllowedFields = [
      ...selfAllowedFields,
      'email',
      'universityId',
      'role',
      'status',
      'approvalStatus',
      'enrolledCourses',
    ];

    const allowedFields = isAdmin ? adminAllowedFields : selfAllowedFields;
    const updates = {};

    for (const field of allowedFields) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        updates[field] = req.body[field];
      }
    }

    if (Object.prototype.hasOwnProperty.call(updates, 'profilePicture')) {
      const imageValidation = validateProfileImagePayload(updates.profilePicture);
      if (!imageValidation.valid) {
        return res.status(imageValidation.status || 400).json({ message: imageValidation.message });
      }
      updates.profilePicture = imageValidation.value;
    }

    if (isAdmin && req.body.password) {
      const policy = validatePasswordPolicy(req.body.password);
      if (!policy.valid) {
        return res.status(400).json({ message: policy.message });
      }
      updates.password = await hashPassword(req.body.password);
      updates.tokenVersion = (existing.tokenVersion || 0) + 1;
    }

    if (Array.isArray(updates.enrolledCourses)) {
      updates.enrolledCourses = Array.from(
        new Set(
          updates.enrolledCourses
            .map((code) => String(code || '').trim().toUpperCase())
            .filter(Boolean)
        )
      );
    }

    if (Array.isArray(updates.favoriteCourses)) {
      updates.favoriteCourses = Array.from(
        new Set(
          updates.favoriteCourses
            .map((code) => String(code || '').replace(/\s+/g, '').toUpperCase())
            .filter(Boolean)
        )
      );
    }
    if (Array.isArray(updates.reportCart)) {
      updates.reportCart = Array.from(
        new Set(
          updates.reportCart
            .map((code) => String(code || '').replace(/\s+/g, '').toUpperCase())
            .filter(Boolean)
        )
      );
    }

    const user = await User.findByIdAndUpdate(existing._id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    return res.status(200).json(sanitizeUserDoc(user));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

async function syncCourseEnrolledCount(courseCode) {
  const enrolledCount = await User.countDocuments({
    role: 'student',
    enrolledCourses: courseCode,
  });
  await Course.findOneAndUpdate({ code: courseCode }, { enrolledCount });
}

async function clearPriorAbsences(studentId, courseCode) {
  const cleanStudentId = String(studentId || '').trim();
  if (!cleanStudentId || !courseCode) return;
  await AttendanceRecord.deleteMany({
    studentId: cleanStudentId,
    courseCode,
    status: 'Absent',
  });
}

export async function enrollUserCourse(req, res) {
  try {
    const courseCode = String(req.body?.courseCode || '').trim().toUpperCase();
    if (!courseCode) {
      return res.status(400).json({ message: 'Course code is required.' });
    }

    const course = await Course.findOne({ code: courseCode });
    if (!course) {
      return res.status(404).json({ message: 'Course not found.' });
    }

    const user = await resolveUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isSelf = String(req.user._id) === String(user._id);
    if (!isAdmin && !isSelf) {
      return res.status(403).json({ message: 'You do not have permission to modify enrollments for this user.' });
    }

    await clearPriorAbsences(user.universityId, courseCode);

    const existing = Array.isArray(user.enrolledCourses) ? user.enrolledCourses : [];
    const alreadyEnrolled = existing.includes(courseCode);
    if (!alreadyEnrolled) {
      user.enrolledCourses = [...existing, courseCode];
    }
    if (!user.enrollmentDates) {
      user.enrollmentDates = new Map();
    }
    if (!alreadyEnrolled || !user.enrollmentDates.get(courseCode)) {
      user.enrollmentDates.set(courseCode, new Date());
    }

    await user.save();
    await syncCourseEnrolledCount(courseCode);
    return res.status(200).json(sanitizeUserDoc(user));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function unenrollUserCourse(req, res) {
  try {
    const courseCode = String(req.params.courseCode || '').trim().toUpperCase();
    if (!courseCode) {
      return res.status(400).json({ message: 'Course code is required.' });
    }

    const user = await resolveUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isSelf = String(req.user._id) === String(user._id);
    if (!isAdmin && !isSelf) {
      return res.status(403).json({ message: 'You do not have permission to modify enrollments for this user.' });
    }

    user.enrolledCourses = (Array.isArray(user.enrolledCourses) ? user.enrolledCourses : []).filter(
      (code) => String(code || '').trim().toUpperCase() !== courseCode
    );
    user.favoriteCourses = (Array.isArray(user.favoriteCourses) ? user.favoriteCourses : []).filter(
      (code) => String(code || '').trim().toUpperCase() !== courseCode
    );
    if (user.enrollmentDates instanceof Map) {
      user.enrollmentDates.delete(courseCode);
    }

    await clearPriorAbsences(user.universityId, courseCode);
    await user.save();
    await Favorite.updateOne(
      { ownerKey: `user:${user._id.toString()}` },
      { $pull: { items: { courseCode: courseCode.replace(/\s+/g, '').toUpperCase() } } }
    );
    await syncCourseEnrolledCount(courseCode);
    return res.status(200).json(sanitizeUserDoc(user));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function deleteUser(req, res) {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id || '').trim())) {
      return res.status(404).json({ message: 'User not found.' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    await Promise.all([
      Cart.deleteMany({ ownerKey: `user:${user._id.toString()}` }),
      Favorite.deleteMany({ ownerKey: `user:${user._id.toString()}` }),
    ]);
    return res.status(200).json({ message: 'User deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}
