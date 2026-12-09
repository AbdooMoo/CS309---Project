import express from 'express';
import {
  getReviews,
  createReview,
  updateReviewStatus,
  deleteReview,
} from '../controllers/reviewController.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', optionalAuth, getReviews);
router.post('/', requireAuth, createReview);
router.patch('/:id/status', requireAuth, requireRole('admin'), updateReviewStatus);
router.delete('/:id', requireAuth, requireRole('admin'), deleteReview);

export default router;
