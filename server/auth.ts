import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { db, runTx } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'hacklab-ads-dev-secret-change-in-production';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'advertiser' | 'admin';
  adAccountId: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn: '7d' });
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token' });
    return;
  }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as AuthUser;
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
}

export function registerAuthRoutes(app: import('express').Express): void {
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    const row = db
      .prepare('SELECT id, email, name, password_hash, role FROM users WHERE email = ?')
      .get(String(email).trim().toLowerCase()) as
      | { id: string; email: string; name: string; password_hash: string; role: 'advertiser' | 'admin' }
      | undefined;

    if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const account = db
      .prepare('SELECT id FROM ad_accounts WHERE owner_user_id = ? LIMIT 1')
      .get(row.id) as { id: string } | undefined;

    const authUser: AuthUser = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      adAccountId: account?.id ?? '',
    };

    res.json({ token: signToken(authUser), user: authUser });
  });

  app.post('/api/auth/register', (req, res) => {
    const { email, password, name, businessName, websiteUrl, currency } = req.body ?? {};
    if (!email || !password || !name || !businessName) {
      res.status(400).json({ error: 'name, email, password, and businessName are required' });
      return;
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists' });
      return;
    }

    const userId = `usr_${uuidv4().slice(0, 8)}`;
    const adAccountId = `act_${Math.floor(100000 + Math.random() * 900000)}`;
    const pixelId = `HL-PX-${Math.floor(100000 + Math.random() * 900000)}`;
    const hash = bcrypt.hashSync(String(password), 10);

    runTx(() => {
      db.prepare('INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, ?)')
        .run(userId, cleanEmail, String(name).trim(), hash, 'advertiser');
      db.prepare(
        'INSERT INTO ad_accounts (id, owner_user_id, business_name, website_url, currency, wallet_balance_paise) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(adAccountId, userId, String(businessName).trim(), String(websiteUrl || ''), currency === 'USD' ? 'USD' : 'INR', 0);
      db.prepare('INSERT INTO pixels (id, ad_account_id, name, domain) VALUES (?, ?, ?, ?)')
        .run(pixelId, adAccountId, `${String(businessName).trim()} Pixel`, String(websiteUrl || '*'));
    });

    const authUser: AuthUser = {
      id: userId,
      email: cleanEmail,
      name: String(name).trim(),
      role: 'advertiser',
      adAccountId,
    };

    res.status(201).json({ token: signToken(authUser), user: authUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const account = db
      .prepare('SELECT * FROM ad_accounts WHERE id = ?')
      .get(req.user!.adAccountId);
    res.json({ user: req.user, adAccount: account });
  });
}
