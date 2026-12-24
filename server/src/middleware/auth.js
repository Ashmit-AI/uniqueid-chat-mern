import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }
  return secret;
}

/**
 * Issue a signed JWT identifying the authenticated user.
 */
export function signAuthToken(userId) {
  return jwt.sign({ sub: String(userId) }, getJwtSecret(), { expiresIn: '7d' });
}

/**
 * Verify a bearer/socket JWT and fetch the corresponding User document.
 */
export async function verifyTokenAndLoadUser(token) {
  if (!token) {
    const error = new Error('Authentication token is missing');
    error.statusCode = 401;
    throw error;
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    const error = new Error('Invalid or expired session token');
    error.statusCode = 401;
    throw error;
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    const error = new Error('User account no longer exists');
    error.statusCode = 401;
    throw error;
  }

  return user;
}

/**
 * Express middleware enforcing Bearer token authentication.
 */
export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    req.user = await verifyTokenAndLoadUser(token);
    next();
  } catch (err) {
    res.status(err.statusCode || 401).json({ error: err.message });
  }
}
