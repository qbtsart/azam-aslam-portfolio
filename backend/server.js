const cookieParser = require('cookie-parser');
const cors = require('cors');
const dotenv = require('dotenv');
const express = require('express');
const fs = require('fs');
const fsPromises = require('fs/promises');
const nodemailer = require('nodemailer');
const path = require('path');
const crypto = require('crypto');

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.join(__dirname, '../');
const DATA_DIR = path.join(__dirname, 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const SESSION_COOKIE = 'portfolio_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;
const CONTACT_RATE_WINDOW_MS = 1000 * 60 * 10;
const LOGIN_RATE_WINDOW_MS = 1000 * 60 * 15;

const sessions = new Map();

const DEFAULT_PROJECTS = [
  {
    id: 'seed-project-1',
    title: 'E-Commerce Platform',
    category: 'Full Stack',
    description: 'A modern e-commerce website with React, Node.js, and payment integration.',
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=500',
    link: 'https://example.com/ecommerce-platform',
    timeline: '6 weeks',
    tools: ['React', 'Node.js', 'Stripe', 'MongoDB'],
    highlights: [
      'Custom storefront and secure checkout flow built for high-conversion browsing.',
      'Admin dashboard for orders, products, offers, and reporting.',
      'Mobile-first interface with analytics hooks for campaign tracking.'
    ],
    outcome: 'Delivered a polished commerce experience that reduced manual order handling and created a stronger launch-ready sales flow.',
    createdAt: '2026-04-01T12:00:00.000Z',
    updatedAt: '2026-04-01T12:00:00.000Z'
  },
  {
    id: 'seed-project-2',
    title: 'Brand Documentary',
    category: 'Video Editing',
    description: 'Cinematic brand video with color grading and motion graphics.',
    image: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=500',
    link: 'https://example.com/brand-documentary',
    timeline: '3 weeks',
    tools: ['Premiere Pro', 'After Effects', 'DaVinci Resolve'],
    highlights: [
      'Narrative-led edit designed around audience retention and brand emotion.',
      'Color grading, sound polish, and motion graphics package for launch week.',
      'Multiple cutdowns prepared for ads, reels, and social distribution.'
    ],
    outcome: 'Created a cinematic launch asset that gave the brand one hero story plus reusable short-form content for marketing.',
    createdAt: '2026-04-01T12:10:00.000Z',
    updatedAt: '2026-04-01T12:10:00.000Z'
  },
  {
    id: 'seed-project-3',
    title: 'Customer Support Bot',
    category: 'AI Bot',
    description: 'AI-powered chatbot for 24/7 customer support automation.',
    image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=500',
    link: 'https://example.com/customer-support-bot',
    timeline: '4 weeks',
    tools: ['OpenAI', 'Node.js', 'Automation', 'Webhook Integrations'],
    highlights: [
      'Intent-based replies for common support and lead-qualification flows.',
      'Escalation path to human support with structured context handoff.',
      'CRM-ready integrations for capturing enquiries and follow-up actions.'
    ],
    outcome: 'Automated repetitive support questions, improved first-response speed, and created a cleaner handoff path for sales enquiries.',
    createdAt: '2026-04-01T12:20:00.000Z',
    updatedAt: '2026-04-01T12:20:00.000Z'
  }
];

let storeWriteQueue = Promise.resolve();
const rateLimitStores = {
  contact: new Map(),
  login: new Map()
};

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
      "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com data:",
      "img-src 'self' data: https:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'none'"
    ].join('; ')
  );
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  next();
});
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(express.static(ROOT_DIR));

const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

const normalizeSingleLineText = (value, maxLength) => {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

const normalizeMultilineText = (value, maxLength) => {
  return String(value ?? '')
    .replace(/\r/g, '')
    .trim()
    .slice(0, maxLength);
};

const normalizeEmail = (value) => {
  const email = normalizeSingleLineText(value, 320).toLowerCase();
  if (!email) {
    return '';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(email) ? email : '';
};

const normalizeCategory = (value) => {
  const category = normalizeSingleLineText(value, 60);
  const aliases = {
    'Full Stack Development': 'Full Stack',
    'AI Bot Development': 'AI Bot'
  };

  return aliases[category] || category || 'Other';
};

const normalizeUrl = (value) => {
  const candidate = String(value ?? '').trim();
  if (!candidate) {
    return '';
  }

  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : '';
  } catch (error) {
    return '';
  }
};

const normalizeTextList = (value, maxItems, maxLength) => {
  const sourceItems = Array.isArray(value)
    ? value
    : String(value ?? '').split(/\r?\n|,/);

  return sourceItems
    .map((item) => normalizeSingleLineText(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
};

const escapeHtml = (value) => {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const createDefaultStore = () => ({
  projects: DEFAULT_PROJECTS,
  messages: []
});

const sortNewestFirst = (items) => {
  return [...items].sort((left, right) => {
    return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
  });
};

const ensureStoreExists = async () => {
  await fsPromises.mkdir(DATA_DIR, { recursive: true });

  if (!fs.existsSync(STORE_FILE)) {
    await fsPromises.writeFile(
      STORE_FILE,
      JSON.stringify(createDefaultStore(), null, 2),
      'utf8'
    );
  }
};

const readStore = async () => {
  await ensureStoreExists();

  try {
    const raw = await fsPromises.readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);

    return {
      projects: Array.isArray(parsed.projects) ? sortNewestFirst(parsed.projects) : [...DEFAULT_PROJECTS],
      messages: Array.isArray(parsed.messages) ? sortNewestFirst(parsed.messages) : []
    };
  } catch (error) {
    const fallback = createDefaultStore();
    await fsPromises.writeFile(STORE_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
};

const writeStore = async (nextStore) => {
  const normalizedStore = {
    projects: sortNewestFirst(Array.isArray(nextStore.projects) ? nextStore.projects : []),
    messages: sortNewestFirst(Array.isArray(nextStore.messages) ? nextStore.messages : [])
  };

  storeWriteQueue = storeWriteQueue.then(() => {
    return fsPromises.writeFile(STORE_FILE, JSON.stringify(normalizedStore, null, 2), 'utf8');
  });

  await storeWriteQueue;
  return normalizedStore;
};

const createId = (prefix) => {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
};

const getRequestKey = (req) => {
  const forwardedFor = req.headers['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    return forwardedFor.split(',')[0].trim();
  }

  return req.ip || 'local';
};

const createRateLimiter = ({ store, windowMs, maxRequests, message }) => {
  return (req, res, next) => {
    const key = getRequestKey(req);
    const now = Date.now();
    const currentEntry = store.get(key);

    if (!currentEntry || currentEntry.resetAt <= now) {
      store.set(key, {
        count: 1,
        resetAt: now + windowMs
      });
      return next();
    }

    if (currentEntry.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((currentEntry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({ error: message });
    }

    currentEntry.count += 1;
    store.set(key, currentEntry);
    return next();
  };
};

const getConfiguredAdminEmail = () => normalizeEmail(process.env.ADMIN_EMAIL);
const getConfiguredAdminPassword = () => String(process.env.ADMIN_PASSWORD ?? '');

const safeCompare = (left, right) => {
  const leftBuffer = Buffer.from(String(left ?? ''));
  const rightBuffer = Buffer.from(String(right ?? ''));

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
};

const buildCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: SESSION_TTL_MS
});

const cleanupExpiredSessions = () => {
  const now = Date.now();

  for (const [token, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(token);
    }
  }
};

const getSession = (req) => {
  cleanupExpiredSessions();
  const token = req.cookies?.[SESSION_COOKIE];

  if (!token) {
    return null;
  }

  const session = sessions.get(token);
  if (!session) {
    return null;
  }

  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }

  return { token, ...session };
};

const requireAdmin = (req, res, next) => {
  const session = getSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  req.adminSession = session;
  return next();
};

const isEmailConfigured = () => {
  const user = normalizeSingleLineText(process.env.EMAIL_USER, 320);
  const pass = String(process.env.EMAIL_PASS ?? '').trim();

  return Boolean(
    user &&
    pass &&
    user !== 'your-email@gmail.com' &&
    pass !== 'your-app-password'
  );
};

let transporter = null;

const getTransporter = () => {
  if (!isEmailConfigured()) {
    return null;
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  }

  return transporter;
};

const validateProjectPayload = (payload) => {
  const title = normalizeSingleLineText(payload?.title, 120);
  const category = normalizeCategory(payload?.category);
  const description = normalizeMultilineText(payload?.description, 600);
  const image = normalizeUrl(payload?.image);
  const link = normalizeUrl(payload?.link);
  const timeline = normalizeSingleLineText(payload?.timeline, 80);
  const tools = normalizeTextList(payload?.tools, 12, 40);
  const highlights = normalizeTextList(payload?.highlights, 8, 180);
  const outcome = normalizeMultilineText(payload?.outcome, 500);

  if (!title) {
    return { error: 'Project title is required' };
  }

  if (!description) {
    return { error: 'Project description is required' };
  }

  return {
    value: {
      title,
      category,
      description,
      image,
      link,
      timeline,
      tools,
      highlights,
      outcome
    }
  };
};

const contactRateLimiter = createRateLimiter({
  store: rateLimitStores.contact,
  windowMs: CONTACT_RATE_WINDOW_MS,
  maxRequests: 6,
  message: 'Too many messages were sent from this connection. Please try again in a few minutes.'
});

const loginRateLimiter = createRateLimiter({
  store: rateLimitStores.login,
  windowMs: LOGIN_RATE_WINDOW_MS,
  maxRequests: 8,
  message: 'Too many login attempts. Please wait a bit before trying again.'
});

const validateMessagePayload = (payload) => {
  const name = normalizeSingleLineText(payload?.name, 120);
  const email = normalizeEmail(payload?.email);
  const service = normalizeSingleLineText(payload?.service, 120) || 'General';
  const message = normalizeMultilineText(payload?.message, 2000);

  if (!name) {
    return { error: 'Name is required' };
  }

  if (!email) {
    return { error: 'A valid email is required' };
  }

  if (!message) {
    return { error: 'Message is required' };
  }

  return {
    value: {
      name,
      email,
      service,
      message
    }
  };
};

const buildStats = (store) => {
  const isVideoEditing = (project) => project.category === 'Video Editing';
  const isFullStack = (project) => project.category === 'Full Stack';
  const isAiBot = (project) => project.category === 'AI Bot';

  return {
    totalProjects: store.projects.length,
    totalMessages: store.messages.length,
    videoCount: store.projects.filter(isVideoEditing).length,
    fullstackCount: store.projects.filter(isFullStack).length,
    aiBotCount: store.projects.filter(isAiBot).length,
    videosEdited: '150+',
    websitesBuilt: '80+',
    aiBotsCreated: '50+',
    yearsExperience: '5+'
  };
};

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Backend is running',
    storage: 'file',
    emailConfigured: isEmailConfigured()
  });
});

app.get('/api/projects', asyncHandler(async (req, res) => {
  const store = await readStore();
  res.json(store.projects);
}));

app.get('/api/projects/:id', asyncHandler(async (req, res) => {
  const store = await readStore();
  const project = store.projects.find((item) => item.id === req.params.id);

  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  return res.json(project);
}));

app.post('/api/projects', requireAdmin, asyncHandler(async (req, res) => {
  const validation = validateProjectPayload(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const store = await readStore();
  const timestamp = new Date().toISOString();
  const project = {
    id: createId('project'),
    ...validation.value,
    createdAt: timestamp,
    updatedAt: timestamp
  };

  store.projects.unshift(project);
  await writeStore(store);

  return res.status(201).json({
    success: true,
    message: 'Project created successfully',
    project
  });
}));

app.put('/api/projects/:id', requireAdmin, asyncHandler(async (req, res) => {
  const validation = validateProjectPayload(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const store = await readStore();
  const projectIndex = store.projects.findIndex((item) => item.id === req.params.id);

  if (projectIndex === -1) {
    return res.status(404).json({ error: 'Project not found' });
  }

  store.projects[projectIndex] = {
    ...store.projects[projectIndex],
    ...validation.value,
    updatedAt: new Date().toISOString()
  };

  await writeStore(store);

  return res.json({
    success: true,
    message: 'Project updated successfully',
    project: store.projects[projectIndex]
  });
}));

app.delete('/api/projects/:id', requireAdmin, asyncHandler(async (req, res) => {
  const store = await readStore();
  const nextProjects = store.projects.filter((item) => item.id !== req.params.id);

  if (nextProjects.length === store.projects.length) {
    return res.status(404).json({ error: 'Project not found' });
  }

  store.projects = nextProjects;
  await writeStore(store);

  return res.json({
    success: true,
    message: 'Project deleted successfully'
  });
}));

app.post('/api/contact', contactRateLimiter, asyncHandler(async (req, res) => {
  const validation = validateMessagePayload(req.body);
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const store = await readStore();
  const contactData = {
    id: createId('message'),
    ...validation.value,
    createdAt: new Date().toISOString()
  };

  store.messages.unshift(contactData);
  await writeStore(store);

  let emailDelivered = false;
  const mailer = getTransporter();

  if (mailer) {
    try {
      await mailer.sendMail({
        from: process.env.EMAIL_USER,
        to: getConfiguredAdminEmail(),
        subject: `New Portfolio Contact from ${contactData.name}`,
        html: `
          <h2>New Contact Form Submission</h2>
          <p><strong>Name:</strong> ${escapeHtml(contactData.name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(contactData.email)}</p>
          <p><strong>Service:</strong> ${escapeHtml(contactData.service)}</p>
          <p><strong>Message:</strong></p>
          <p>${escapeHtml(contactData.message).replace(/\n/g, '<br>')}</p>
        `
      });
      emailDelivered = true;
    } catch (error) {
      console.log('Email delivery failed:', error.message);
    }
  }

  return res.status(201).json({
    success: true,
    message: 'Message received successfully!',
    emailDelivered
  });
}));

app.get('/api/messages', requireAdmin, asyncHandler(async (req, res) => {
  const store = await readStore();
  res.json(store.messages);
}));

app.post('/api/admin/login', loginRateLimiter, (req, res) => {
  const configuredEmail = getConfiguredAdminEmail();
  const configuredPassword = getConfiguredAdminPassword();
  const email = normalizeEmail(req.body?.email);
  const password = String(req.body?.password ?? '');

  if (!configuredEmail || !configuredPassword) {
    return res.status(503).json({ error: 'Admin credentials are not configured yet' });
  }

  if (email !== configuredEmail || !safeCompare(password, configuredPassword)) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    email: configuredEmail,
    expiresAt: Date.now() + SESSION_TTL_MS
  });

  res.cookie(SESSION_COOKIE, token, buildCookieOptions());
  return res.json({
    success: true,
    email: configuredEmail,
    message: 'Login successful'
  });
});

app.post('/api/admin/logout', (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) {
    sessions.delete(token);
  }

  res.clearCookie(SESSION_COOKIE, buildCookieOptions());
  return res.json({ success: true, message: 'Logout successful' });
});

app.get('/api/admin/verify', requireAdmin, (req, res) => {
  res.json({
    valid: true,
    email: req.adminSession.email
  });
});

app.get('/api/stats', asyncHandler(async (req, res) => {
  const store = await readStore();
  res.json(buildStats(store));
}));

app.get('/', (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'admin.html'));
});

app.use((error, req, res, next) => {
  console.error(error);

  if (req.path.startsWith('/api/')) {
    return res.status(500).json({ error: 'Internal server error' });
  }

  return res.status(500).send('Internal server error');
});

ensureStoreExists()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(`Contact API: http://localhost:${PORT}/api/contact`);
      console.log(`Projects API: http://localhost:${PORT}/api/projects`);
    });
  })
  .catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
