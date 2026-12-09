import mongoose from 'mongoose';
import AttendanceRecord from '../models/AttendanceRecord.js';
import Session from '../models/Session.js';

export async function getRecords(req, res) {
  try {
    const filter = {};
    if (req.query.courseCode) filter.courseCode = req.query.courseCode.toUpperCase();
    if (req.query.sessionId) filter.sessionId = req.query.sessionId;
    if (req.user.role === 'student') {
      filter.studentId = req.user.universityId || String(req.user._id);
    } else if (req.query.studentId) {
      filter.studentId = req.query.studentId;
    }

    const rawSearch = String(req.query.search || '').trim();
    if (rawSearch) {
      const escaped = rawSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      const orConditions = [
        { studentName: regex },
        { studentId: regex },
        { studentEmail: regex },
        { courseCode: regex },
        { status: regex },
        { verificationMethod: regex },
      ];
      if (mongoose.Types.ObjectId.isValid(rawSearch)) {
        orConditions.push({ sessionId: rawSearch });
      }
      filter.$or = orConditions;
    }

    const records = await AttendanceRecord.find(filter).sort({ checkedInAt: -1 });
    return res.status(200).json(records);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function createRecord(req, res) {
  try {
    const { sessionId, courseCode, studentId, studentName, studentEmail, status, verificationMethod } = req.body;

    if (!sessionId || !courseCode || !studentId || !studentName) {
      return res.status(400).json({ message: 'Session, course code, student ID, and name are required.' });
    }

    const duplicate = await AttendanceRecord.findOne({ sessionId, studentId });
    if (duplicate) {
      return res.status(409).json({ message: 'Student has already checked in to this session.' });
    }

    const record = await AttendanceRecord.create({
      sessionId,
      courseCode,
      studentId,
      studentName,
      studentEmail,
      status,
      verificationMethod,
    });

    return res.status(201).json(record);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function checkInByQr(req, res) {
  try {
    const { sessionId, qrToken } = req.body;
    const isStudent = req.user.role === 'student';
    const studentId = isStudent
      ? req.user.universityId || String(req.user._id)
      : req.body.studentId;
    const studentName = isStudent ? req.user.fullName : req.body.studentName;
    const studentEmail = isStudent ? req.user.email : req.body.studentEmail;

    if (!studentId || !studentName) {
      return res.status(400).json({ message: 'Student ID and name are required.' });
    }

    if (!sessionId && !qrToken) {
      return res.status(400).json({ message: 'Session ID or QR token is required.' });
    }

    let session = null;
    if (sessionId && mongoose.Types.ObjectId.isValid(sessionId)) {
      session = await Session.findById(sessionId);
    }

    if (!session && qrToken) {
      const normalized = String(qrToken).trim().toUpperCase();
      const candidates = [normalized];
      if (normalized.startsWith('CU-')) {
        candidates.push(normalized.slice(3));
      } else if (!normalized.startsWith('UT-')) {
        candidates.push(`CU-${normalized}`);
      }
      const tokenFilter = {
        $or: [
          { qrToken: { $in: candidates } },
          { previousQrToken: { $in: candidates } },
        ],
      };
      session =
        (await Session.findOne({ status: 'Live', ...tokenFilter }).sort({ createdAt: -1 })) ||
        (await Session.findOne(tokenFilter).sort({ createdAt: -1 }));
    }

    if (!session) {
      return res.status(404).json({ message: 'Attendance session not found or code is invalid.' });
    }

    if (session.status !== 'Live') {
      return res.status(400).json({ message: 'This attendance session is no longer active.' });
    }

    const duplicate = await AttendanceRecord.findOne({
      sessionId: session._id,
      studentId: String(studentId).trim(),
    });
    if (duplicate) {
      return res.status(409).json({
        message: 'You have already checked in to this session.',
        record: duplicate,
        session,
      });
    }

    const record = await AttendanceRecord.create({
      sessionId: session._id,
      courseCode: session.courseCode,
      studentId: String(studentId).trim(),
      studentName: String(studentName).trim(),
      studentEmail: studentEmail || '',
      status: 'Present',
      verificationMethod: 'QR Scan',
    });

    return res.status(201).json({
      message: `Attendance recorded for ${session.courseCode}.`,
      record,
      session,
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function updateRecord(req, res) {
  try {
    const record = await AttendanceRecord.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!record) {
      return res.status(404).json({ message: 'Attendance record not found.' });
    }
    return res.status(200).json(record);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function deleteRecord(req, res) {
  try {
    const record = await AttendanceRecord.findByIdAndDelete(req.params.id);
    if (!record) {
      return res.status(404).json({ message: 'Attendance record not found.' });
    }
    return res.status(200).json({ message: 'Attendance record deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}
