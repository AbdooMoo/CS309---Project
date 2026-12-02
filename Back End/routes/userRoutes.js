import express from 'express';
import {
  registerUser,
  verifyUserEmail,
  loginUser,
  getAllUsers,
  getUserById,
  getUserByCode,
  updateUserProfile,
  deleteUser,
  enrollUserCourse,
  unenrollUserCourse,
} from '../controllers/userController.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/verify', verifyUserEmail);
router.post('/login', loginUser);
router.get('/', getAllUsers);
router.get('/by-code/:universityId', getUserByCode);
router.get('/:id', getUserById);
router.put('/:id', updateUserProfile);
router.post('/:id/enroll', enrollUserCourse);
router.delete('/:id/enroll/:courseCode', unenrollUserCourse);
router.delete('/:id', deleteUser);

export default router;
