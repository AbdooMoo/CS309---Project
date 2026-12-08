import Review from '../models/Review.js';
import User from '../models/User.js';

export async function getReviews(req, res) {
  try {
    const { status, includeAll } = req.query;
    const allowedStatuses = ['Pending Approval', 'Approved', 'Rejected'];
    let query = { status: 'Approved' };
    if (includeAll === 'true') {
      query = allowedStatuses.includes(status) ? { status } : {};
    } else if (allowedStatuses.includes(status) && status === 'Approved') {
      query = { status: 'Approved' };
    }

    const rawSearch = String(req.query.search || '').trim();
    if (rawSearch) {
      const escaped = rawSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      const matchingUsers = await User.find({
        $or: [
          { fullName: regex },
          { universityId: regex },
          { email: regex },
          { department: regex },
          { academicYear: regex },
        ],
      })
        .select('universityId')
        .lean();
      const matchingStudentIds = matchingUsers.map((u) => u.universityId).filter(Boolean);
      const searchOr = [
        { author: regex },
        { studentId: regex },
        { course: regex },
        { comment: regex },
        { session: regex },
      ];
      if (matchingStudentIds.length > 0) {
        searchOr.push({ studentId: { $in: matchingStudentIds } });
      }
      query = { ...query, $or: searchOr };
    }

    const reviews = await Review.find(query).sort({ createdAt: -1 }).lean();
    const studentIds = [...new Set(reviews.map((r) => r.studentId).filter(Boolean))];
    const users = studentIds.length > 0
      ? await User.find({ universityId: { $in: studentIds } })
          .select('fullName email universityId department academicYear phone')
          .lean()
      : [];

    const userMap = new Map(users.map((u) => [u.universityId, u]));

    const enriched = reviews.map((r) => {
      const stu = userMap.get(r.studentId);
      return {
        ...r,
        studentDetails: stu || {
          fullName: r.author || 'Student',
          universityId: r.studentId || 'N/A',
          email: '',
          department: '',
          academicYear: '',
          phone: '',
        },
      };
    });

    return res.status(200).json(enriched);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function createReview(req, res) {
  try {
    const { course, session, rating, comment, author, studentId } = req.body;

    if (!course || !rating || !comment) {
      return res.status(400).json({ message: 'Course, rating, and comment are required.' });
    }

    let stu = null;
    if (studentId) {
      stu = await User.findOne({ universityId: String(studentId).trim() })
        .select('fullName email universityId department academicYear phone')
        .lean();
    }

    const review = await Review.create({
      course,
      session,
      rating: Number(rating),
      comment,
      author: stu ? `${stu.fullName} (${stu.universityId})` : author,
      studentId,
      status: 'Pending Approval',
    });

    return res.status(201).json({
      ...review.toObject(),
      studentDetails: stu || {
        fullName: author || 'Student',
        universityId: studentId || 'N/A',
        email: '',
        department: '',
        academicYear: '',
        phone: '',
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function updateReviewStatus(req, res) {
  try {
    const { status, adminId } = req.body;

    if (!adminId) {
      return res.status(403).json({ message: 'Admin authorization is required.' });
    }

    const adminUser = await User.findById(adminId).select('role').lean();
    if (!adminUser || adminUser.role !== 'admin') {
      return res.status(403).json({ message: 'Only administrators can approve or reject reviews.' });
    }

    if (status !== 'Approved' && status !== 'Rejected') {
      return res.status(400).json({ message: 'Status must be Approved or Rejected.' });
    }

    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    ).lean();

    if (!review) {
      return res.status(404).json({ message: 'Review not found.' });
    }

    let stu = null;
    if (review.studentId) {
      stu = await User.findOne({ universityId: String(review.studentId).trim() })
        .select('fullName email universityId department academicYear phone')
        .lean();
    }

    return res.status(200).json({
      ...review,
      studentDetails: stu || {
        fullName: review.author || 'Student',
        universityId: review.studentId || 'N/A',
        email: '',
        department: '',
        academicYear: '',
        phone: '',
      },
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}

export async function deleteReview(req, res) {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      return res.status(404).json({ message: 'Review not found.' });
    }
    return res.status(200).json({ message: 'Review deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
}
