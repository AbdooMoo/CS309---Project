import express from 'express';
import {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
} from '../controllers/courseController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', getCourses);
router.get('/:id', getCourseById);
router.post('/', requireAuth, requireRole('admin', 'instructor'), createCourse);
router.put('/:id', requireAuth, requireRole('admin', 'instructor'), updateCourse);
router.delete('/:id', requireAuth, requireRole('admin', 'instructor'), deleteCourse);

export default router;
