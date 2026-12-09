import express from 'express';
import {
  registerUser,
  verifyUserEmail,
  resendVerification,
  loginUser,
  getCurrentUser,
  logoutUser,
  forgotPassword,
  resetPassword,
  changePassword,
  createUserByAdmin,
  updateUserApproval,
  getAllUsers,
  getUserById,
  getUserByCode,
  updateUserProfile,
  deleteUser,
  enrollUserCourse,
  unenrollUserCourse,
} from '../controllers/userController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  loginLimiter,
  registerLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
} from '../middleware/rateLimiters.js';

const router = express.Router();

router.post('/register', registerLimiter, registerUser);
router.post('/verify', otpVerifyLimiter, verifyUserEmail);
router.post('/resend-verification', otpSendLimiter, resendVerification);
router.post('/login', loginLimiter, loginUser);
router.post('/logout', logoutUser);
router.post('/forgot-password', forgotPasswordLimiter, forgotPassword);
router.post('/reset-password', resetPasswordLimiter, resetPassword);

router.get('/me', requireAuth, getCurrentUser);
router.put('/change-password', requireAuth, changePassword);

router.get('/', requireAuth, requireRole('admin', 'instructor'), getAllUsers);
router.post('/', requireAuth, requireRole('admin'), createUserByAdmin);
router.get('/by-code/:universityId', requireAuth, requireRole('admin', 'instructor'), getUserByCode);
router.get('/:id', requireAuth, getUserById);
router.put('/:id', requireAuth, updateUserProfile);
router.patch('/:id/approval', requireAuth, requireRole('admin'), updateUserApproval);
router.post('/:id/enroll', requireAuth, enrollUserCourse);
router.delete('/:id/enroll/:courseCode', requireAuth, unenrollUserCourse);
router.delete('/:id', requireAuth, requireRole('admin'), deleteUser);

export default router;
