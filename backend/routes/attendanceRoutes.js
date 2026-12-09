import express from 'express';
import {
  getRecords,
  createRecord,
  checkInByQr,
  updateRecord,
  deleteRecord,
} from '../controllers/attendanceController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, getRecords);
router.post('/', requireAuth, requireRole('admin', 'instructor'), createRecord);
router.post('/checkin', requireAuth, requireRole('student', 'admin'), checkInByQr);
router.put('/:id', requireAuth, requireRole('admin', 'instructor'), updateRecord);
router.delete('/:id', requireAuth, requireRole('admin', 'instructor'), deleteRecord);

export default router;
