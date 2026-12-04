import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-grievancehub-secret';
const userCache = new Map();
const USER_CACHE_TTL_MS = 20000;

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      level: user.level,
      companyName: user.companyName,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const payload = jwt.verify(token, JWT_SECRET);

    const cached = userCache.get(payload.sub);
    let user = null;
    if (cached && Date.now() - cached.ts < USER_CACHE_TTL_MS) {
      user = cached.user;
    } else {
      user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (user) {
        userCache.set(payload.sub, { user, ts: Date.now() });
      }
    }

    if (!user || !user.active) {
      return res.status(401).json({ error: 'Invalid or inactive session' });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient role permissions' });
    }
    return next();
  };
}
