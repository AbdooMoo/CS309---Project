import mongoose from 'mongoose';

export function createCourseListModel(modelName) {
  const itemSchema = new mongoose.Schema(
    {
      courseCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
      },
      courseName: {
        type: String,
        trim: true,
        default: '',
      },
      department: {
        type: String,
        trim: true,
        default: '',
      },
      addedAt: {
        type: Date,
        default: Date.now,
      },
    },
    { _id: false }
  );

  const listSchema = new mongoose.Schema(
    {
      ownerKey: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        index: true,
      },
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      userEmail: {
        type: String,
        lowercase: true,
        trim: true,
        default: '',
      },
      items: {
        type: [itemSchema],
        default: [],
      },
    },
    { timestamps: true }
  );

  return mongoose.models[modelName] || mongoose.model(modelName, listSchema);
}
