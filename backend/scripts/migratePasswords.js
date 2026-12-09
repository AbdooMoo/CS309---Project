import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import { hashPassword, isBcryptHash } from '../utils/password.js';

dotenv.config();

async function migratePasswords() {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is required to run password migration.');
    process.exit(1);
  }

  await connectDB();
  const users = await User.find().select('+password');
  let migratedCount = 0;
  let alreadyHashedCount = 0;

  for (const user of users) {
    if (!user.password) {
      continue;
    }
    if (isBcryptHash(user.password)) {
      alreadyHashedCount += 1;
      continue;
    }
    const hashed = await hashPassword(user.password);
    await User.updateOne({ _id: user._id }, { $set: { password: hashed } });
    migratedCount += 1;
  }

  console.log(
    `Password migration completed. Migrated: ${migratedCount}, Already hashed: ${alreadyHashedCount}`
  );
  await mongoose.disconnect();
}

migratePasswords().catch((error) => {
  console.error('Password migration failed:', error.message);
  process.exit(1);
});
