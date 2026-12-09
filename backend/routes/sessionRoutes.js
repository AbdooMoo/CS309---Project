import express from 'express';
import {
  getSessions,
  getSessionById,
  createSession,
  updateSession,
  deleteSession,
} from '../controllers/sessionController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', getSessions);
router.get('/:id', getSessionById);
router.post('/', requireAuth, requireRole('admin', 'instructor'), createSession);
router.put('/:id', requireAuth, requireRole('admin', 'instructor'), updateSession);
router.delete('/:id', requireAuth, requireRole('admin', 'instructor'), deleteSession);

export default router;
