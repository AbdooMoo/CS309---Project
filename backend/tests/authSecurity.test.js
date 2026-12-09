import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';

import User from '../models/User.js';
import OtpToken from '../models/OtpToken.js';
import PendingRegistration from '../models/PendingRegistration.js';
import PasswordResetToken from '../models/PasswordResetToken.js';
import Review from '../models/Review.js';
import {
  isBcryptHash,
  validatePasswordPolicy,
  hashPassword,
  verifyAndMigratePassword,
  hashToken,
} from '../utils/password.js';
import {
  isEmailConfigured,
  sendOtpEmail,
  sendPasswordResetEmail,
} from '../utils/mailer.js';
import {
  AUTH_COOKIE_NAME,
  signAuthToken,
  getAccountAccessError,
  requireRole,
  csrfProtection,
} from '../middleware/auth.js';
import {
  registerUser,
  verifyUserEmail,
  resendVerification,
  loginUser,
  resetPassword,
  updateUserApproval,
  updateUserProfile,
} from '../controllers/userController.js';
import { getReviews } from '../controllers/reviewController.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: undefined,
    cookies: {},
    clearedCookies: [],
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    cookie(name, value, options) {
      this.cookies[name] = { value, options };
      return this;
    },
    clearCookie(name, options) {
      this.clearedCookies.push({ name, options });
      return this;
    },
  };
  return res;
}

afterEach(() => {
  mock.restoreAll();
});

describe('Password Utilities', () => {
  it('enforces password complexity policy', () => {
    assert.equal(validatePasswordPolicy('').valid, false);
    assert.equal(validatePasswordPolicy('Ab1!').valid, false);
    assert.equal(validatePasswordPolicy('lowercase1!').valid, false);
    assert.equal(validatePasswordPolicy('NoNumber!').valid, false);
    assert.equal(validatePasswordPolicy('NoSpecial123').valid, false);
    assert.equal(validatePasswordPolicy('Valid@123').valid, true);
  });

  it('hashes passwords with bcrypt and detects bcrypt hashes', async () => {
    const hash = await hashPassword('Valid@123');
    assert.equal(isBcryptHash(hash), true);
    assert.equal(isBcryptHash('plaintext123'), false);
    assert.notEqual(hashToken('abc'), 'abc');
    assert.equal(hashToken('abc'), hashToken('abc'));
  });

  it('verifies bcrypt passwords and migrates legacy plaintext passwords on valid login', async () => {
    const hashed = await hashPassword('Secret@1');
    const hashedUser = {
      password: hashed,
      save: mock.fn(async () => {}),
    };
    assert.equal(await verifyAndMigratePassword(hashedUser, 'Wrong@1'), false);
    assert.equal(await verifyAndMigratePassword(hashedUser, 'Secret@1'), true);
    assert.equal(hashedUser.save.mock.callCount(), 0);

    const legacyUser = {
      password: 'legacyPlainPassword',
      save: mock.fn(async () => {}),
    };
    assert.equal(await verifyAndMigratePassword(legacyUser, 'wrong'), false);
    assert.equal(legacyUser.save.mock.callCount(), 0);

    assert.equal(await verifyAndMigratePassword(legacyUser, 'legacyPlainPassword'), true);
    assert.equal(isBcryptHash(legacyUser.password), true);
    assert.equal(legacyUser.save.mock.callCount(), 1);
  });
});

describe('Mailer Configuration', () => {
  it('reports unconfigured when SMTP env vars are missing and throws on send', async () => {
    const prevHost = process.env.SMTP_HOST;
    const prevService = process.env.SMTP_SERVICE;
    const prevUser = process.env.SMTP_USER;
    const prevPass = process.env.SMTP_PASS;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_SERVICE;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    try {
      assert.equal(isEmailConfigured(), false);
      await assert.rejects(
        () => sendOtpEmail({ to: 'a@b.com', fullName: 'Test', otp: '123456' }),
        /Email service is not configured/i
      );
      await assert.rejects(
        () => sendPasswordResetEmail({ to: 'a@b.com', fullName: 'Test', resetUrl: 'http://localhost/reset' }),
        /Email service is not configured/i
      );
    } finally {
      if (prevHost !== undefined) process.env.SMTP_HOST = prevHost;
      if (prevService !== undefined) process.env.SMTP_SERVICE = prevService;
      if (prevUser !== undefined) process.env.SMTP_USER = prevUser;
      if (prevPass !== undefined) process.env.SMTP_PASS = prevPass;
    }
  });

  it('supports console dev mode, SMTP_SERVICE, and blocks ethereal in production', async () => {
    const prevHost = process.env.SMTP_HOST;
    const prevService = process.env.SMTP_SERVICE;
    const prevUser = process.env.SMTP_USER;
    const prevPass = process.env.SMTP_PASS;
    const prevNodeEnv = process.env.NODE_ENV;

    try {
      process.env.NODE_ENV = 'development';
      process.env.SMTP_HOST = 'console';
      delete process.env.SMTP_SERVICE;
      assert.equal(isEmailConfigured(), true);

      const sent = await sendOtpEmail({ to: 'dev@science.cu.edu.eg', fullName: 'Dev User', otp: '112233' });
      assert.equal(sent.mode, 'console');

      process.env.SMTP_HOST = 'ethereal';
      assert.equal(isEmailConfigured(), true);
      process.env.NODE_ENV = 'production';
      assert.equal(isEmailConfigured(), false);

      delete process.env.SMTP_HOST;
      process.env.SMTP_SERVICE = 'gmail';
      process.env.SMTP_USER = 'bot@gmail.com';
      process.env.SMTP_PASS = 'app-password';
      assert.equal(isEmailConfigured(), true);
    } finally {
      if (prevHost === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = prevHost;
      if (prevService === undefined) delete process.env.SMTP_SERVICE;
      else process.env.SMTP_SERVICE = prevService;
      if (prevUser === undefined) delete process.env.SMTP_USER;
      else process.env.SMTP_USER = prevUser;
      if (prevPass === undefined) delete process.env.SMTP_PASS;
      else process.env.SMTP_PASS = prevPass;
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
    }
  });
});

describe('Auth Middleware & Account Access', () => {
  it('blocks unverified, inactive, pending instructor, and rejected instructor accounts', () => {
    assert.equal(
      getAccountAccessError({ isVerified: false, status: 'Active', role: 'student' }).status,
      403
    );
    assert.equal(
      getAccountAccessError({ isVerified: true, status: 'Inactive', role: 'student' }).status,
      403
    );
    assert.equal(
      getAccountAccessError({ isVerified: true, status: 'Active', role: 'instructor', approvalStatus: 'Pending' }).status,
      403
    );
    assert.equal(
      getAccountAccessError({ isVerified: true, status: 'Active', role: 'instructor', approvalStatus: 'Rejected' }).status,
      403
    );
    assert.equal(
      getAccountAccessError({ isVerified: true, status: 'Active', role: 'instructor', approvalStatus: 'Approved' }),
      null
    );
    assert.equal(
      getAccountAccessError({ isVerified: true, status: 'Active', role: 'instructor' }),
      null
    );
  });

  it('enforces role checks and CSRF header protection', () => {
    const adminOnly = requireRole('admin');
    const res1 = createMockRes();
    let nextCalled = false;
    adminOnly({}, res1, () => {
      nextCalled = true;
    });
    assert.equal(res1.statusCode, 401);
    assert.equal(nextCalled, false);

    const res2 = createMockRes();
    adminOnly({ user: { role: 'student' } }, res2, () => {
      nextCalled = true;
    });
    assert.equal(res2.statusCode, 403);
    assert.equal(nextCalled, false);

    const res3 = createMockRes();
    adminOnly({ user: { role: 'admin' } }, res3, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);

    const csrfRes1 = createMockRes();
    let csrfNext = false;
    csrfProtection(
      { method: 'POST', headers: {}, get: (h) => undefined },
      csrfRes1,
      () => {
        csrfNext = true;
      }
    );
    assert.equal(csrfRes1.statusCode, 403);
    assert.equal(csrfNext, false);

    const csrfRes2 = createMockRes();
    csrfProtection(
      {
        method: 'POST',
        headers: { 'x-requested-with': 'UniTrack' },
        get: (h) => (h.toLowerCase() === 'x-requested-with' ? 'UniTrack' : undefined),
      },
      csrfRes2,
      () => {
        csrfNext = true;
      }
    );
    assert.equal(csrfNext, true);
  });

  it('signs JWT tokens with tokenVersion', () => {
    const token = signAuthToken({ _id: 'u1', role: 'student', tokenVersion: 2 }, true);
    assert.equal(typeof token, 'string');
    assert.equal(token.split('.').length, 3);
  });
});

describe('Auth & Authorization Controllers', () => {
  it('rejects public admin registration and duplicate verified emails', async () => {
    const reqAdmin = {
      body: {
        fullName: 'Admin Wannabe',
        email: 'wannabe@science.cu.edu.eg',
        password: 'Valid@123',
        accountType: 'admin',
      },
    };
    const resAdmin = createMockRes();
    await registerUser(reqAdmin, resAdmin);
    assert.equal(resAdmin.statusCode, 403);

    mock.method(User, 'findOne', async () => ({
      _id: 'u1',
      email: 'existing@science.cu.edu.eg',
      isVerified: true,
    }));

    const reqDup = {
      body: {
        fullName: 'Existing User',
        email: 'existing@science.cu.edu.eg',
        password: 'Valid@123',
        accountType: 'student',
        universityId: '20230001',
        department: 'Computer Science',
      },
    };
    const resDup = createMockRes();
    await registerUser(reqDup, resDup);
    assert.equal(resDup.statusCode, 409);
  });

  it('rejects wrong password and unverified/pending login without modifying password', async () => {
    const hashed = await hashPassword('Correct@123');
    const userDoc = {
      _id: 'u2',
      fullName: 'Student One',
      email: 'student1@science.cu.edu.eg',
      password: hashed,
      role: 'student',
      isVerified: true,
      status: 'Active',
      approvalStatus: 'Approved',
      tokenVersion: 0,
      save: mock.fn(async () => {}),
    };

    mock.method(User, 'findOne', () => ({
      select: async () => userDoc,
    }));

    const resWrong = createMockRes();
    await loginUser({ body: { email: 'student1@science.cu.edu.eg', password: 'Wrong@123' } }, resWrong);
    assert.equal(resWrong.statusCode, 401);
    assert.equal(userDoc.password, hashed);
    assert.equal(userDoc.save.mock.callCount(), 0);

    const resOk = createMockRes();
    await loginUser({ body: { email: 'student1@science.cu.edu.eg', password: 'Correct@123', rememberMe: true } }, resOk);
    assert.equal(resOk.statusCode, 200);
    assert.ok(resOk.cookies[AUTH_COOKIE_NAME]);
    assert.equal(resOk.body.user.password, undefined);
  });

  it('validates OTP attempts, single-use, and pending instructor approval on verifyUserEmail', async () => {
    const instructorDoc = {
      _id: 'inst1',
      fullName: 'Dr. Pending',
      email: 'pending@science.cu.edu.eg',
      role: 'instructor',
      isVerified: false,
      status: 'Active',
      approvalStatus: 'Pending',
      tokenVersion: 0,
      save: mock.fn(async () => {}),
    };

    const otpDoc = {
      _id: 'otp1',
      email: 'pending@science.cu.edu.eg',
      otpHash: hashToken('654321'),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      attempts: 0,
      usedAt: null,
      save: mock.fn(async () => {}),
    };

    mock.method(User, 'findOne', async () => instructorDoc);
    mock.method(OtpToken, 'findOne', () => ({
      sort: async () => otpDoc,
    }));

    const resBadOtp = createMockRes();
    await verifyUserEmail({ body: { email: 'pending@science.cu.edu.eg', code: '000000' } }, resBadOtp);
    assert.equal(resBadOtp.statusCode, 400);
    assert.equal(otpDoc.attempts, 1);

    const resGoodOtp = createMockRes();
    await verifyUserEmail({ body: { email: 'pending@science.cu.edu.eg', code: '654321' } }, resGoodOtp);
    assert.equal(resGoodOtp.statusCode, 200);
    assert.equal(resGoodOtp.body.pendingApproval, true);
    assert.equal(instructorDoc.isVerified, true);
    assert.ok(otpDoc.usedAt);
    assert.equal(resGoodOtp.cookies[AUTH_COOKIE_NAME], undefined);
  });

  it('defers User creation during registerUser until OTP verification succeeds', async () => {
    const prevHost = process.env.SMTP_HOST;
    process.env.SMTP_HOST = 'localhost';

    try {
      const sentEmails = [];
      let pendingStore = null;
      let otpStore = null;

      mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async (mail) => {
          sentEmails.push(mail);
        },
      }));
      mock.method(User, 'findOne', async () => null);
      const userCreateMock = mock.method(User, 'create', async (doc) => ({
        _id: 'new-user-1',
        ...doc,
      }));
      mock.method(PendingRegistration, 'findOne', (query) => {
        if (query && typeof query.email === 'string' && !pendingStore) {
          const empty = null;
          return Object.assign(Promise.resolve(empty), { select: async () => empty });
        }
        return Object.assign(Promise.resolve(pendingStore), { select: async () => pendingStore });
      });
      mock.method(PendingRegistration, 'create', async (doc) => {
        pendingStore = { _id: 'pending-1', ...doc, save: mock.fn(async () => {}) };
        return pendingStore;
      });
      const pendingDeleteMock = mock.method(PendingRegistration, 'deleteOne', async () => {
        pendingStore = null;
        return { deletedCount: 1 };
      });
      mock.method(OtpToken, 'updateMany', async () => ({ modifiedCount: 0 }));
      mock.method(OtpToken, 'create', async (doc) => {
        otpStore = { _id: 'otp-reg-1', ...doc, save: mock.fn(async () => {}) };
        return otpStore;
      });

      const resReg = createMockRes();
      await registerUser(
        {
          body: {
            fullName: 'Sara Hassan',
            email: 'sara@science.cu.edu.eg',
            password: 'Valid@123',
            accountType: 'student',
            universityId: '20240011',
            department: 'Computer Science',
            academicYear: '2nd Year (Sophomore)',
          },
        },
        resReg
      );

      assert.equal(resReg.statusCode, 201);
      assert.equal(userCreateMock.mock.callCount(), 0);
      assert.ok(pendingStore);
      assert.equal(isBcryptHash(pendingStore.password), true);
      assert.equal(sentEmails.length, 1);

      const otpMatch = sentEmails[0].text.match(/\b(\d{6})\b/);
      assert.ok(otpMatch, 'OTP email should contain a 6-digit code');
      const sentOtp = otpMatch[1];

      mock.method(OtpToken, 'findOne', () => ({
        sort: async () => otpStore,
      }));

      const resBad = createMockRes();
      await verifyUserEmail(
        { body: { email: 'sara@science.cu.edu.eg', code: '000000' } },
        resBad
      );
      assert.equal(resBad.statusCode, 400);
      assert.equal(userCreateMock.mock.callCount(), 0);

      const resVerify = createMockRes();
      await verifyUserEmail(
        { body: { email: 'sara@science.cu.edu.eg', code: sentOtp } },
        resVerify
      );
      assert.equal(resVerify.statusCode, 200);
      assert.equal(userCreateMock.mock.callCount(), 1);
      assert.equal(resVerify.body.user.isVerified, true);
      assert.equal(resVerify.body.user.email, 'sara@science.cu.edu.eg');
      assert.equal(pendingDeleteMock.mock.callCount(), 1);
      assert.ok(resVerify.cookies[AUTH_COOKIE_NAME]);
    } finally {
      if (prevHost === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = prevHost;
    }
  });

  it('cleans up pending registration if sending verification email fails and blocks login until verified', async () => {
    const prevHost = process.env.SMTP_HOST;
    process.env.SMTP_HOST = 'localhost';

    try {
      mock.method(User, 'findOne', () => {
        const result = null;
        return Object.assign(Promise.resolve(result), { select: async () => result });
      });
      mock.method(PendingRegistration, 'findOne', async () => null);
      mock.method(PendingRegistration, 'create', async (doc) => ({ _id: 'p-fail', ...doc }));
      const deletePendingMock = mock.method(PendingRegistration, 'deleteOne', async () => ({
        deletedCount: 1,
      }));
      mock.method(OtpToken, 'updateMany', async () => ({ modifiedCount: 0 }));
      mock.method(OtpToken, 'create', async (doc) => ({ _id: 'otp-fail', ...doc }));
      const deleteOtpMock = mock.method(OtpToken, 'deleteOne', async () => ({ deletedCount: 1 }));
      mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async () => {
          throw new Error('SMTP connection refused');
        },
      }));

      const resFail = createMockRes();
      await registerUser(
        {
          body: {
            fullName: 'Mail Fail',
            email: 'fail@science.cu.edu.eg',
            password: 'Valid@123',
            accountType: 'student',
          },
        },
        resFail
      );
      assert.equal(resFail.statusCode, 500);
      assert.equal(deletePendingMock.mock.callCount(), 1);
      assert.equal(deleteOtpMock.mock.callCount(), 1);

      const pendingHash = await hashPassword('Pending@123');
      const pendingUser = {
        _id: 'p-login',
        email: 'unverified@science.cu.edu.eg',
        password: pendingHash,
        fullName: 'Unverified User',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      };
      mock.method(PendingRegistration, 'findOne', () => ({
        select: async () => pendingUser,
      }));

      const resPendingLogin = createMockRes();
      await loginUser(
        { body: { email: 'unverified@science.cu.edu.eg', password: 'Pending@123' } },
        resPendingLogin
      );
      assert.equal(resPendingLogin.statusCode, 403);
      assert.equal(resPendingLogin.body.requiresVerification, true);

      const resWrongPendingLogin = createMockRes();
      await loginUser(
        { body: { email: 'unverified@science.cu.edu.eg', password: 'WrongPassword' } },
        resWrongPendingLogin
      );
      assert.equal(resWrongPendingLogin.statusCode, 401);
    } finally {
      if (prevHost === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = prevHost;
    }
  });

  it('supports resendVerification for pending registrations with cooldown', async () => {
    const prevHost = process.env.SMTP_HOST;
    process.env.SMTP_HOST = 'localhost';

    try {
      const pendingDoc = {
        _id: 'p-resend',
        email: 'resend@science.cu.edu.eg',
        fullName: 'Resend Student',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        save: mock.fn(async () => {}),
      };

      mock.method(User, 'findOne', async () => null);
      mock.method(PendingRegistration, 'findOne', async () => pendingDoc);
      mock.method(OtpToken, 'findOne', () => ({
        sort: async () => ({ createdAt: new Date() }),
      }));

      const resCooldown = createMockRes();
      await resendVerification({ body: { email: 'resend@science.cu.edu.eg' } }, resCooldown);
      assert.equal(resCooldown.statusCode, 429);

      mock.method(OtpToken, 'findOne', () => ({
        sort: async () => ({ createdAt: new Date(Date.now() - 2 * 60 * 1000) }),
      }));
      mock.method(OtpToken, 'updateMany', async () => ({ modifiedCount: 1 }));
      mock.method(OtpToken, 'create', async (doc) => ({ _id: 'otp-resend', ...doc }));
      const sentMails = [];
      mock.method(nodemailer, 'createTransport', () => ({
        sendMail: async (mail) => {
          sentMails.push(mail);
        },
      }));

      const resResend = createMockRes();
      await resendVerification({ body: { email: 'resend@science.cu.edu.eg' } }, resResend);
      assert.equal(resResend.statusCode, 200);
      assert.equal(sentMails.length, 1);
      assert.equal(pendingDoc.save.mock.callCount(), 1);
    } finally {
      if (prevHost === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = prevHost;
    }
  });

  it('prevents non-admin privilege escalation in updateUserProfile and supports admin instructor approval', async () => {
    const validObjectId = '507f1f77bcf86cd799439011';
    const targetUser = {
      _id: validObjectId,
      fullName: 'Original Name',
      email: 'u10@science.cu.edu.eg',
      role: 'student',
      status: 'Active',
      approvalStatus: 'Approved',
      isVerified: true,
      save: mock.fn(async () => {}),
    };

    mock.method(User, 'findById', async () => targetUser);

    const resOther = createMockRes();
    await updateUserProfile(
      {
        params: { id: validObjectId },
        user: { _id: '507f1f77bcf86cd799439099', role: 'student' },
        body: { fullName: 'Hacked' },
      },
      resOther
    );
    assert.equal(resOther.statusCode, 403);

    let capturedUpdates = null;
    mock.method(User, 'findByIdAndUpdate', (_id, updates) => {
      capturedUpdates = updates;
      return {
        select: async () => ({
          ...targetUser,
          ...updates,
        }),
      };
    });

    const resSelf = createMockRes();
    await updateUserProfile(
      {
        params: { id: validObjectId },
        user: { _id: validObjectId, role: 'student' },
        body: { fullName: 'Updated Name', role: 'admin', status: 'Inactive', isVerified: false },
      },
      resSelf
    );
    assert.equal(resSelf.statusCode, 200);
    assert.equal(capturedUpdates.fullName, 'Updated Name');
    assert.equal(capturedUpdates.role, undefined);
    assert.equal(capturedUpdates.status, undefined);
    assert.equal(capturedUpdates.isVerified, undefined);

    const instId = '507f1f77bcf86cd799439022';
    const instUser = {
      _id: instId,
      role: 'instructor',
      approvalStatus: 'Pending',
      save: mock.fn(async () => {}),
    };
    mock.method(User, 'findById', async () => instUser);

    const resApprove = createMockRes();
    await updateUserApproval({ params: { id: instId }, body: { approvalStatus: 'Approved' } }, resApprove);
    assert.equal(resApprove.statusCode, 200);
    assert.equal(instUser.approvalStatus, 'Approved');
  });

  it('consumes reset token, increments tokenVersion, and hashes new password on resetPassword', async () => {
    const rawToken = 'reset-token-123';
    const tokenDoc = {
      _id: 'prt1',
      email: 'u20@science.cu.edu.eg',
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      usedAt: null,
    };
    const userDoc = {
      _id: '507f1f77bcf86cd799439033',
      email: 'u20@science.cu.edu.eg',
      password: 'old',
      tokenVersion: 1,
      save: mock.fn(async () => {}),
    };

    mock.method(PasswordResetToken, 'findOne', async () => tokenDoc);
    const updateManyMock = mock.method(PasswordResetToken, 'updateMany', async () => ({ modifiedCount: 1 }));
    mock.method(User, 'findOne', () => ({
      select: async () => userDoc,
    }));

    const res = createMockRes();
    await resetPassword({ body: { token: rawToken, newPassword: 'NewValid@123' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(userDoc.tokenVersion, 2);
    assert.equal(isBcryptHash(userDoc.password), true);
    assert.equal(updateManyMock.mock.callCount(), 1);
    assert.equal(res.clearedCookies.length, 1);
  });

  it('restricts includeAll reviews to admin users', async () => {
    let capturedFilter = null;
    mock.method(Review, 'find', (filter) => {
      capturedFilter = filter;
      return {
        sort: () => ({
          lean: async () => [],
        }),
      };
    });

    const resStudent = createMockRes();
    await getReviews({ query: { includeAll: 'true' }, user: { role: 'student' } }, resStudent);
    assert.equal(resStudent.statusCode, 403);
    assert.equal(capturedFilter, null);

    const resAdmin = createMockRes();
    await getReviews({ query: { includeAll: 'true' }, user: { role: 'admin' } }, resAdmin);
    assert.equal(resAdmin.statusCode, 200);
    assert.deepEqual(capturedFilter, {});
  });
});
