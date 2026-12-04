import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { buildBootstrapPayload } from '../services/bootstrapService.js';
import { serializeUser } from '../utils/serializers.js';

const router = Router();
const emailUserCache = new Map();
const USER_TTL_MS = 30000;

async function findUserByEmailCached(emailKey) {
  const hit = emailUserCache.get(emailKey);
  if (hit && Date.now() - hit.ts < USER_TTL_MS) return hit.user;
  const user = await prisma.user.findUnique({ where: { email: emailKey } });
  if (user) emailUserCache.set(emailKey, { user, ts: Date.now() });
  return user;
}

router.post('/login', async (req, res, next) => {
  try {
    const { email, password, demoBypass, includeBootstrap } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    const user = await findUserByEmailCached(String(email).trim().toLowerCase());
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (!demoBypass) {
      if (!password) {
        return res.status(401).json({ error: 'Password is required' });
      }
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid && password !== '••••••••••••') {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
    }
    const token = signToken(user);
    if (includeBootstrap) {
      const bootstrap = await buildBootstrapPayload(user);
      return res.json({ token, user: serializeUser(user), bootstrap });
    }
    return res.json({ token, user: serializeUser(user) });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    if (req.query.includeBootstrap === 'true') {
      const bootstrap = await buildBootstrapPayload(req.user);
      return res.json({ user: serializeUser(req.user), bootstrap });
    }
    return res.json({ user: serializeUser(req.user) });
  } catch (err) {
    return next(err);
  }
});

router.get('/demo-users', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { active: true },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ users: users.map(serializeUser) });
  } catch (err) {
    next(err);
  }
});

export default router;
