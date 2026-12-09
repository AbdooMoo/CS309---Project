import Session from '../models/Session.js';

export async function getSessions(req, res) {
  try {
    const filter = {};
    const rawSearch = String(req.query.search || '').trim();
    if (rawSearch) {
      const escaped = rawSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { courseCode: regex },
        { courseName: regex },
        { instructorName: regex },
        { date: regex },
        { qrToken: regex },
        { status: regex },
        { sessionType: regex },
        { topic: regex },
        { hall: regex },
      ];
    }
    const sessions = await Session.find(filter).sort({ createdAt: -1 });
    return res.status(200).json(sessions);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function getSessionById(req, res) {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Session not found.' });
    }
    return res.status(200).json(session);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function createSession(req, res) {
  try {
    const {
      courseCode,
      courseName,
      instructorName,
      sessionType,
      topic,
      hall,
      enrolledTotal,
      date,
      startTime,
      qrToken,
      expiresAt,
      status,
    } = req.body;

    if (!courseCode || !courseName || !date || !startTime) {
      return res.status(400).json({ message: 'Course code, name, date, and start time are required.' });
    }

    const generatedToken =
      qrToken || `CU-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const session = await Session.create({
      courseCode,
      courseName,
      instructorName,
      sessionType,
      topic,
      hall,
      enrolledTotal,
      date,
      startTime,
      qrToken: generatedToken,
      expiresAt,
      status,
    });

    return res.status(201).json(session);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function updateSession(req, res) {
  try {
    const existing = await Session.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Session not found.' });
    }

    const updates = { ...req.body };
    if (updates.qrToken) {
      const nextToken = String(updates.qrToken).trim().toUpperCase();
      updates.qrToken = nextToken;
      if (existing.qrToken && existing.qrToken !== nextToken) {
        updates.previousQrToken = existing.qrToken;
      }
    }

    const session = await Session.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    return res.status(200).json(session);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function deleteSession(req, res) {
  try {
    const session = await Session.findByIdAndDelete(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Session not found.' });
    }
    return res.status(200).json({ message: 'Session deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}
