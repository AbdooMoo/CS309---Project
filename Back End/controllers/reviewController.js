import Review from '../models/Review.js';

export async function getReviews(req, res) {
  try {
    const reviews = await Review.find().sort({ createdAt: -1 });
    return res.status(200).json(reviews);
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

    const review = await Review.create({
      course,
      session,
      rating: Number(rating),
      comment,
      author,
      studentId,
    });

    return res.status(201).json(review);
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
