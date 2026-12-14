require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const webpush = require('web-push');
const { getTodayIST, getDailyAssignmentForStudent } = require('./data/questionBank');

const app = express();
app.set('env', 'production');
app.disable('x-powered-by');
app.set('trust proxy', 1);

const PORT = process.env.PORT || 5000;
const DB_FILE = path.join(__dirname, 'data', 'db.json');
const BACKUP_FILE = path.join(__dirname, 'data', 'db.backup.json');
const RUNTIME_SECRETS_FILE = path.join(__dirname, 'data', '.secrets.json');

// ----------------- RUNTIME SECRETS & CONFIG -----------------
function loadRuntimeSecrets() {
  if (
    process.env.SESSION_SECRET &&
    process.env.VAPID_PUBLIC_KEY &&
    process.env.VAPID_PRIVATE_KEY &&
    process.env.ADMIN_PASSWORD_HASH
  ) {
    return {
      sessionSecret: process.env.SESSION_SECRET,
      vapidPublicKey: process.env.VAPID_PUBLIC_KEY,
      vapidPrivateKey: process.env.VAPID_PRIVATE_KEY,
      vapidEmail: process.env.VAPID_EMAIL || 'mailto:contact.ariseandshine@gmail.com',
      adminUsername: process.env.ADMIN_USERNAME || 'asrar_admin',
      adminPasswordHash: process.env.ADMIN_PASSWORD_HASH
    };
  }

  // Fallback for environments where .env wasn't injected yet: deterministic secret so restarts never log users out
  if (fs.existsSync(RUNTIME_SECRETS_FILE)) {
    try {
      const existing = JSON.parse(fs.readFileSync(RUNTIME_SECRETS_FILE, 'utf8'));
      if (existing.adminUsername === 'ASL-ADMIN') return existing;
    } catch (_) {}
  }

  const vapid = webpush.generateVAPIDKeys();
  const deterministicSalt = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  const defaultPass = process.env.ADMIN_INITIAL_PASSWORD || 'ASL-ADMIN5666';
  const deterministicSessionSecret = crypto
    .createHash('sha256')
    .update('aslp_melvisharam_persistent_session_key_2026_v1')
    .digest('hex');
  const generated = {
    sessionSecret: process.env.SESSION_SECRET || deterministicSessionSecret,
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY || vapid.publicKey,
    vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || vapid.privateKey,
    vapidEmail: process.env.VAPID_EMAIL || 'mailto:contact.ariseandshine@gmail.com',
    adminUsername: process.env.ADMIN_USERNAME || 'ASL-ADMIN',
    adminPasswordHash:
      process.env.ADMIN_PASSWORD_HASH ||
      `scrypt$${deterministicSalt}$${crypto.scryptSync(defaultPass, deterministicSalt, 64).toString('hex')}`
  };
  try {
    fs.mkdirSync(path.dirname(RUNTIME_SECRETS_FILE), { recursive: true });
    fs.writeFileSync(RUNTIME_SECRETS_FILE, JSON.stringify(generated, null, 2), 'utf8');
  } catch (_) {}
  return generated;
}

const SECRETS = loadRuntimeSecrets();

webpush.setVapidDetails(
  SECRETS.vapidEmail,
  SECRETS.vapidPublicKey,
  SECRETS.vapidPrivateKey
);

// ----------------- SECURITY HEADERS & STRICT CORS -----------------
const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  'https://arise-and-shine-learning-point.onrender.com,http://localhost:5000,http://localhost:5173'
)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(self)');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://images.unsplash.com https://api.dicebear.com; media-src 'self' blob: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS policy: Origin not allowed'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-CSRF-Token']
  })
);

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// ----------------- INPUT SANITIZATION (ANTI-XSS) -----------------
function sanitizeText(val, maxLen = 1000) {
  if (typeof val !== 'string') return '';
  return val
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>?/gm, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+=/gi, '')
    .trim()
    .slice(0, maxLen);
}

// ----------------- CRYPTO: SCRYPT PASSWORD HASHING & HMAC SESSIONS -----------------
function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash) return false;
  if (storedHash.startsWith('scrypt$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, keyHex] = parts;
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(String(plainPassword), salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  }
  // Legacy fallback (never used once migrated)
  const a = Buffer.from(String(plainPassword));
  const b = Buffer.from(String(storedHash));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signSession(payloadObj) {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRETS.sessionSecret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySession(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.');
  const expectedSig = crypto.createHmac('sha256', SECRETS.sessionSecret).update(payloadB64).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  header.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = decodeURIComponent(pair.slice(idx + 1).trim());
      out[k] = v;
    }
  });
  return out;
}

function setSessionCookie(req, res, sessionData) {
  const token = signSession(sessionData);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const cookieParts = [
    `aslp_session=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    `Max-Age=${365 * 24 * 60 * 60}`
  ];
  if (isHttps) cookieParts.push('Secure');
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function clearSessionCookie(req, res) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const cookieParts = [
    'aslp_session=',
    'HttpOnly',
    'SameSite=Strict',
    'Path=/',
    'Max-Age=0'
  ];
  if (isHttps) cookieParts.push('Secure');
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

// ----------------- RATE LIMITING -----------------
const loginAttempts = new Map();
function rateLimitLogin(req, res, next) {
  const ip = req.ip || req.connection?.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = loginAttempts.get(ip) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + windowMs;
  }
  entry.count += 1;
  loginAttempts.set(ip, entry);
  if (entry.count > 80) {
    return res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes and try again.' });
  }
  next();
}

// ----------------- AUTHENTICATION MIDDLEWARE -----------------
function requireAuth(req, res, next) {
  const cookies = parseCookies(req);
  const session = verifySession(cookies.aslp_session);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  // CSRF check for state-changing routes
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    const csrfHeader = req.headers['x-csrf-token'];
    if (!csrfHeader || csrfHeader !== session.csrf) {
      return res.status(403).json({ error: 'Invalid or missing security CSRF token. Please refresh.' });
    }
  }
  req.user = session;
  next();
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Admin authorization required.' });
    }
    next();
  });
}

// ----------------- CRASH-PROOFING & IN-MEMORY DB CACHE -----------------
process.on('uncaughtException', (err) => {
  console.error('[Auto-Heal Guard] Caught uncaughtException:', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Auto-Heal Guard] Caught unhandledRejection:', reason);
});

let dbCache = null;

function loadDBFromDisk() {
  try {
    if (fs.existsSync(DB_FILE)) {
      return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    } else if (fs.existsSync(BACKUP_FILE)) {
      return JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8'));
    }
  } catch (err) {
    console.error('Error reading DB from disk');
  }
  return { centerInfo: {}, students: [], announcements: [], homeworks: [], feedbacks: [], pushSubscriptions: [] };
}

function readDB() {
  if (!dbCache) {
    dbCache = loadDBFromDisk();
  }
  return dbCache;
}

function writeDB(data) {
  dbCache = data;
  try {
    const payload = JSON.stringify(data, null, 2);
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, payload, 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
    fs.writeFileSync(BACKUP_FILE, payload, 'utf8');
    syncCloudBackup(payload);
    return true;
  } catch (err) {
    console.error('Error writing DB:', err.message);
    return false;
  }
}

let cloudBackupTimer = null;
function syncCloudBackup(payload) {
  const webhook = process.env.CLOUD_BACKUP_WEBHOOK_URL;
  if (!webhook) return;
  if (cloudBackupTimer) clearTimeout(cloudBackupTimer);
  cloudBackupTimer = setTimeout(() => {
    fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'arise-and-shine-learning-point',
        timestamp: new Date().toISOString(),
        snapshot: JSON.parse(payload)
      })
    }).catch(() => {});
  }, 3000);
}

function logAudit(db, actor, action, details) {
  db.auditLog = db.auditLog || [];
  db.auditLog.unshift({
    id: `AUD-${Date.now()}`,
    timestamp: new Date().toISOString(),
    actor: actor || 'admin',
    action,
    details
  });
  if (db.auditLog.length > 100) {
    db.auditLog = db.auditLog.slice(0, 100);
  }
}

function sanitizeStudent(student) {
  if (!student) return null;
  const { password, passwordHash, ...safe } = student;
  return safe;
}

const EXPLICIT_SIBLING_GROUPS = [
  ['ASL-101', 'ASL-108', 'ASL-120'],
  ['ASL-110', 'ASL-112'],
  ['ASL-117', 'ASL-118'],
  ['ASL-124', 'ASL-125'],
  ['ASL-126', 'ASL-127'],
  ['ASL-134', 'ASL-135']
];

function getSiblingsForStudent(db, student) {
  if (!student) return [];
  const sidUpper = student.id.toUpperCase();

  // Check explicit family sibling groups first
  const explicitGroup = EXPLICIT_SIBLING_GROUPS.find((grp) => grp.includes(sidUpper));
  if (explicitGroup) {
    return (db.students || [])
      .filter((other) => other.id.toUpperCase() !== sidUpper && explicitGroup.includes(other.id.toUpperCase()))
      .map((sib) => ({ id: sib.id, name: sib.name, grade: sib.grade, photo: sib.photo }));
  }

  const phoneDigits = (student.parentPhone || '').replace(/\D/g, '');
  const parentNorm = (student.parentName || '').trim().toLowerCase();
  if (phoneDigits.length < 8 || !parentNorm || parentNorm === 'parent / guardian') {
    return [];
  }
  return (db.students || [])
    .filter((other) => {
      if (other.id.toUpperCase() === sidUpper) return false;
      const otherDigits = (other.parentPhone || '').replace(/\D/g, '');
      const otherParent = (other.parentName || '').trim().toLowerCase();
      return otherDigits === phoneDigits && otherParent === parentNorm;
    })
    .map((sib) => ({
      id: sib.id,
      name: sib.name,
      grade: sib.grade,
      photo: sib.photo
    }));
}

// ----------------- WEB PUSH ENGINE -----------------
async function sendPushNotification({ targetRole, targetUserId = null, title, body, url = '/', tag = 'aslp-alert' }) {
  const db = readDB();
  const subs = db.pushSubscriptions || [];
  if (subs.length === 0) return;

  const matching = subs.filter((s) => {
    if (targetRole && s.role !== targetRole) return false;
    if (targetUserId && s.userId && s.userId.toUpperCase() !== targetUserId.toUpperCase()) return false;
    return true;
  });

  if (matching.length === 0) return;

  const payload = JSON.stringify({ title, body, url, tag, timestamp: Date.now() });
  const expiredEndpoints = new Set();

  await Promise.allSettled(
    matching.map(async (item) => {
      try {
        await webpush.sendNotification(item.subscription, payload);
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          expiredEndpoints.add(item.subscription.endpoint);
        }
      }
    })
  );

  if (expiredEndpoints.size > 0) {
    const freshDb = readDB();
    freshDb.pushSubscriptions = (freshDb.pushSubscriptions || []).filter(
      (s) => !expiredEndpoints.has(s.subscription?.endpoint)
    );
    writeDB(freshDb);
  }
}

// ----------------- HEALTH & AUTO-HEAL TELEMETRY -----------------
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    pid: process.pid,
    uptimeSeconds: Math.round(process.uptime()),
    memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
    autoHealRestarts: Number(process.env.AUTO_HEAL_RESTARTS || 0),
    lastHealAt: process.env.LAST_HEAL_AT || null
  });
});

// ----------------- PUBLIC CENTER INFO -----------------
app.get('/api/center', (req, res) => {
  const db = readDB();
  res.json(db.centerInfo || {});
});

// ----------------- AUTHENTICATION ROUTES -----------------
app.get('/api/auth/me', (req, res) => {
  const cookies = parseCookies(req);
  const session = verifySession(cookies.aslp_session);
  if (!session) {
    return res.status(401).json({ authenticated: false });
  }
  if (session.role === 'admin') {
    return res.json({
      authenticated: true,
      role: 'admin',
      csrfToken: session.csrf,
      admin: { name: session.name, username: session.id }
    });
  }
  const db = readDB();
  const student = (db.students || []).find((s) => s.id.toUpperCase() === session.id.toUpperCase());
  if (!student) {
    clearSessionCookie(req, res);
    return res.status(401).json({ authenticated: false });
  }
  return res.json({
    authenticated: true,
    role: 'student',
    csrfToken: session.csrf,
    student: sanitizeStudent(student),
    siblings: getSiblingsForStudent(db, student)
  });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ success: true });
});

// Student login by Student ID (ASL-101), Student Name, OR Parent Phone Number
app.post('/api/students/login', rateLimitLogin, (req, res) => {
  const { identifier, id, password } = req.body;
  const rawLogin = (identifier || id || '').trim();
  const cleanPass = (password || '').trim();

  if (!rawLogin || !cleanPass) {
    return res.status(400).json({ error: 'Please enter Student ID / Name / Parent Phone and Password.' });
  }

  const db = readDB();
  const loginUpper = rawLogin.toUpperCase();
  const loginDigits = rawLogin.replace(/\D/g, '');

  // Find all candidate students matching ID, exact/partial Name, or Parent Phone
  const candidates = (db.students || []).filter((s) => {
    const idMatch = s.id.toUpperCase() === loginUpper;
    const nameMatch = s.name.trim().toUpperCase() === loginUpper;
    const phoneDigits = (s.parentPhone || '').replace(/\D/g, '');
    const phoneMatch = loginDigits.length >= 8 && phoneDigits === loginDigits;
    return idMatch || nameMatch || phoneMatch;
  });

  // Match the exact child whose password verifies
  const matchedStudent = candidates.find((s) =>
    verifyPassword(cleanPass, s.passwordHash || s.password)
  );

  if (!matchedStudent) {
    return res.status(401).json({
      error: 'Invalid credentials. Check your Student ID (e.g. ASL-101), Name, or Parent Phone and Password.'
    });
  }

  const csrf = crypto.randomBytes(24).toString('hex');
  setSessionCookie(req, res, {
    role: 'student',
    id: matchedStudent.id,
    name: matchedStudent.name,
    csrf,
    exp: Date.now() + 365 * 24 * 60 * 60 * 1000
  });

  res.json({
    success: true,
    csrfToken: csrf,
    student: sanitizeStudent(matchedStudent),
    siblings: getSiblingsForStudent(db, matchedStudent)
  });
});

// Switch between sibling accounts (strictly verified same parentName + parentPhone)
app.post('/api/students/switch', requireAuth, (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only student/parent sessions can switch sibling profiles.' });
  }
  const { targetStudentId } = req.body;
  if (!targetStudentId) {
    return res.status(400).json({ error: 'Target student ID is required.' });
  }

  const db = readDB();
  const currentStudent = (db.students || []).find((s) => s.id.toUpperCase() === req.user.id.toUpperCase());
  const allowedSiblings = getSiblingsForStudent(db, currentStudent);
  const isAllowed = allowedSiblings.some((sib) => sib.id.toUpperCase() === targetStudentId.trim().toUpperCase());

  if (!isAllowed) {
    return res.status(403).json({ error: 'Forbidden: Target profile does not match the same parent name and phone number.' });
  }

  const targetStudent = (db.students || []).find((s) => s.id.toUpperCase() === targetStudentId.trim().toUpperCase());
  if (!targetStudent) {
    return res.status(404).json({ error: 'Sibling student not found.' });
  }

  const csrf = crypto.randomBytes(24).toString('hex');
  setSessionCookie(req, res, {
    role: 'student',
    id: targetStudent.id,
    name: targetStudent.name,
    csrf,
    exp: Date.now() + 365 * 24 * 60 * 60 * 1000
  });

  res.json({
    success: true,
    csrfToken: csrf,
    student: sanitizeStudent(targetStudent),
    siblings: getSiblingsForStudent(db, targetStudent)
  });
});

// Admin login (uses salted scrypt hash from environment)
app.post('/api/admin/login', rateLimitLogin, (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const cleanUser = username.trim().toLowerCase();
  const cleanPass = password.trim();

  if (
    cleanUser === SECRETS.adminUsername.toLowerCase() &&
    verifyPassword(cleanPass, SECRETS.adminPasswordHash)
  ) {
    const csrf = crypto.randomBytes(24).toString('hex');
    setSessionCookie(req, res, {
      role: 'admin',
      id: SECRETS.adminUsername,
      name: 'Center Director / Admin',
      csrf,
      exp: Date.now() + 365 * 24 * 60 * 60 * 1000
    });
    return res.json({
      success: true,
      csrfToken: csrf,
      admin: { name: 'Center Director / Admin', username: SECRETS.adminUsername }
    });
  }

  return res.status(401).json({ error: 'Invalid Admin credentials.' });
});

// ----------------- PUSH NOTIFICATION SUBSCRIPTIONS -----------------
app.get('/api/push/vapid-public-key', (req, res) => {
  res.json({ publicKey: SECRETS.vapidPublicKey });
});

app.post('/api/push/subscribe', requireAuth, (req, res) => {
  const { subscription } = req.body;
  if (!subscription || !subscription.endpoint) {
    return res.status(400).json({ error: 'Valid push subscription is required.' });
  }

  const db = readDB();
  db.pushSubscriptions = db.pushSubscriptions || [];
  // Replace existing subscription for same endpoint
  db.pushSubscriptions = db.pushSubscriptions.filter(
    (s) => s.subscription?.endpoint !== subscription.endpoint
  );
  db.pushSubscriptions.push({
    role: req.user.role,
    userId: req.user.id,
    subscription,
    createdAt: new Date().toISOString()
  });
  writeDB(db);
  res.json({ success: true, message: 'Device subscribed for real-time notifications.' });
});

// ----------------- NATIVE ANDROID BACKGROUND NOTIFICATIONS -----------------
function hashDeviceToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

app.post('/api/mobile/device-token', requireAuth, (req, res) => {
  const db = readDB();
  db.mobileDeviceTokens = db.mobileDeviceTokens || [];
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashDeviceToken(rawToken);

  // Keep at most 10 tokens per userId to prevent unbounded growth
  const existingOthers = db.mobileDeviceTokens.filter((t) => t.userId !== req.user.id);
  const mine = db.mobileDeviceTokens.filter((t) => t.userId === req.user.id).slice(0, 9);
  db.mobileDeviceTokens = [
    { tokenHash, userId: req.user.id, role: req.user.role, createdAt: new Date().toISOString() },
    ...mine,
    ...existingOthers
  ].slice(0, 500);

  writeDB(db);
  res.json({ success: true, deviceToken: rawToken, userId: req.user.id, role: req.user.role });
});

app.get('/api/mobile/notifications', (req, res) => {
  const auth = req.headers.authorization || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!bearer) {
    return res.status(401).json({ error: 'Missing device token' });
  }

  const db = readDB();
  const tokenHash = hashDeviceToken(bearer);
  const record = (db.mobileDeviceTokens || []).find((t) => t.tokenHash === tokenHash);
  if (!record) {
    return res.status(401).json({ error: 'Invalid or expired device token' });
  }

  const notifications = [];
  const today = getTodayIST();

  if (record.role === 'student') {
    const st = (db.students || []).find((s) => s.id.toUpperCase() === record.userId.toUpperCase());
    if (st) {
      // 1. Latest announcements
      (db.announcements || []).slice(0, 3).forEach((ann) => {
        notifications.push({
          id: `ann-${ann.id}`,
          title: `Announcement: ${ann.title}`,
          body: (ann.content || '').slice(0, 140)
        });
      });

      // 2. Pending daily MCQ assignments
      const asgn = getDailyAssignmentForStudent(st, today);
      const expected = asgn.subjects.length;
      const done = (db.assignmentScores || []).filter(
        (a) => a.studentId.toUpperCase() === st.id.toUpperCase() && a.date === today
      ).length;
      if (done < expected) {
        notifications.push({
          id: `asgn-${today}-${st.id}-${done}`,
          title: `Daily Assignment Pending (${st.name}) 📚`,
          body: `${done}/${expected} subjects completed today (${asgn.board} Class ${asgn.classNum}). Please complete today's 15-mark MCQs!`
        });
      }

      // 3. Unpaid fee alert
      if ((st.fee?.status || '').toUpperCase() !== 'PAID') {
        notifications.push({
          id: `fee-${st.id}-${st.fee?.nextDueDate || today}`,
          title: `Tuition Fee Pending (${st.name})`,
          body: `Monthly tuition fee (₹${st.fee?.monthlyFee || 1500}) is pending. Please clear at your earliest convenience.`
        });
      }

      // 4. Faculty replies on student's feedbacks/leaves
      (db.feedbacks || [])
        .filter((f) => f.studentId.toUpperCase() === st.id.toUpperCase() && f.adminReply)
        .slice(0, 3)
        .forEach((f) => {
          notifications.push({
            id: `reply-${f.id}-${f.status}`,
            title: `Faculty Replied: ${f.category}`,
            body: f.adminReply.slice(0, 140)
          });
        });
    }
  } else if (record.role === 'admin') {
    // 1. Pending leave / parent queries
    (db.feedbacks || [])
      .filter((f) => f.status === 'Pending')
      .slice(0, 5)
      .forEach((f) => {
        notifications.push({
          id: `adm-fb-${f.id}`,
          title: `New ${f.category} from ${f.studentName}`,
          body: (f.message || '').slice(0, 140)
        });
      });

    // 2. Recent parent-submitted homeworks
    (db.homeworks || []).slice(0, 3).forEach((hw) => {
      notifications.push({
        id: `adm-hw-${hw.id}`,
        title: `Homework Submitted: ${hw.studentName || hw.studentId}`,
        body: `${hw.subject || 'School Homework'} — ${(hw.title || hw.description || 'Photo uploaded').slice(0, 120)}`
      });
    });
  }

  res.json({ notifications });
});

// ----------------- STUDENTS CRUD (STRICTLY PROTECTED) -----------------
app.get('/api/students', requireAdmin, (req, res) => {
  const db = readDB();
  const { search, grade } = req.query;
  let list = (db.students || []).map(sanitizeStudent);

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.parentPhone && s.parentPhone.includes(q)) ||
        (s.school && s.school.toLowerCase().includes(q))
    );
  }
  if (grade) {
    list = list.filter((s) => s.grade.toLowerCase().includes(grade.toLowerCase()));
  }
  res.json(list);
});

app.get('/api/students/:id', requireAuth, (req, res) => {
  if (req.user.role !== 'admin' && req.user.id.toUpperCase() !== req.params.id.toUpperCase()) {
    return res.status(403).json({ error: 'Forbidden: You can only view your own student profile.' });
  }
  const db = readDB();
  const student = (db.students || []).find((s) => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (!student) return res.status(404).json({ error: 'Student not found' });
  res.json(sanitizeStudent(student));
});

app.post('/api/students', requireAdmin, async (req, res) => {
  const db = readDB();
  const newStudent = req.body;

  if (!newStudent.id || !newStudent.name) {
    return res.status(400).json({ error: 'Student ID and Name are required' });
  }

  const cleanId = sanitizeText(newStudent.id, 30).toUpperCase();
  if ((db.students || []).some((s) => s.id.toUpperCase() === cleanId)) {
    return res.status(400).json({ error: `Student with ID "${cleanId}" already exists.` });
  }

  const rawPass = (newStudent.password || cleanId).trim();
  const studentBoard = newStudent.board === 'CBSE' ? 'CBSE' : 'Matric';
  const studentRecord = {
    id: cleanId,
    passwordHash: hashPassword(rawPass),
    name: sanitizeText(newStudent.name, 100),
    gender: sanitizeText(newStudent.gender || 'Male', 20),
    photo: newStudent.photo || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(newStudent.name)}`,
    grade: sanitizeText(newStudent.grade || 'Class 1', 80),
    board: studentBoard,
    school: sanitizeText(newStudent.school || 'Melvisharam', 150),
    parentName: sanitizeText(newStudent.parentName || 'Parent / Guardian', 100),
    parentPhone: sanitizeText(newStudent.parentPhone || '', 20),
    studentPhone: sanitizeText(newStudent.studentPhone || '', 20),
    rollNo: sanitizeText(newStudent.rollNo || cleanId, 30),
    joinDate: newStudent.joinDate || new Date().toISOString().split('T')[0],
    assignmentStats: {
      totalScore: 0,
      totalMax: 0,
      averagePct: 0,
      completedCount: 0,
      lastDate: null
    },
    attendance: newStudent.attendance || {
      totalClasses: 1,
      attendedClasses: 1,
      percentage: 100,
      todayStatus: 'Present',
      recentHistory: [{ date: new Date().toISOString().split('T')[0], status: 'Present', note: 'Joined center' }]
    },
    behaviour: newStudent.behaviour || {
      score: 95,
      grade: 'A+',
      disciplineRating: 4.8,
      participationRating: 4.8,
      homeworkCompletion: 95,
      teacherRemarks: 'Enrolled at Arise and Shine Learning Point.',
      badges: ['Enrolled']
    },
    fee: newStudent.fee || {
      monthlyFee: Number(newStudent.monthlyFee) || 1200,
      status: 'PAID',
      lastPaidDate: new Date().toISOString().split('T')[0],
      receiptNo: `ASL-REC-${Math.floor(10000 + Math.random() * 90000)}`,
      nextDueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      paymentMode: 'Cash',
      notes: 'Admission recorded'
    }
  };

  db.students.push(studentRecord);
  writeDB(db);

  // Instantly activate today's class & board assignments and notify parent/student if subscribed
  const todayAssignment = getDailyAssignmentForStudent(studentRecord, getTodayIST());
  await sendPushNotification({
    targetRole: 'student',
    targetUserId: studentRecord.id,
    title: `Welcome ${studentRecord.name}! Daily Goals Active 📚`,
    body: `Your ${todayAssignment.board} Class ${todayAssignment.classNum} daily 15-mark MCQ assignments (${todayAssignment.subjects.length} subjects) are now active!`,
    url: '/',
    tag: `welcome-asgn-${studentRecord.id}`
  });

  res.status(201).json({
    success: true,
    student: sanitizeStudent(studentRecord),
    assignmentActivated: true,
    dailySubjectsCount: todayAssignment.subjects.length
  });
});

app.put('/api/students/:id', requireAdmin, (req, res) => {
  const db = readDB();
  const idx = (db.students || []).findIndex((s) => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (idx === -1) return res.status(404).json({ error: 'Student not found' });

  const existing = db.students[idx];
  const updated = { ...existing };

  // Allow Admin to edit EVERY detail safely
  if (req.body.newId && req.body.newId.trim().toUpperCase() !== existing.id.toUpperCase()) {
    const targetNewId = sanitizeText(req.body.newId, 30).toUpperCase();
    if (db.students.some((s, i) => i !== idx && s.id.toUpperCase() === targetNewId)) {
      return res.status(400).json({ error: `Student ID "${targetNewId}" already exists.` });
    }
    updated.id = targetNewId;
  }
  if (req.body.name !== undefined) updated.name = sanitizeText(req.body.name, 100);
  if (req.body.grade !== undefined) updated.grade = sanitizeText(req.body.grade, 80);
  if (req.body.board !== undefined) updated.board = req.body.board === 'CBSE' ? 'CBSE' : 'Matric';
  if (req.body.school !== undefined) updated.school = sanitizeText(req.body.school, 150);
  if (req.body.parentName !== undefined) updated.parentName = sanitizeText(req.body.parentName, 100);
  if (req.body.parentPhone !== undefined) updated.parentPhone = sanitizeText(req.body.parentPhone, 20);
  if (req.body.studentPhone !== undefined) updated.studentPhone = sanitizeText(req.body.studentPhone, 20);
  if (req.body.rollNo !== undefined) updated.rollNo = sanitizeText(req.body.rollNo, 30);
  if (req.body.joinDate !== undefined) updated.joinDate = sanitizeText(req.body.joinDate, 20);
  if (req.body.gender !== undefined) updated.gender = sanitizeText(req.body.gender, 20);
  if (req.body.photo !== undefined && req.body.photo) updated.photo = req.body.photo;
  if (req.body.password && req.body.password.trim()) {
    updated.passwordHash = hashPassword(req.body.password.trim());
    delete updated.password;
  }

  // Fee details
  const nextFee = { ...(existing.fee || {}) };
  if (req.body.monthlyFee !== undefined) nextFee.monthlyFee = Number(req.body.monthlyFee);
  if (req.body.feeStatus !== undefined) nextFee.status = sanitizeText(req.body.feeStatus, 20).toUpperCase();
  if (req.body.paymentMode !== undefined) nextFee.paymentMode = sanitizeText(req.body.paymentMode, 40);
  if (req.body.nextDueDate !== undefined) nextFee.nextDueDate = sanitizeText(req.body.nextDueDate, 20);
  if (req.body.lastPaidDate !== undefined) nextFee.lastPaidDate = sanitizeText(req.body.lastPaidDate, 20);
  if (req.body.feeNotes !== undefined) nextFee.notes = sanitizeText(req.body.feeNotes, 300);
  updated.fee = nextFee;

  // Attendance details
  const nextAtt = { ...(existing.attendance || {}) };
  if (req.body.totalClasses !== undefined) nextAtt.totalClasses = Math.max(0, Number(req.body.totalClasses));
  if (req.body.attendedClasses !== undefined) nextAtt.attendedClasses = Math.max(0, Number(req.body.attendedClasses));
  if (req.body.todayStatus !== undefined) nextAtt.todayStatus = sanitizeText(req.body.todayStatus, 20);
  if (nextAtt.totalClasses > 0) {
    nextAtt.percentage = Number(((nextAtt.attendedClasses / nextAtt.totalClasses) * 100).toFixed(1));
  }
  updated.attendance = nextAtt;

  // Behaviour details
  const nextBeh = { ...(existing.behaviour || {}) };
  if (req.body.behaviourScore !== undefined) nextBeh.score = Number(req.body.behaviourScore);
  if (req.body.behaviourGrade !== undefined) nextBeh.grade = sanitizeText(req.body.behaviourGrade, 10);
  if (req.body.teacherRemarks !== undefined) nextBeh.teacherRemarks = sanitizeText(req.body.teacherRemarks, 500);
  updated.behaviour = nextBeh;

  db.students[idx] = updated;
  writeDB(db);
  res.json({ success: true, student: sanitizeStudent(updated) });
});

app.put('/api/students/:id/photo', requireAdmin, (req, res) => {
  const db = readDB();
  const student = (db.students || []).find((s) => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const { photo } = req.body;
  if (!photo) return res.status(400).json({ error: 'Photo data or URL is required' });

  student.photo = photo;
  writeDB(db);
  res.json({ success: true, student: sanitizeStudent(student), message: 'Student photo updated successfully' });
});

app.delete('/api/students/:id', requireAdmin, (req, res) => {
  const db = readDB();
  const target = (db.students || []).find((s) => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (!target) {
    return res.status(404).json({ error: 'Student not found' });
  }
  db.students = db.students.filter((s) => s.id.toUpperCase() !== req.params.id.toUpperCase());
  logAudit(db, req.user.id, 'DELETE_STUDENT', `Removed ${target.name} (${target.id})`);
  writeDB(db);
  res.json({ success: true, message: 'Student removed successfully' });
});

// ----------------- ATTENDANCE UPDATES + PUSH ALERT -----------------
app.put('/api/students/:id/attendance', requireAdmin, async (req, res) => {
  const db = readDB();
  const student = (db.students || []).find((s) => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const status = sanitizeText(req.body.status || 'Present', 20);
  const note = sanitizeText(req.body.note || '', 200);
  const recordDate = req.body.date || new Date().toISOString().split('T')[0];

  student.attendance = student.attendance || { totalClasses: 0, attendedClasses: 0, percentage: 0, recentHistory: [] };
  student.attendance.todayStatus = status;

  const histIdx = student.attendance.recentHistory.findIndex((h) => h.date === recordDate);
  if (histIdx >= 0) {
    student.attendance.recentHistory[histIdx].status = status;
    if (note) student.attendance.recentHistory[histIdx].note = note;
  } else {
    student.attendance.recentHistory.unshift({
      date: recordDate,
      status,
      note: note || (status === 'Present' ? 'Attended class' : status)
    });
    student.attendance.totalClasses = (student.attendance.totalClasses || 0) + 1;
    if (status === 'Present' || status === 'Late') {
      student.attendance.attendedClasses = (student.attendance.attendedClasses || 0) + 1;
    }
  }

  if (student.attendance.totalClasses > 0) {
    student.attendance.percentage = Number(
      ((student.attendance.attendedClasses / student.attendance.totalClasses) * 100).toFixed(1)
    );
  }

  writeDB(db);

  // Push notification if child is marked Absent or Leave
  if (status === 'Absent' || status === 'Leave') {
    await sendPushNotification({
      targetRole: 'student',
      targetUserId: student.id,
      title: `Attendance Alert: ${student.name}`,
      body: `${student.name} (${student.id}) was marked ${status} on ${recordDate}.`,
      url: '/',
      tag: `att-${student.id}-${recordDate}`
    });
  }

  res.json({ success: true, student: sanitizeStudent(student) });
});

app.post('/api/attendance/bulk', requireAdmin, (req, res) => {
  const db = readDB();
  const status = sanitizeText(req.body.status || 'Present', 20);
  const targetDate = req.body.date || new Date().toISOString().split('T')[0];

  (db.students || []).forEach((student) => {
    student.attendance = student.attendance || { totalClasses: 0, attendedClasses: 0, percentage: 0, recentHistory: [] };
    student.attendance.todayStatus = status;

    const histIdx = student.attendance.recentHistory.findIndex((h) => h.date === targetDate);
    if (histIdx >= 0) {
      student.attendance.recentHistory[histIdx].status = status;
    } else {
      student.attendance.recentHistory.unshift({ date: targetDate, status, note: `Marked ${status}` });
      student.attendance.totalClasses = (student.attendance.totalClasses || 0) + 1;
      if (status === 'Present' || status === 'Late') {
        student.attendance.attendedClasses = (student.attendance.attendedClasses || 0) + 1;
      }
    }

    if (student.attendance.totalClasses > 0) {
      student.attendance.percentage = Number(
        ((student.attendance.attendedClasses / student.attendance.totalClasses) * 100).toFixed(1)
      );
    }
  });

  writeDB(db);
  res.json({ success: true, message: `Marked all students as ${status} for ${targetDate}` });
});

// ----------------- BEHAVIOUR UPDATES -----------------
app.put('/api/students/:id/behaviour', requireAdmin, (req, res) => {
  const db = readDB();
  const student = (db.students || []).find((s) => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const { score, teacherRemarks, grade, disciplineRating, participationRating, homeworkCompletion, badges } = req.body;
  student.behaviour = {
    ...student.behaviour,
    score: score !== undefined ? Number(score) : student.behaviour?.score || 90,
    teacherRemarks: teacherRemarks ? sanitizeText(teacherRemarks, 500) : student.behaviour?.teacherRemarks || '',
    grade: grade ? sanitizeText(grade, 10) : (score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B+' : 'B'),
    disciplineRating: disciplineRating || student.behaviour?.disciplineRating || 4.5,
    participationRating: participationRating || student.behaviour?.participationRating || 4.5,
    homeworkCompletion: homeworkCompletion || student.behaviour?.homeworkCompletion || 90,
    badges: Array.isArray(badges) ? badges.map((b) => sanitizeText(b, 40)) : student.behaviour?.badges || ['Good Learner']
  };

  writeDB(db);
  res.json({ success: true, student: sanitizeStudent(student) });
});

// ----------------- FEE UPDATES + UNPAID PUSH ALERT -----------------
app.put('/api/students/:id/fee', requireAdmin, async (req, res) => {
  const db = readDB();
  const student = (db.students || []).find((s) => s.id.toUpperCase() === req.params.id.toUpperCase());
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const { status, monthlyFee, nextDueDate, lastPaidDate, paymentMode, notes, receiptNo } = req.body;
  const cleanStatus = sanitizeText(status || student.fee?.status || 'PENDING', 20).toUpperCase();

  student.fee = {
    ...student.fee,
    status: cleanStatus,
    monthlyFee: monthlyFee !== undefined ? Number(monthlyFee) : student.fee?.monthlyFee || 1200,
    nextDueDate: nextDueDate || student.fee?.nextDueDate,
    lastPaidDate: lastPaidDate || (cleanStatus === 'PAID' ? new Date().toISOString().split('T')[0] : student.fee?.lastPaidDate),
    paymentMode: paymentMode ? sanitizeText(paymentMode, 40) : student.fee?.paymentMode || 'Cash',
    notes: notes !== undefined ? sanitizeText(notes, 300) : student.fee?.notes,
    receiptNo: receiptNo || (cleanStatus === 'PAID' ? `ASL-REC-${Math.floor(10000 + Math.random() * 90000)}` : student.fee?.receiptNo)
  };

  writeDB(db);

  if (cleanStatus !== 'PAID') {
    await sendPushNotification({
      targetRole: 'student',
      targetUserId: student.id,
      title: `Fee Reminder: ${student.name}`,
      body: `Monthly tuition fee (₹${student.fee.monthlyFee}) is marked ${cleanStatus}. Please clear at the center.`,
      url: '/',
      tag: `fee-${student.id}`
    });
  }

  res.json({ success: true, student: sanitizeStudent(student) });
});

// ----------------- ANNOUNCEMENTS + PUSH BROADCAST -----------------
app.get('/api/announcements', requireAuth, (req, res) => {
  const db = readDB();
  res.json(db.announcements || []);
});

app.post('/api/announcements', requireAdmin, async (req, res) => {
  const db = readDB();
  const title = sanitizeText(req.body.title, 150);
  const content = sanitizeText(req.body.content, 1500);
  const category = sanitizeText(req.body.category || 'Notice', 40);
  const target = sanitizeText(req.body.target || 'All Batches', 60);
  const isPinned = Boolean(req.body.isPinned);

  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  const newAnn = {
    id: `ANN-${Date.now()}`,
    title,
    content,
    category,
    target,
    date: new Date().toISOString().split('T')[0],
    isPinned,
    author: 'Administration - Arise & Shine'
  };

  db.announcements = db.announcements || [];
  db.announcements.unshift(newAnn);
  writeDB(db);

  await sendPushNotification({
    targetRole: 'student',
    title: `📢 ${title}`,
    body: content.slice(0, 140),
    url: '/',
    tag: newAnn.id
  });

  res.status(201).json({ success: true, announcement: newAnn });
});

app.put('/api/announcements/:id', requireAdmin, async (req, res) => {
  const db = readDB();
  const ann = (db.announcements || []).find((a) => a.id === req.params.id);
  if (!ann) return res.status(404).json({ error: 'Announcement not found' });

  if (req.body.title) ann.title = sanitizeText(req.body.title, 150);
  if (req.body.content) ann.content = sanitizeText(req.body.content, 1500);
  if (req.body.category) ann.category = sanitizeText(req.body.category, 40);
  if (req.body.target) ann.target = sanitizeText(req.body.target, 60);
  if (req.body.isPinned !== undefined) ann.isPinned = Boolean(req.body.isPinned);
  ann.updatedAt = new Date().toISOString().split('T')[0];

  writeDB(db);

  await sendPushNotification({
    targetRole: 'student',
    title: `📢 Updated: ${ann.title}`,
    body: ann.content.slice(0, 140),
    url: '/',
    tag: ann.id
  });

  res.json({ success: true, announcement: ann });
});

app.delete('/api/announcements/:id', requireAdmin, (req, res) => {
  const db = readDB();
  db.announcements = (db.announcements || []).filter((a) => a.id !== req.params.id);
  writeDB(db);
  res.json({ success: true, message: 'Announcement deleted' });
});

// ----------------- HOMEWORK -----------------
app.get('/api/homeworks', requireAuth, (req, res) => {
  const db = readDB();
  const { studentId } = req.query;
  let list = db.homeworks || [];
  if (req.user.role === 'student') {
    list = list.filter((h) => h.studentId.toUpperCase() === req.user.id.toUpperCase());
  } else if (studentId) {
    list = list.filter((h) => h.studentId.toUpperCase() === studentId.toUpperCase());
  }
  res.json(list);
});

app.post('/api/homeworks', requireAuth, async (req, res) => {
  const db = readDB();
  const targetStudentId = req.user.role === 'student' ? req.user.id : (req.body.studentId || '').toUpperCase();
  const subject = sanitizeText(req.body.subject, 80);
  const description = sanitizeText(req.body.description || 'School homework worksheet shared by parent.', 600);
  const rawPhotos = Array.isArray(req.body.photos)
    ? req.body.photos.filter((p) => typeof p === 'string' && p.length > 0).slice(0, 10)
    : (req.body.photoUrl ? [req.body.photoUrl] : []);

  if (!targetStudentId || !subject) {
    return res.status(400).json({ error: 'Student ID and subject are required' });
  }

  const student = (db.students || []).find((s) => s.id.toUpperCase() === targetStudentId.toUpperCase());
  const newHw = {
    id: `HW-${Date.now()}`,
    studentId: targetStudentId.toUpperCase(),
    studentName: student ? student.name : 'Student',
    grade: student ? student.grade : 'General',
    schoolName: sanitizeText(req.body.schoolName || (student ? student.school : ''), 150),
    subject,
    description,
    photoUrl: rawPhotos[0] || '',
    photos: rawPhotos,
    submittedAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' }),
    status: 'Submitted',
    adminRemarks: ''
  };

  db.homeworks = db.homeworks || [];
  db.homeworks.unshift(newHw);
  writeDB(db);

  // Push WhatsApp-style alert to Admin's phone
  await sendPushNotification({
    targetRole: 'admin',
    title: `📚 New School Homework: ${newHw.studentName}`,
    body: `${subject} (${rawPhotos.length} photo${rawPhotos.length === 1 ? '' : 's'}) sent by parent.`,
    url: '/admin',
    tag: newHw.id
  });

  res.status(201).json({ success: true, homework: newHw });
});

app.delete('/api/homeworks/:id', requireAdmin, (req, res) => {
  const db = readDB();
  db.homeworks = (db.homeworks || []).filter((h) => h.id !== req.params.id);
  writeDB(db);
  res.json({ success: true, message: 'Homework record deleted' });
});

app.put('/api/homeworks/:id', requireAdmin, (req, res) => {
  const db = readDB();
  const hw = (db.homeworks || []).find((h) => h.id === req.params.id);
  if (!hw) return res.status(404).json({ error: 'Homework record not found' });

  if (req.body.status) hw.status = sanitizeText(req.body.status, 30);
  if (req.body.adminRemarks !== undefined) hw.adminRemarks = sanitizeText(req.body.adminRemarks, 500);

  writeDB(db);
  res.json({ success: true, homework: hw });
});

// ----------------- FEEDBACK & LEAVE REQUESTS + ADMIN PUSH -----------------
app.get('/api/feedbacks', requireAuth, (req, res) => {
  const db = readDB();
  const { studentId } = req.query;
  let list = db.feedbacks || [];
  if (req.user.role === 'student') {
    list = list.filter((f) => f.studentId.toUpperCase() === req.user.id.toUpperCase());
  } else if (studentId) {
    list = list.filter((f) => f.studentId.toUpperCase() === studentId.toUpperCase());
  }
  res.json(list);
});

app.post('/api/feedbacks', requireAuth, async (req, res) => {
  const db = readDB();
  const targetStudentId = req.user.role === 'student' ? req.user.id : (req.body.studentId || '').toUpperCase();
  const message = sanitizeText(req.body.message, 1000);
  const category = sanitizeText(req.body.category || req.body.subject || 'Leave / Parent Message', 80);

  if (!targetStudentId || !message) {
    return res.status(400).json({ error: 'Student ID and message are required' });
  }

  const student = (db.students || []).find((s) => s.id.toUpperCase() === targetStudentId.toUpperCase());
  const newFeedback = {
    id: `FB-${Date.now()}`,
    studentId: targetStudentId.toUpperCase(),
    studentName: student ? student.name : 'Student',
    parentName: sanitizeText(req.body.parentName || (student ? student.parentName : 'Parent'), 100),
    parentPhone: sanitizeText(req.body.parentPhone || (student ? student.parentPhone : ''), 20),
    category,
    message,
    submittedAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' }),
    status: 'Pending',
    adminReply: '',
    repliedAt: ''
  };

  db.feedbacks = db.feedbacks || [];
  db.feedbacks.unshift(newFeedback);
  writeDB(db);

  // Push notification to Admin's phone
  await sendPushNotification({
    targetRole: 'admin',
    title: `💬 ${category}: ${newFeedback.studentName}`,
    body: `${newFeedback.parentName}: ${message.slice(0, 120)}`,
    url: '/admin',
    tag: newFeedback.id
  });

  res.status(201).json({ success: true, feedback: newFeedback });
});

app.put('/api/feedbacks/:id', requireAdmin, async (req, res) => {
  const db = readDB();
  const fb = (db.feedbacks || []).find((f) => f.id === req.params.id);
  if (!fb) return res.status(404).json({ error: 'Feedback record not found' });

  if (req.body.adminReply !== undefined) fb.adminReply = sanitizeText(req.body.adminReply, 800);
  fb.status = sanitizeText(req.body.status || 'Replied', 30);
  fb.repliedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' });

  writeDB(db);

  await sendPushNotification({
    targetRole: 'student',
    targetUserId: fb.studentId,
    title: `Faculty Replied: ${fb.category}`,
    body: fb.adminReply.slice(0, 140),
    url: '/',
    tag: `reply-${fb.id}`
  });

  res.json({ success: true, feedback: fb });
});

app.delete('/api/feedbacks/:id', requireAdmin, (req, res) => {
  const db = readDB();
  const initialLen = (db.feedbacks || []).length;
  db.feedbacks = (db.feedbacks || []).filter((f) => f.id !== req.params.id);
  if (db.feedbacks.length === initialLen) {
    return res.status(404).json({ error: 'Feedback record not found' });
  }
  logAudit(db, req.user.id, 'DELETE_FEEDBACK', `Removed feedback ${req.params.id}`);
  writeDB(db);
  res.json({ success: true, message: 'Message deleted successfully by admin' });
});

// ----------------- DAILY 24H MCQ ASSIGNMENTS -----------------
app.get('/api/assignments/today', requireAuth, (req, res) => {
  const db = readDB();
  const targetId = req.user.role === 'student' ? req.user.id : (req.query.studentId || 'ASL-101');
  const student = (db.students || []).find((s) => s.id.toUpperCase() === targetId.toUpperCase());
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const today = getTodayIST();
  const assignment = getDailyAssignmentForStudent(student, today);
  const attempts = (db.assignmentScores || []).filter(
    (a) => a.studentId.toUpperCase() === student.id.toUpperCase() && a.date === today
  );

  // Strip answerIndex for unattempted subjects
  const safeSubjects = assignment.subjects.map((subj) => {
    const existing = attempts.find((a) => a.subject === subj.subject);
    return {
      subject: subj.subject,
      maxMarks: subj.maxMarks,
      submitted: Boolean(existing),
      score: existing ? existing.score : null,
      percentage: existing ? existing.percentage : null,
      questions: subj.questions.map((q) => ({
        id: q.id,
        question: q.question,
        options: q.options,
        ...(existing ? { answerIndex: q.answerIndex } : {})
      }))
    };
  });

  res.json({
    date: today,
    board: assignment.board,
    classNum: assignment.classNum,
    syllabus: assignment.syllabus,
    assignmentStats: student.assignmentStats || { totalScore: 0, totalMax: 0, averagePct: 0, completedCount: 0 },
    subjects: safeSubjects
  });
});

app.post('/api/assignments/submit', requireAuth, (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can submit daily assignments.' });
  }
  const { subject, answers } = req.body;
  if (!subject || !answers || typeof answers !== 'object') {
    return res.status(400).json({ error: 'Subject and answers are required.' });
  }

  const db = readDB();
  const student = (db.students || []).find((s) => s.id.toUpperCase() === req.user.id.toUpperCase());
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const today = getTodayIST();
  const assignment = getDailyAssignmentForStudent(student, today);
  const subjObj = assignment.subjects.find((s) => s.subject === subject);
  if (!subjObj) return res.status(404).json({ error: 'Subject not found in today’s assignment.' });

  let score = 0;
  const correctIndices = {};
  subjObj.questions.forEach((q, idx) => {
    correctIndices[q.id] = q.answerIndex;
    const chosen = answers[q.id] !== undefined ? Number(answers[q.id]) : Number(answers[idx]);
    if (chosen === q.answerIndex) score += 1;
  });

  const maxMarks = subjObj.questions.length; // 15
  const percentage = Number(((score / maxMarks) * 100).toFixed(1));

  db.assignmentScores = db.assignmentScores || [];
  // Replace if already submitted today for same subject
  db.assignmentScores = db.assignmentScores.filter(
    (a) => !(a.studentId.toUpperCase() === student.id.toUpperCase() && a.date === today && a.subject === subject)
  );
  const record = {
    id: `ASGN-${Date.now()}`,
    studentId: student.id,
    studentName: student.name,
    grade: student.grade,
    board: assignment.board,
    date: today,
    subject,
    score,
    maxMarks,
    percentage,
    submittedAt: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short' })
  };
  db.assignmentScores.unshift(record);

  // Recompute cumulative student assignment stats for the circular activity ring
  const allMine = db.assignmentScores.filter((a) => a.studentId.toUpperCase() === student.id.toUpperCase());
  const totalScore = allMine.reduce((sum, a) => sum + a.score, 0);
  const totalMax = allMine.reduce((sum, a) => sum + a.maxMarks, 0);
  student.assignmentStats = {
    totalScore,
    totalMax,
    averagePct: totalMax > 0 ? Number(((totalScore / totalMax) * 100).toFixed(1)) : 0,
    completedCount: allMine.length,
    lastDate: today
  };

  writeDB(db);
  res.json({
    success: true,
    record,
    correctIndices,
    assignmentStats: student.assignmentStats,
    student: sanitizeStudent(student)
  });
});

async function sendPendingAssignmentReminders(db, today, onlyStudentId = null) {
  const allScores = db.assignmentScores || [];
  let remindedCount = 0;
  const targets = (db.students || []).filter((st) =>
    !onlyStudentId || st.id.toUpperCase() === onlyStudentId.toUpperCase()
  );

  for (const st of targets) {
    const asgn = getDailyAssignmentForStudent(st, today);
    const expected = asgn.subjects.length;
    const myToday = allScores.filter(
      (a) => a.studentId.toUpperCase() === st.id.toUpperCase() && a.date === today
    );
    if (myToday.length < expected) {
      remindedCount++;
      await sendPushNotification({
        targetRole: 'student',
        targetUserId: st.id,
        title: `Pending Daily Assignment (${st.name}) 📚`,
        body: `Dear Parent, ${st.name} has completed ${myToday.length}/${expected} subjects today (${asgn.board} Class ${asgn.classNum}). Please ask your child to complete today's 15-mark MCQ assignment before midnight!`,
        url: '/',
        tag: `asgn-remind-${today}-${st.id}`
      });
    }
  }
  return remindedCount;
}

// Auto-check every 30 mins to send daily evening push reminders (6 PM - 9 PM IST) for incomplete assignments
setInterval(async () => {
  try {
    const istHour = Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', hour12: false }));
    if (istHour >= 18 && istHour <= 21) {
      const db = readDB();
      const today = getTodayIST();
      if (db.lastAssignmentReminderDate !== today) {
        const count = await sendPendingAssignmentReminders(db, today);
        db.lastAssignmentReminderDate = today;
        logAudit(db, 'SYSTEM_AUTO', 'DAILY_ASSIGNMENT_REMINDER', `Sent automatic pending assignment reminders for ${count} students (${today})`);
        writeDB(db);
      }
    }
  } catch (err) {
    console.error('Auto assignment reminder error:', err.message);
  }
}, 30 * 60 * 1000);

app.get('/api/admin/assignments', requireAdmin, (req, res) => {
  const db = readDB();
  const today = getTodayIST();
  const allScores = db.assignmentScores || [];

  const studentSummaries = (db.students || []).map((st) => {
    const expected = getDailyAssignmentForStudent(st, today).subjects.length;
    const myToday = allScores.filter((a) => a.studentId.toUpperCase() === st.id.toUpperCase() && a.date === today);
    const myAll = allScores.filter((a) => a.studentId.toUpperCase() === st.id.toUpperCase());
    const todayScore = myToday.reduce((sum, a) => sum + a.score, 0);
    const todayMax = myToday.reduce((sum, a) => sum + a.maxMarks, 0);
    const avgPct = st.assignmentStats?.averagePct ?? (myAll.length > 0 ? Number(((myAll.reduce((s, a) => s + a.score, 0) / myAll.reduce((s, a) => s + a.maxMarks, 0)) * 100).toFixed(1)) : 0);

    return {
      studentId: st.id,
      name: st.name,
      photo: st.photo,
      grade: st.grade,
      board: st.board || 'Matric',
      expectedSubjects: expected,
      todayCompletedSubjects: myToday.length,
      isPendingToday: myToday.length < expected,
      todayScore,
      todayMax,
      overallPct: avgPct,
      totalAttempts: myAll.length,
      todayRecords: myToday
    };
  });

  res.json({
    date: today,
    totalScoresLogged: allScores.length,
    pendingCount: studentSummaries.filter((s) => s.isPendingToday).length,
    studentSummaries,
    recentAttempts: allScores.slice(0, 60)
  });
});

app.post('/api/admin/assignments/remind-pending', requireAdmin, async (req, res) => {
  const db = readDB();
  const today = getTodayIST();
  const targetStudentId = req.body?.studentId || null;
  const remindedCount = await sendPendingAssignmentReminders(db, today, targetStudentId);
  logAudit(
    db,
    req.user.id,
    'REMIND_PENDING_ASSIGNMENTS',
    targetStudentId
      ? `Sent assignment reminder notification to ${targetStudentId}`
      : `Sent assignment reminder notifications to ${remindedCount} pending students`
  );
  writeDB(db);
  res.json({ success: true, remindedCount, date: today });
});

// ----------------- CLOUD BACKUP, RESTORE & ANTI-WIPE AUDIT LOG -----------------
app.get('/api/admin/backup', requireAdmin, (req, res) => {
  const db = readDB();
  const snapshot = {
    exportedAt: new Date().toISOString(),
    exportedBy: req.user.id,
    centerInfo: db.centerInfo || {},
    students: db.students || [],
    announcements: db.announcements || [],
    homeworks: db.homeworks || [],
    feedbacks: db.feedbacks || [],
    auditLog: db.auditLog || []
  };
  logAudit(db, req.user.id, 'EXPORT_BACKUP', `Downloaded full cloud backup (${snapshot.students.length} students)`);
  writeDB(db);
  res.setHeader('Content-Disposition', `attachment; filename="arise-and-shine-backup-${new Date().toISOString().split('T')[0]}.json"`);
  res.json(snapshot);
});

app.post('/api/admin/restore', requireAdmin, (req, res) => {
  const { snapshot } = req.body;
  if (!snapshot || !Array.isArray(snapshot.students)) {
    return res.status(400).json({ error: 'Invalid backup snapshot format. Must contain students array.' });
  }
  const db = readDB();
  db.students = snapshot.students;
  if (Array.isArray(snapshot.announcements)) db.announcements = snapshot.announcements;
  if (Array.isArray(snapshot.homeworks)) db.homeworks = snapshot.homeworks;
  if (Array.isArray(snapshot.feedbacks)) db.feedbacks = snapshot.feedbacks;
  logAudit(db, req.user.id, 'RESTORE_BACKUP', `Restored ${snapshot.students.length} students from cloud backup`);
  writeDB(db);
  res.json({ success: true, restoredStudents: db.students.length });
});

app.get('/api/admin/audit-log', requireAdmin, (req, res) => {
  const db = readDB();
  res.json(db.auditLog || []);
});

// ----------------- APK & ASSETLINKS -----------------
app.get(['/arise-and-shine.apk', '/arise-and-shine-student.apk'], (req, res) => {
  const apkDist = path.join(__dirname, 'dist', 'arise-and-shine.apk');
  const apkPublic = path.join(__dirname, 'public', 'arise-and-shine.apk');
  const targetApk = fs.existsSync(apkDist) ? apkDist : (fs.existsSync(apkPublic) ? apkPublic : null);

  if (targetApk) {
    const stat = fs.statSync(targetApk);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="Arise-and-Shine-Student.apk"');
    res.setHeader('Content-Length', stat.size);
    return fs.createReadStream(targetApk).pipe(res);
  }
  return res.status(404).send('Student APK is currently being packaged. Please try again shortly.');
});

app.get('/arise-and-shine-admin.apk', (req, res) => {
  const apkDist = path.join(__dirname, 'dist', 'arise-and-shine-admin.apk');
  const apkPublic = path.join(__dirname, 'public', 'arise-and-shine-admin.apk');
  const targetApk = fs.existsSync(apkDist) ? apkDist : (fs.existsSync(apkPublic) ? apkPublic : null);

  if (targetApk) {
    const stat = fs.statSync(targetApk);
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="Arise-and-Shine-Admin.apk"');
    res.setHeader('Content-Length', stat.size);
    return fs.createReadStream(targetApk).pipe(res);
  }
  return res.status(404).send('Admin APK is currently being packaged. Please try again shortly.');
});

app.get('/.well-known/assetlinks.json', (req, res) => {
  const assetlinksPath = path.join(__dirname, 'public', '.well-known', 'assetlinks.json');
  if (fs.existsSync(assetlinksPath)) {
    res.setHeader('Content-Type', 'application/json');
    return fs.createReadStream(assetlinksPath).pipe(res);
  }
  return res.status(404).send('Not found');
});

// ----------------- STATIC DIST SERVING -----------------
const distPath = path.join(__dirname, 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath, {
    dotfiles: 'deny',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    }
  }));

  app.use((req, res) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/assets') ||
      req.path.startsWith('/.') ||
      /\.(js|css|png|jpg|jpeg|gif|svg|ico|json|woff2?|ttf|map|apk|aab|zip|env|bak|db|sqlite|sql|pem|key)$/i.test(req.path)
    ) {
      return res.status(404).send('Not found');
    }
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile('index.html', { root: distPath });
  });
}

// Production error handler (never leak stack traces)
app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ error: 'Request could not be processed securely.' });
});

app.listen(PORT, () => {
  console.log(`ARISE AND SHINE LEARNING POINT secure server running on port ${PORT}`);
});
