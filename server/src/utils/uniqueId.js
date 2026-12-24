import crypto from 'node:crypto';
import { User } from '../models/User.js';

/**
 * Generate a collision-free 5-digit numeric string (10000-99999).
 * Range starts at 10000 so IDs never have confusing leading zeros.
 */
export async function generateUniqueFiveDigitId(maxAttempts = 30) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = crypto.randomInt(10000, 100000).toString();
    const existing = await User.exists({ uniqueId: candidate });
    if (!existing) {
      return candidate;
    }
  }

  throw new Error('Unable to allocate a unique 5-digit ID right now. Please try again.');
}
