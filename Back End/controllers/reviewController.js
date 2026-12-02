import Review from '../models/Review.js';
import User from '../models/User.js';

export async function getReviews(req, res) {
  try {
    const reviews = await Review.find().sort({ createdAt: -1 }).lean();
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
