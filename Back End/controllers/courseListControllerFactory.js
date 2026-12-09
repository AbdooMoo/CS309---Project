import mongoose from 'mongoose';
import User from '../models/User.js';
import Course from '../models/Course.js';

export function normalizeCourseCode(code) {
  return String(code || '').replace(/\s+/g, '').toUpperCase();
}

function formatListResponse(doc, extra = {}) {
  const items = Array.isArray(doc?.items) ? doc.items : [];
  return {
    _id: doc?._id || null,
    ownerKey: doc?.ownerKey || '',
    userId: doc?.userId || null,
    userEmail: doc?.userEmail || '',
    items,
    courseCodes: items.map((item) => normalizeCourseCode(item.courseCode)).filter(Boolean),
    updatedAt: doc?.updatedAt || null,
    ...extra,
  };
}

async function resolveOwner(source = {}) {
  const rawUserId = String(source.userId || '').trim();
  const cleanEmail = String(source.email || source.userEmail || '').toLowerCase().trim();
  const rawClientId = String(source.clientId || '').trim();
  const rawOwnerKey = String(source.ownerKey || '').trim();

  let user = null;
  if (mongoose.Types.ObjectId.isValid(rawUserId)) {
    user = await User.findById(rawUserId);
  }
  if (!user && cleanEmail) {
    user = await User.findOne({ email: cleanEmail });
  }
  if (!user && rawOwnerKey.startsWith('user:')) {
    const idFromKey = rawOwnerKey.slice(5);
    if (mongoose.Types.ObjectId.isValid(idFromKey)) {
      user = await User.findById(idFromKey);
    }
  }

  if (user) {
    return {
      ownerKey: `user:${user._id.toString()}`,
      user,
      userId: user._id,
      userEmail: user.email,
    };
  }

  if (rawOwnerKey) {
    return {
      ownerKey: rawOwnerKey,
      user: null,
      userId: null,
      userEmail: cleanEmail,
    };
  }

  if (rawClientId) {
    return {
      ownerKey: `guest:${rawClientId}`,
      user: null,
      userId: null,
      userEmail: '',
    };
  }

  return null;
}

async function resolveCourseMeta(courseCode, fallbackName = '', fallbackDepartment = '') {
  const code = normalizeCourseCode(courseCode);
  if (!code) return null;
  const dbCourse = await Course.findOne({ code });
  return {
    courseCode: code,
    courseName: dbCourse?.name || String(fallbackName || '').trim() || code,
    department: dbCourse?.department || String(fallbackDepartment || '').trim() || '',
    addedAt: new Date(),
  };
}

/** Builds Express route handlers for a user/guest-scoped course list collection. */
export function createCourseListHandlers({ Model, userField, label }) {
  const missingOwnerMsg = `A user or ${label} client identifier is required.`;

  async function syncUserField(user, items) {
    if (!user || !userField) return;
    const nextCodes = Array.from(
      new Set(
        (Array.isArray(items) ? items : [])
          .map((item) => normalizeCourseCode(item.courseCode))
          .filter(Boolean)
      )
    );
    user[userField] = nextCodes;
    await user.save();
  }

  async function getOrCreateDoc(owner) {
    let doc = await Model.findOne({ ownerKey: owner.ownerKey });
    if (!doc) {
      const seededItems = [];
      const userCodes = userField && owner.user ? owner.user[userField] : null;
      if (Array.isArray(userCodes) && userCodes.length > 0) {
        const uniqueCodes = Array.from(new Set(userCodes.map(normalizeCourseCode).filter(Boolean)));
        const dbCourses = await Course.find({ code: { $in: uniqueCodes } });
        const byCode = new Map(dbCourses.map((c) => [normalizeCourseCode(c.code), c]));
        for (const code of uniqueCodes) {
          const c = byCode.get(code);
          seededItems.push({
            courseCode: code,
            courseName: c?.name || code,
            department: c?.department || '',
            addedAt: new Date(),
          });
        }
      }
      doc = await Model.create({
        ownerKey: owner.ownerKey,
        userId: owner.userId || null,
        userEmail: owner.userEmail || '',
        items: seededItems,
      });
    } else if (owner.user && (!doc.userId || doc.userEmail !== owner.userEmail)) {
      doc.userId = owner.userId;
      doc.userEmail = owner.userEmail;
      await doc.save();
    }
    return doc;
  }

  async function get(req, res) {
    try {
      const owner = await resolveOwner(req.query);
      if (!owner) {
        return res.status(400).json({ message: missingOwnerMsg });
      }
      const doc = await getOrCreateDoc(owner);
      return res.status(200).json(formatListResponse(doc));
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }

  async function toggleItem(req, res) {
    try {
      const owner = await resolveOwner({ ...req.query, ...req.body });
      if (!owner) {
        return res.status(400).json({ message: missingOwnerMsg });
      }

      const code = normalizeCourseCode(req.body?.courseCode || req.body?.code || req.body?.id);
      if (!code) {
        return res.status(400).json({ message: 'Course code is required.' });
      }

      const doc = await getOrCreateDoc(owner);
      const exists = doc.items.some((item) => normalizeCourseCode(item.courseCode) === code);

      let added = false;
      if (exists) {
        doc.items = doc.items.filter((item) => normalizeCourseCode(item.courseCode) !== code);
      } else {
        const meta = await resolveCourseMeta(
          code,
          req.body?.courseName || req.body?.name,
          req.body?.department
        );
        doc.items.push(meta);
        added = true;
      }

      await doc.save();
      await syncUserField(owner.user, doc.items);
      return res.status(200).json(formatListResponse(doc, { added }));
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }

  async function addItem(req, res) {
    try {
      const owner = await resolveOwner({ ...req.query, ...req.body });
      if (!owner) {
        return res.status(400).json({ message: missingOwnerMsg });
      }

      const code = normalizeCourseCode(req.body?.courseCode || req.body?.code || req.body?.id);
      if (!code) {
        return res.status(400).json({ message: 'Course code is required.' });
      }

      const doc = await getOrCreateDoc(owner);
      const exists = doc.items.some((item) => normalizeCourseCode(item.courseCode) === code);
      if (!exists) {
        const meta = await resolveCourseMeta(
          code,
          req.body?.courseName || req.body?.name,
          req.body?.department
        );
        doc.items.push(meta);
        await doc.save();
        await syncUserField(owner.user, doc.items);
      }

      return res.status(200).json(formatListResponse(doc, { added: !exists }));
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }

  async function removeItem(req, res) {
    try {
      const owner = await resolveOwner({ ...req.query, ...req.body });
      if (!owner) {
        return res.status(400).json({ message: missingOwnerMsg });
      }

      const code = normalizeCourseCode(req.params.courseCode);
      if (!code) {
        return res.status(400).json({ message: 'Course code is required.' });
      }

      const doc = await getOrCreateDoc(owner);
      doc.items = doc.items.filter((item) => normalizeCourseCode(item.courseCode) !== code);
      await doc.save();
      await syncUserField(owner.user, doc.items);

      return res.status(200).json(formatListResponse(doc));
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }

  async function replace(req, res) {
    try {
      const owner = await resolveOwner({ ...req.query, ...req.body });
      if (!owner) {
        return res.status(400).json({ message: missingOwnerMsg });
      }

      const rawList = Array.isArray(req.body?.items)
        ? req.body.items
        : Array.isArray(req.body?.courseCodes)
          ? req.body.courseCodes
          : [];

      const seen = new Set();
      const normalizedEntries = [];
      for (const entry of rawList) {
        const code = normalizeCourseCode(
          typeof entry === 'string' ? entry : entry?.courseCode || entry?.code || entry?.id
        );
        if (!code || seen.has(code)) continue;
        seen.add(code);
        normalizedEntries.push({
          code,
          name: typeof entry === 'object' ? entry?.courseName || entry?.name || '' : '',
          department: typeof entry === 'object' ? entry?.department || '' : '',
        });
      }

      const dbCourses = await Course.find({ code: { $in: normalizedEntries.map((e) => e.code) } });
      const byCode = new Map(dbCourses.map((c) => [normalizeCourseCode(c.code), c]));

      const nextItems = normalizedEntries.map((entry) => {
        const dbCourse = byCode.get(entry.code);
        return {
          courseCode: entry.code,
          courseName: dbCourse?.name || entry.name || entry.code,
          department: dbCourse?.department || entry.department || '',
          addedAt: new Date(),
        };
      });

      const doc = await getOrCreateDoc(owner);
      doc.items = nextItems;
      await doc.save();
      await syncUserField(owner.user, doc.items);

      return res.status(200).json(formatListResponse(doc));
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }

  async function clear(req, res) {
    try {
      const owner = await resolveOwner({ ...req.query, ...req.body });
      if (!owner) {
        return res.status(400).json({ message: missingOwnerMsg });
      }

      const doc = await getOrCreateDoc(owner);
      doc.items = [];
      await doc.save();
      await syncUserField(owner.user, []);

      return res.status(200).json(formatListResponse(doc));
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }

  async function merge(req, res) {
    try {
      const owner = await resolveOwner({ userId: req.body?.userId, email: req.body?.email });
      const clientId = String(req.body?.clientId || '').trim();

      if (!owner || !owner.user) {
        return res.status(400).json({
          message: `Authenticated user is required to merge ${label}.`,
        });
      }

      const userDoc = await getOrCreateDoc(owner);
      if (!clientId) {
        return res.status(200).json(formatListResponse(userDoc));
      }

      const guestDoc = await Model.findOne({ ownerKey: `guest:${clientId}` });
      if (guestDoc && Array.isArray(guestDoc.items) && guestDoc.items.length > 0) {
        const existingSet = new Set(userDoc.items.map((item) => normalizeCourseCode(item.courseCode)));
        for (const item of guestDoc.items) {
          const code = normalizeCourseCode(item.courseCode);
          if (code && !existingSet.has(code)) {
            existingSet.add(code);
            userDoc.items.push({
              courseCode: code,
              courseName: item.courseName || code,
              department: item.department || '',
              addedAt: item.addedAt || new Date(),
            });
          }
        }
        await userDoc.save();
        await syncUserField(owner.user, userDoc.items);
        guestDoc.items = [];
        await guestDoc.save();
      }

      return res.status(200).json(formatListResponse(userDoc));
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  }

  return { get, toggleItem, addItem, removeItem, replace, clear, merge };
}
