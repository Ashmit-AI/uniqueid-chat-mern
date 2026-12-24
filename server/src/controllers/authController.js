import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { signAuthToken } from '../middleware/auth.js';
import { generateUniqueFiveDigitId } from '../utils/uniqueId.js';
import { toPublicUser } from '../utils/serialize.js';

/**
 * Register a new user and assign a unique 5-digit ID without requiring a phone number.
 */
export async function signup(req, res, next) {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (name.length < 2 || name.length > 40) {
      return res.status(400).json({ error: 'Name must be between 2 and 40 characters' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    const existingEmail = await User.exists({ email });
    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    let createdUser = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const uniqueId = await generateUniqueFiveDigitId();
      try {
        createdUser = await User.create({
          name,
          email,
          passwordHash,
          uniqueId,
        });
        break;
      } catch (err) {
        if (err?.code === 11000 && err?.keyPattern?.uniqueId) {
          continue;
        }
        if (err?.code === 11000 && err?.keyPattern?.email) {
          return res.status(409).json({ error: 'An account with this email already exists' });
        }
        throw err;
      }
    }

    if (!createdUser) {
      return res.status(503).json({ error: 'Could not allocate a unique 5-digit ID. Please retry.' });
    }

    const token = signAuthToken(createdUser._id);
    return res.status(201).json({
      token,
      user: toPublicUser(createdUser),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Authenticate an existing user and return their profile including their 5-digit Unique ID.
 */
export async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signAuthToken(user._id);
    return res.status(200).json({
      token,
      user: toPublicUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * Return the authenticated user's public profile (name + 5-digit Unique ID).
 */
export function getMe(req, res) {
  return res.status(200).json({
    user: toPublicUser(req.user),
  });
}
