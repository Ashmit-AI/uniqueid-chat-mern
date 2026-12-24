/**
 * Build a shared CORS configuration for both Express and Socket.IO.
 */
export function getAllowedOrigins() {
  const origins = new Set();
  const raw = process.env.CLIENT_ORIGIN || '';

  for (const item of raw.split(',')) {
    const cleaned = item.trim().replace(/\/+$/, '');
    if (cleaned) {
      origins.add(cleaned);
    }
  }

  if (process.env.RENDER_EXTERNAL_URL) {
    origins.add(process.env.RENDER_EXTERNAL_URL.trim().replace(/\/+$/, ''));
  }

  if (origins.size === 0) {
    origins.add('http://localhost:5173');
  }

  return origins;
}

export function createCorsOptions() {
  const allowedOrigins = getAllowedOrigins();
  const allowAll = allowedOrigins.has('*');

  return {
    origin(origin, callback) {
      if (!origin || allowAll || allowedOrigins.has(origin.replace(/\/+$/, ''))) {
        return callback(null, true);
      }
      const err = new Error(`Origin not allowed by CORS: ${origin}`);
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  };
}
