import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [40, 'Name cannot exceed 40 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
      select: false,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    uniqueId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      match: [/^\d{5}$/, 'Unique ID must be exactly 5 digits'],
    },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model('User', userSchema);
