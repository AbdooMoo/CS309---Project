import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import User from '../models/User.js';
import Course from '../models/Course.js';

export function normalizeCourseCode(code) {
  return String(code || '').replace(/\s+/g, '').toUpperCase();
}

function formatCartResponse(cart, extra = {}) {
  const items = Array.isArray(cart?.items) ? cart.items : [];
  return {
    _id: cart?._id || null,
    ownerKey: cart?.ownerKey || '',
    userId: cart?.userId || null,
    userEmail: cart?.userEmail || '',
    items,
    courseCodes: items.map((item) => normalizeCourseCode(item.courseCode)).filter(Boolean),
    updatedAt: cart?.updatedAt || null,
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

async function syncUserReportCart(user, items) {
  if (!user) return;
  const nextCodes = Array.from(
    new Set((Array.isArray(items) ? items : []).map((item) => normalizeCourseCode(item.courseCode)).filter(Boolean))
  );
  user.reportCart = nextCodes;
  await user.save();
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

async function getOrCreateCart(owner) {
  let cart = await Cart.findOne({ ownerKey: owner.ownerKey });
  if (!cart) {
    const seededItems = [];
    if (owner.user && Array.isArray(owner.user.reportCart) && owner.user.reportCart.length > 0) {
      const uniqueCodes = Array.from(new Set(owner.user.reportCart.map(normalizeCourseCode).filter(Boolean)));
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
    cart = await Cart.create({
      ownerKey: owner.ownerKey,
      userId: owner.userId || null,
      userEmail: owner.userEmail || '',
      items: seededItems,
    });
  } else if (owner.user && (!cart.userId || cart.userEmail !== owner.userEmail)) {
    cart.userId = owner.userId;
    cart.userEmail = owner.userEmail;
    await cart.save();
  }
  return cart;
}

export async function getCart(req, res) {
  try {
    const owner = await resolveOwner(req.query);
    if (!owner) {
      return res.status(400).json({ message: 'A user or cart client identifier is required.' });
    }
    const cart = await getOrCreateCart(owner);
    return res.status(200).json(formatCartResponse(cart));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function toggleCartItem(req, res) {
  try {
    const owner = await resolveOwner({ ...req.query, ...req.body });
    if (!owner) {
      return res.status(400).json({ message: 'A user or cart client identifier is required.' });
    }

    const code = normalizeCourseCode(req.body?.courseCode || req.body?.code || req.body?.id);
    if (!code) {
      return res.status(400).json({ message: 'Course code is required.' });
    }

    const cart = await getOrCreateCart(owner);
    const exists = cart.items.some((item) => normalizeCourseCode(item.courseCode) === code);

    let added = false;
    if (exists) {
      cart.items = cart.items.filter((item) => normalizeCourseCode(item.courseCode) !== code);
    } else {
      const meta = await resolveCourseMeta(code, req.body?.courseName || req.body?.name, req.body?.department);
      cart.items.push(meta);
      added = true;
    }

    await cart.save();
    await syncUserReportCart(owner.user, cart.items);
    return res.status(200).json(formatCartResponse(cart, { added }));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function addCartItem(req, res) {
  try {
    const owner = await resolveOwner({ ...req.query, ...req.body });
    if (!owner) {
      return res.status(400).json({ message: 'A user or cart client identifier is required.' });
    }

    const code = normalizeCourseCode(req.body?.courseCode || req.body?.code || req.body?.id);
    if (!code) {
      return res.status(400).json({ message: 'Course code is required.' });
    }

    const cart = await getOrCreateCart(owner);
    const exists = cart.items.some((item) => normalizeCourseCode(item.courseCode) === code);
    if (!exists) {
      const meta = await resolveCourseMeta(code, req.body?.courseName || req.body?.name, req.body?.department);
      cart.items.push(meta);
      await cart.save();
      await syncUserReportCart(owner.user, cart.items);
    }

    return res.status(200).json(formatCartResponse(cart, { added: !exists }));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function removeCartItem(req, res) {
  try {
    const owner = await resolveOwner({ ...req.query, ...req.body });
    if (!owner) {
      return res.status(400).json({ message: 'A user or cart client identifier is required.' });
    }

    const code = normalizeCourseCode(req.params.courseCode);
    if (!code) {
      return res.status(400).json({ message: 'Course code is required.' });
    }

    const cart = await getOrCreateCart(owner);
    cart.items = cart.items.filter((item) => normalizeCourseCode(item.courseCode) !== code);
    await cart.save();
    await syncUserReportCart(owner.user, cart.items);

    return res.status(200).json(formatCartResponse(cart));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function replaceCart(req, res) {
  try {
    const owner = await resolveOwner({ ...req.query, ...req.body });
    if (!owner) {
      return res.status(400).json({ message: 'A user or cart client identifier is required.' });
    }

    const rawList = Array.isArray(req.body?.items)
      ? req.body.items
      : Array.isArray(req.body?.courseCodes)
        ? req.body.courseCodes
        : [];

    const seen = new Set();
    const normalizedEntries = [];
    for (const entry of rawList) {
      const code = normalizeCourseCode(typeof entry === 'string' ? entry : entry?.courseCode || entry?.code || entry?.id);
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

    const cart = await getOrCreateCart(owner);
    cart.items = nextItems;
    await cart.save();
    await syncUserReportCart(owner.user, cart.items);

    return res.status(200).json(formatCartResponse(cart));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function clearCart(req, res) {
  try {
    const owner = await resolveOwner({ ...req.query, ...req.body });
    if (!owner) {
      return res.status(400).json({ message: 'A user or cart client identifier is required.' });
    }

    const cart = await getOrCreateCart(owner);
    cart.items = [];
    await cart.save();
    await syncUserReportCart(owner.user, []);

    return res.status(200).json(formatCartResponse(cart));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function mergeCart(req, res) {
  try {
    const owner = await resolveOwner({ userId: req.body?.userId, email: req.body?.email });
    const clientId = String(req.body?.clientId || '').trim();

    if (!owner || !owner.user) {
      return res.status(400).json({ message: 'Authenticated user is required to merge cart.' });
    }

    const userCart = await getOrCreateCart(owner);
    if (!clientId) {
      return res.status(200).json(formatCartResponse(userCart));
    }

    const guestCart = await Cart.findOne({ ownerKey: `guest:${clientId}` });
    if (guestCart && Array.isArray(guestCart.items) && guestCart.items.length > 0) {
      const existingSet = new Set(userCart.items.map((item) => normalizeCourseCode(item.courseCode)));
      for (const item of guestCart.items) {
        const code = normalizeCourseCode(item.courseCode);
        if (code && !existingSet.has(code)) {
          existingSet.add(code);
          userCart.items.push({
            courseCode: code,
            courseName: item.courseName || code,
            department: item.department || '',
            addedAt: item.addedAt || new Date(),
          });
        }
      }
      await userCart.save();
      await syncUserReportCart(owner.user, userCart.items);
      guestCart.items = [];
      await guestCart.save();
    }

    return res.status(200).json(formatCartResponse(userCart));
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}
