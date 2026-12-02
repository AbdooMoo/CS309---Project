import express from 'express';
import {
  getRecords,
  createRecord,
  checkInByQr,
  updateRecord,
  deleteRecord,
} from '../controllers/attendanceController.js';

const router = express.Router();

router.get('/', getRecords);
router.post('/', createRecord);
router.post('/checkin', checkInByQr);
router.put('/:id', updateRecord);
router.delete('/:id', deleteRecord);

export default router;
