// Comptes TECHBOUTIQUE natifs (étape 1 de la phase serveur).
//
// Identifiant : e-mail + mot de passe. Le téléphone est un champ de profil
// optionnel ; la connexion par SMS viendra plus tard (coût d'envoi).
// Rôles plateforme : "client" (inscription publique) et "superadmin"
// (amorçage sécurisé uniquement, jamais par inscription publique).
// Les rôles boutique (Admin boutique, employés) vivent dans
// shop_memberships, une ligne par boutique : l'isolation entre boutiques
// est vérifiée côté serveur à chaque action.
//
// Sécurité :
// - mots de passe PBKDF2-SHA256 (WebCrypto, adapté à Workers), sel unique
//   de 16 octets, 210 000 itérations par défaut (compromis CPU Workers /
//   robustesse, à relever quand le plan le permet), comparaison à temps
//   constant ;
// - sessions opaques aléatoires (32 octets), seul leur SHA-256 est stocké,
//   cookie __Host- HttpOnly Secure SameSite=Lax, expiration 14 jours,
//   révocation par session ou pour tous les appareils, rotation à la
//   connexion et au changement de mot de passe ;
// - CSRF : double envoi (cookie tb-csrf + en-tête x-csrf-token) et contrôle
//   d'origine sur les actions authentifiées ;
// - limitation des tentatives : blocage progressif par compte et par IP ;
// - messages de connexion génériques (ne révèlent pas si l'e-mail existe) ;
// - jetons de réinitialisation/invitation à usage unique, expirants,
//   stockés hachés. L'envoi d'e-mail est une étape ultérieure : aucun envoi
//   réel n'est simulé ici (voir docs/comptes-techboutique.md).
//
// Le TOTP existant (second.js, appareils de gestion) reste branché sur
// /api/store ; son raccord aux sessions natives est documenté comme étape
// suivante, il n'est pas contourné ici.

export const EMPLOYEE_ROLES = [
  'Revendeur',
  'Stagiaire',
  'Vendeuse',
  'Caissier',
  'Responsable de vente',
  'Responsable boutique',
  'Comptable',
];
export const SHOP_ADMIN_ROLE = 'Admin boutique';

const SESSION_COOKIE = '__Host-tb-session';
const CSRF_COOKIE = 'tb-csrf';
const SESSION_DAYS = 14;
const RESET_HOURS = 2;
const INVITE_DAYS = 7;
const MAX_FAILS = 5;

const enc = new TextEncoder();
const b64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(pad + '='.repeat((4 - (pad.length % 4)) % 4)), (c) => c.charCodeAt(0));
};
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export function timingSafeEqual(a, b) {
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function sha256Hex(text) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))));
}

export async function hashPassword(password, iterations = 210000) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256,
  );
  return `pbkdf2-sha256$${iterations}$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || typeof stored !== 'string') {
    // Hachage factice pour ne pas révéler l'absence de compte par le temps.
    await hashPassword(password || 'x', 1000);
    return false;
  }
  const [scheme, iter, salt, expected] = stored.split('$');
  if (scheme !== 'pbkdf2-sha256' || !iter || !salt || !expected) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: unb64url(salt), iterations: Number(iter) },
    key,
    256,
  );
  return timingSafeEqual(b64url(new Uint8Array(bits)), expected);
}

export function passwordProblem(password, email = '') {
  const p = String(password || '');
  if (p.length < 10) return 'Le mot de passe doit contenir au moins 10 caractères.';
  if (!/[A-Za-zÀ-ÿ]/.test(p) || !/[0-9]/.test(p))
    return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  const local = String(email).split('@')[0].toLowerCase();
  if (local && p.toLowerCase().includes(local))
    return 'Le mot de passe ne doit pas contenir votre adresse e-mail.';
  return null;
}

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
export const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(email));

const randomToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
const nowIso = (now) => new Date(now).toISOString();

// ---------------------------------------------------------------------------
// Magasin en mémoire (tests, aucun réseau). Même interface que l'adaptateur D1.
// ---------------------------------------------------------------------------
export function createMemoryAuthStore() {
  const users = new Map();
  const sessions = new Map();
  const memberships = [];
  const resets = new Map();
  const attempts = new Map();
  return {
    users, sessions, memberships, resets, attempts,
    async getUserByEmail(email) { return [...users.values()].find((u) => u.email === email) || null; },
    async getUserById(id) { return users.get(id) || null; },
    async createUser(user) { users.set(user.id, user); return user; },
    async updateUser(id, patch) { Object.assign(users.get(id), patch); },
    async countSuperadmins() { return [...users.values()].filter((u) => u.platformRole === 'superadmin').length; },
    async createSession(s) { sessions.set(s.tokenHash, s); },
    async getSession(tokenHash) { return sessions.get(tokenHash) || null; },
    async revokeSession(tokenHash) { sessions.delete(tokenHash); },
    async revokeUserSessions(userId, exceptHash = null) {
      for (const [h, s] of sessions) if (s.userId === userId && h !== exceptHash) sessions.delete(h);
    },
    async listMemberships(userId) { return memberships.filter((m) => m.userId === userId); },
    async listShopMemberships(shopId) { return memberships.filter((m) => m.shopId === shopId); },
    async getMembership(userId, shopId) {
      return memberships.find((m) => m.userId === userId && m.shopId === shopId) || null;
    },
    async addMembership(m) {
      const existing = memberships.find((x) => x.userId === m.userId && x.shopId === m.shopId);
      if (existing) Object.assign(existing, m);
      else memberships.push(m);
      return m;
    },
    async removeMembership(userId, shopId) {
      const i = memberships.findIndex((x) => x.userId === userId && x.shopId === shopId);
      if (i >= 0) memberships.splice(i, 1);
    },
    async createReset(r) { resets.set(r.tokenHash, r); },
    async getReset(tokenHash) { return resets.get(tokenHash) || null; },
    async consumeReset(tokenHash) { resets.delete(tokenHash); },
    async getAttempts(key) { return attempts.get(key) || null; },
    async saveAttempts(key, value) { attempts.set(key, value); },
    async clearAttempts(key) { attempts.delete(key); },
  };
}

// ---------------------------------------------------------------------------
// Adaptateur D1 (schéma : drizzle/0001_comptes_techboutique.sql).
// ---------------------------------------------------------------------------
const userFromRow = (r) => r && ({
  id: r.id, email: r.email, name: r.name, phone: r.phone,
  passwordHash: r.password_hash, platformRole: r.platform_role,
  status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
});
const membershipFromRow = (r) => r && ({
  id: r.id, userId: r.user_id, shopId: r.shop_id, shopName: r.shop_name,
  role: r.role, status: r.status, createdAt: r.created_at,
});

export function createD1AuthStore(db) {
  const one = async (sql, ...params) => db.prepare(sql).bind(...params).first();
  const all = async (sql, ...params) => (await db.prepare(sql).bind(...params).all()).results || [];
  const run = async (sql, ...params) => db.prepare(sql).bind(...params).run();
  return {
    async getUserByEmail(email) { return userFromRow(await one('SELECT * FROM users WHERE email=?', email)); },
    async getUserById(id) { return userFromRow(await one('SELECT * FROM users WHERE id=?', id)); },
    async createUser(u) {
      await run(
        'INSERT INTO users (id,email,name,phone,password_hash,platform_role,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
        u.id, u.email, u.name, u.phone || null, u.passwordHash || null,
        u.platformRole, u.status, u.createdAt, u.updatedAt,
      );
      return u;
    },
    async updateUser(id, patch) {
      const cols = { passwordHash: 'password_hash', status: 'status', name: 'name', phone: 'phone', platformRole: 'platform_role' };
      const sets = [];
      const params = [];
      for (const [k, col] of Object.entries(cols)) {
        if (k in patch) { sets.push(`${col}=?`); params.push(patch[k]); }
      }
      sets.push('updated_at=?');
      params.push(new Date().toISOString(), id);
      await run(`UPDATE users SET ${sets.join(',')} WHERE id=?`, ...params);
    },
    async countSuperadmins() {
      const r = await one("SELECT COUNT(*) AS n FROM users WHERE platform_role='superadmin'");
      return r?.n || 0;
    },
    async createSession(s) {
      await run(
        'INSERT INTO sessions (token_hash,user_id,created_at,expires_at,ip,user_agent) VALUES (?,?,?,?,?,?)',
        s.tokenHash, s.userId, s.createdAt, s.expiresAt, s.ip || null, s.userAgent || null,
      );
    },
    async getSession(tokenHash) {
      const r = await one('SELECT * FROM sessions WHERE token_hash=?', tokenHash);
      return r && { tokenHash: r.token_hash, userId: r.user_id, createdAt: r.created_at, expiresAt: r.expires_at };
    },
    async revokeSession(tokenHash) { await run('DELETE FROM sessions WHERE token_hash=?', tokenHash); },
    async revokeUserSessions(userId, exceptHash = null) {
      if (exceptHash) await run('DELETE FROM sessions WHERE user_id=? AND token_hash<>?', userId, exceptHash);
      else await run('DELETE FROM sessions WHERE user_id=?', userId);
    },
    async listMemberships(userId) {
      return (await all('SELECT * FROM shop_memberships WHERE user_id=?', userId)).map(membershipFromRow);
    },
    async listShopMemberships(shopId) {
      return (await all('SELECT * FROM shop_memberships WHERE shop_id=?', shopId)).map(membershipFromRow);
    },
    async getMembership(userId, shopId) {
      return membershipFromRow(await one('SELECT * FROM shop_memberships WHERE user_id=? AND shop_id=?', userId, shopId));
    },
    async addMembership(m) {
      await run(
        `INSERT INTO shop_memberships (id,user_id,shop_id,shop_name,role,status,created_at) VALUES (?,?,?,?,?,?,?)
         ON CONFLICT(user_id,shop_id) DO UPDATE SET role=excluded.role, shop_name=excluded.shop_name, status=excluded.status`,
        m.id, m.userId, m.shopId, m.shopName || null, m.role, m.status, m.createdAt,
      );
      return m;
    },
    async removeMembership(userId, shopId) {
      await run('DELETE FROM shop_memberships WHERE user_id=? AND shop_id=?', userId, shopId);
    },
    async createReset(r) {
      await run(
        'INSERT INTO password_resets (token_hash,user_id,purpose,created_at,expires_at) VALUES (?,?,?,?,?)',
        r.tokenHash, r.userId, r.purpose, r.createdAt, r.expiresAt,
      );
    },
    async getReset(tokenHash) {
      const r = await one('SELECT * FROM password_resets WHERE token_hash=?', tokenHash);
      return r && { tokenHash: r.token_hash, userId: r.user_id, purpose: r.purpose, expiresAt: r.expires_at };
    },
    async consumeReset(tokenHash) { await run('DELETE FROM password_resets WHERE token_hash=?', tokenHash); },
    async getAttempts(key) {
      const r = await one('SELECT * FROM login_attempts WHERE key=?', key);
      return r && { fails: r.fails, locks: r.locks, lockedUntil: r.locked_until };
    },
    async saveAttempts(key, v) {
      await run(
        `INSERT INTO login_attempts (key,fails,locks,locked_until,updated_at) VALUES (?,?,?,?,?)
         ON CONFLICT(key) DO UPDATE SET fails=excluded.fails, locks=excluded.locks, locked_until=excluded.locked_until, updated_at=excluded.updated_at`,
        key, v.fails, v.locks, v.lockedUntil || null, new Date().toISOString(),
      );
    },
    async clearAttempts(key) { await run('DELETE FROM login_attempts WHERE key=?', key); },
  };
}

// ---------------------------------------------------------------------------
// Service d'authentification.
// ---------------------------------------------------------------------------
function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

const sessionCookie = (token) =>
  `${SESSION_COOKIE}=${token}; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}`;
const csrfCookie = (token) =>
  `${CSRF_COOKIE}=${token}; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}`;
const clearCookies = () => [
  `${SESSION_COOKIE}=; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  `${CSRF_COOKIE}=; Secure; SameSite=Lax; Path=/; Max-Age=0`,
];

function respond(status, body, cookies = []) {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const c of cookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers });
}
const fail = (status, error) => respond(status, { error });

export function publicUser(user, memberships = []) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    phone: user.phone || null,
    platformRole: user.platformRole,
    status: user.status,
    shops: memberships
      .filter((m) => m.status === 'actif')
      .map((m) => ({ shopId: m.shopId, shopName: m.shopName || null, role: m.role })),
  };
}

// Identité native d'une requête (pour le raccord /api/market et, à l'étape
// suivante, /api/store). Retourne null sans session valide.
export async function nativeIdentity(req, env, store) {
  try {
    const authStore = store || (env?.DB ? createD1AuthStore(env.DB) : null);
    if (!authStore) return null;
    const token = parseCookies(req)[SESSION_COOKIE];
    if (!token) return null;
    const session = await authStore.getSession(await sha256Hex(token));
    if (!session || Date.parse(session.expiresAt) <= Date.now()) return null;
    const user = await authStore.getUserById(session.userId);
    if (!user || user.status !== 'actif') return null;
    const memberships = await authStore.listMemberships(user.id);
    return {
      ...publicUser(user, memberships), userId: user.id,
      sessionTokenHash: session.tokenHash, memberships,
    };
  } catch {
    return null; // tables absentes (avant migration D1) : pas d'identité native
  }
}

// Les en-têtes oai-* de l'ancien hébergement ne sont honorés que si la
// variable serveur dédiée est explicitement activée (désactivée par défaut).
export function trustLegacyHeaders(env) {
  return env?.TECHBOUTIQUE_TRUST_LEGACY_HEADERS === '1';
}

// CSRF double envoi + origine, réutilisé par /api/store pour les sessions
// natives (les écritures de gestion exigent le même jeton que /api/auth).
export function verifyCsrf(req) {
  const url = new URL(req.url);
  const origin = req.headers.get('origin');
  if (origin) {
    try { if (new URL(origin).host !== url.host) return false; } catch { return false; }
  }
  const cookies = parseCookies(req);
  const cookieToken = cookies[CSRF_COOKIE];
  const headerToken = req.headers.get('x-csrf-token');
  return !!cookieToken && !!headerToken && timingSafeEqual(cookieToken, headerToken);
}

// Invitation d'un compte natif : créé sans mot de passe utilisable, jeton
// à usage unique (7 jours) remis une seule fois au créateur. Réutilisé par
// /api/auth (Admin/employé) et par la synchronisation gestion
// (création de boutique, « Devenir boutique » validé, personnel).
export async function inviteNativeUser(store, { email, name, platformRole = 'client', now = Date.now() }) {
  const normalized = normalizeEmail(email);
  let target = await store.getUserByEmail(normalized);
  let inviteToken = null;
  if (!target) {
    target = {
      id: crypto.randomUUID(), email: normalized,
      name: String(name || '').trim().slice(0, 80) || normalized.split('@')[0],
      phone: null, passwordHash: null, platformRole, status: 'invité',
      createdAt: nowIso(now), updatedAt: nowIso(now),
    };
    await store.createUser(target);
    inviteToken = randomToken();
    await store.createReset({
      tokenHash: await sha256Hex(inviteToken),
      userId: target.id, purpose: 'invite',
      createdAt: nowIso(now), expiresAt: nowIso(now + INVITE_DAYS * 86400000),
    });
  }
  return { target, inviteToken };
}

export async function handleAuthRequest(req, env = {}, options = {}) {
  const store = options.store || (env.DB ? createD1AuthStore(env.DB) : null);
  if (!store) return fail(503, 'Comptes TECHBOUTIQUE en préparation : base de données non branchée.');
  const iterations = options.iterations || 210000;
  const now = options.now ? options.now() : Date.now();
  const url = new URL(req.url);
  const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'inconnue';
  const cookies = parseCookies(req);

  async function currentUser() {
    const token = cookies[SESSION_COOKIE];
    if (!token) return null;
    const session = await store.getSession(await sha256Hex(token));
    if (!session) return null;
    if (Date.parse(session.expiresAt) <= now) {
      await store.revokeSession(session.tokenHash);
      return null;
    }
    const user = await store.getUserById(session.userId);
    if (!user || user.status !== 'actif') return null;
    return { user, session };
  }

  function csrfOk() {
    const origin = req.headers.get('origin');
    if (origin) {
      try { if (new URL(origin).host !== url.host) return false; } catch { return false; }
    }
    const cookieToken = cookies[CSRF_COOKIE];
    const headerToken = req.headers.get('x-csrf-token');
    return !!cookieToken && !!headerToken && timingSafeEqual(cookieToken, headerToken);
  }

  async function startSession(user) {
    // Rotation : toute session présentée à la connexion est révoquée.
    const presented = cookies[SESSION_COOKIE];
    if (presented) await store.revokeSession(await sha256Hex(presented));
    const token = randomToken();
    const csrf = randomToken();
    await store.createSession({
      tokenHash: await sha256Hex(token),
      userId: user.id,
      createdAt: nowIso(now),
      expiresAt: nowIso(now + SESSION_DAYS * 86400000),
      ip,
      userAgent: req.headers.get('user-agent')?.slice(0, 150) || null,
    });
    return [sessionCookie(token), csrfCookie(csrf)];
  }

  async function makeReset(user, purpose, hours) {
    const token = randomToken();
    await store.createReset({
      tokenHash: await sha256Hex(token),
      userId: user.id,
      purpose,
      createdAt: nowIso(now),
      expiresAt: nowIso(now + hours * 3600000),
    });
    return token;
  }

  if (req.method === 'GET') {
    const auth = await currentUser();
    if (!auth) return respond(200, { user: null });
    const memberships = await store.listMemberships(auth.user.id);
    return respond(200, { user: publicUser(auth.user, memberships) });
  }
  if (req.method !== 'POST') return fail(405, 'Méthode non autorisée.');

  let body;
  try { body = await req.json(); } catch { return fail(400, 'Demande incorrecte.'); }
  const action = body?.action;

  // --- Inscription publique : compte client uniquement, jamais un rôle. ---
  if (action === 'register') {
    const email = normalizeEmail(body.email);
    const name = String(body.name || '').trim().slice(0, 80);
    if (!validEmail(email)) return fail(400, 'Adresse e-mail incorrecte.');
    if (!name) return fail(400, 'Indiquez votre nom.');
    const problem = passwordProblem(body.password, email);
    if (problem) return fail(400, problem);
    if (await store.getUserByEmail(email))
      return fail(409, 'Impossible de créer ce compte. Essayez de vous connecter ou de réinitialiser le mot de passe.');
    const user = {
      id: crypto.randomUUID(), email, name,
      phone: String(body.phone || '').trim().slice(0, 30) || null,
      passwordHash: await hashPassword(String(body.password), iterations),
      platformRole: 'client', status: 'actif',
      createdAt: nowIso(now), updatedAt: nowIso(now),
    };
    await store.createUser(user);
    return respond(201, { user: publicUser(user) }, await startSession(user));
  }

  // --- Amorçage du premier Superadmin (jeton serveur, une seule fois). ---
  if (action === 'bootstrapSuperadmin') {
    const expected = env.TECHBOUTIQUE_BOOTSTRAP_TOKEN;
    const given = req.headers.get('x-bootstrap-token') || '';
    if (!expected || !timingSafeEqual(given, expected))
      return fail(403, 'Amorçage non autorisé.');
    if ((await store.countSuperadmins()) > 0)
      return fail(409, 'Un Superadmin existe déjà : amorçage fermé.');
    const email = normalizeEmail(body.email);
    const name = String(body.name || '').trim().slice(0, 80);
    if (!validEmail(email) || !name) return fail(400, 'Nom et e-mail requis.');
    const problem = passwordProblem(body.password, email);
    if (problem) return fail(400, problem);
    if (await store.getUserByEmail(email)) return fail(409, 'Ce compte existe déjà.');
    const user = {
      id: crypto.randomUUID(), email, name, phone: null,
      passwordHash: await hashPassword(String(body.password), iterations),
      platformRole: 'superadmin', status: 'actif',
      createdAt: nowIso(now), updatedAt: nowIso(now),
    };
    await store.createUser(user);
    return respond(201, {
      user: publicUser(user),
      message: 'Superadmin créé. Retirez maintenant la variable TECHBOUTIQUE_BOOTSTRAP_TOKEN du serveur.',
    }, await startSession(user));
  }

  // --- Connexion, avec blocage progressif par compte et par IP. ---
  if (action === 'login') {
    const email = normalizeEmail(body.email);
    const keys = [`compte:${email}`, `ip:${ip}`];
    for (const key of keys) {
      const a = await store.getAttempts(key);
      if (a?.lockedUntil && a.lockedUntil > now)
        return fail(429, 'Trop de tentatives. Réessayez dans quelques minutes.');
    }
    const user = validEmail(email) ? await store.getUserByEmail(email) : null;
    const ok = !!user && user.status === 'actif' &&
      (await verifyPassword(String(body.password || ''), user.passwordHash));
    if (!ok) {
      for (const key of keys) {
        const a = (await store.getAttempts(key)) || { fails: 0, locks: 0, lockedUntil: null };
        a.fails += 1;
        if (a.fails >= MAX_FAILS) {
          a.locks += 1;
          a.lockedUntil = now + Math.min(15 * 2 ** (a.locks - 1), 240) * 60000;
          a.fails = 0;
        }
        await store.saveAttempts(key, a);
      }
      return fail(401, 'E-mail ou mot de passe incorrect.');
    }
    for (const key of keys) await store.clearAttempts(key);
    const memberships = await store.listMemberships(user.id);
    return respond(200, { user: publicUser(user, memberships) }, await startSession(user));
  }

  // --- Réinitialisation : réponse toujours générique, aucun envoi simulé. ---
  if (action === 'resetRequest') {
    const email = normalizeEmail(body.email);
    const user = validEmail(email) ? await store.getUserByEmail(email) : null;
    let devToken = null;
    if (user && user.status === 'actif') {
      const token = await makeReset(user, 'reset', RESET_HOURS);
      // Point d'accroche e-mail (étape ultérieure) : brancher ici l'envoi du
      // lien contenant le jeton. Aucun envoi réel pour l'instant.
      if (typeof options.sendResetEmail === 'function') {
        await options.sendResetEmail({ email: user.email, name: user.name, token });
      }
      if (env.TECHBOUTIQUE_AUTH_DEV_RETURN_RESET === '1') devToken = token;
    }
    return respond(200, {
      message: 'Si un compte existe avec cet e-mail, un lien de réinitialisation sera envoyé.',
      ...(devToken ? { devToken } : {}),
    });
  }

  if (action === 'resetConfirm') {
    const tokenHash = await sha256Hex(String(body.token || ''));
    const reset = await store.getReset(tokenHash);
    if (!reset || Date.parse(reset.expiresAt) <= now)
      return fail(400, 'Lien invalide ou expiré. Demandez un nouveau lien.');
    const user = await store.getUserById(reset.userId);
    if (!user) return fail(400, 'Lien invalide ou expiré. Demandez un nouveau lien.');
    const problem = passwordProblem(body.password, user.email);
    if (problem) return fail(400, problem);
    await store.consumeReset(tokenHash);
    await store.updateUser(user.id, {
      passwordHash: await hashPassword(String(body.password), iterations),
      status: 'actif',
    });
    await store.revokeUserSessions(user.id);
    return respond(200, { message: 'Mot de passe enregistré. Connectez-vous.' }, clearCookies());
  }

  // --- Actions authentifiées : session + CSRF obligatoires. ---
  const auth = await currentUser();
  if (!auth) return fail(401, 'Connectez-vous pour continuer.');
  if (!csrfOk()) return fail(403, 'Requête refusée (protection CSRF). Rechargez la page.');
  const { user, session } = auth;

  if (action === 'logout') {
    await store.revokeSession(session.tokenHash);
    return respond(200, { message: 'Déconnecté.' }, clearCookies());
  }
  if (action === 'logoutAll') {
    await store.revokeUserSessions(user.id);
    return respond(200, { message: 'Toutes les sessions sont déconnectées.' }, clearCookies());
  }
  if (action === 'changePassword') {
    if (!(await verifyPassword(String(body.currentPassword || ''), user.passwordHash)))
      return fail(401, 'Mot de passe actuel incorrect.');
    const problem = passwordProblem(body.password, user.email);
    if (problem) return fail(400, problem);
    await store.updateUser(user.id, {
      passwordHash: await hashPassword(String(body.password), iterations),
    });
    await store.revokeUserSessions(user.id, session.tokenHash);
    // Rotation de la session courante.
    await store.revokeSession(session.tokenHash);
    return respond(200, { message: 'Mot de passe modifié. Les autres appareils sont déconnectés.' },
      await startSession(user));
  }

  // Invitation : compte créé sans mot de passe utilisable, jeton à usage
  // unique remis une seule fois au créateur pour transmission à la personne.
  async function inviteUser({ email, name, platformRole }) {
    let target = await store.getUserByEmail(email);
    let inviteToken = null;
    if (!target) {
      target = {
        id: crypto.randomUUID(), email, name: name || email.split('@')[0], phone: null,
        passwordHash: null, platformRole: platformRole || 'client', status: 'invité',
        createdAt: nowIso(now), updatedAt: nowIso(now),
      };
      await store.createUser(target);
      inviteToken = await makeReset(target, 'invite', INVITE_DAYS * 24);
    }
    return { target, inviteToken };
  }

  // --- Superadmin crée le premier Admin d'une boutique. ---
  if (action === 'createShopAdmin') {
    if (user.platformRole !== 'superadmin')
      return fail(403, 'Seul le Superadmin peut créer un Admin boutique.');
    const email = normalizeEmail(body.email);
    const shopId = String(body.shopId || '').trim().slice(0, 80);
    if (!validEmail(email) || !shopId) return fail(400, 'E-mail et boutique requis.');
    const { target, inviteToken } = await inviteUser({ email, name: String(body.name || '').trim() });
    await store.addMembership({
      id: crypto.randomUUID(), userId: target.id, shopId,
      shopName: String(body.shopName || '').trim().slice(0, 80) || null,
      role: SHOP_ADMIN_ROLE, status: 'actif', createdAt: nowIso(now),
    });
    return respond(201, {
      user: publicUser(target, await store.listMemberships(target.id)),
      ...(inviteToken ? { inviteToken, message: 'Transmettez ce lien d’invitation à la personne : il expire dans 7 jours et ne sert qu’une fois.' } : {}),
    });
  }

  // --- Admin boutique crée un employé, dans sa boutique uniquement. ---
  if (action === 'createEmployee') {
    const shopId = String(body.shopId || '').trim().slice(0, 80);
    const role = String(body.role || '');
    if (!EMPLOYEE_ROLES.includes(role)) return fail(400, 'Rôle employé inconnu.');
    const mine = shopId ? await store.getMembership(user.id, shopId) : null;
    if (!mine || mine.role !== SHOP_ADMIN_ROLE || mine.status !== 'actif')
      return fail(403, 'Vous ne pouvez créer un employé que dans votre propre boutique.');
    const email = normalizeEmail(body.email);
    if (!validEmail(email)) return fail(400, 'Adresse e-mail incorrecte.');
    const { target, inviteToken } = await inviteUser({ email, name: String(body.name || '').trim() });
    await store.addMembership({
      id: crypto.randomUUID(), userId: target.id, shopId,
      shopName: mine.shopName || null, role, status: 'actif', createdAt: nowIso(now),
    });
    return respond(201, {
      user: publicUser(target, await store.listMemberships(target.id)),
      ...(inviteToken ? { inviteToken, message: 'Transmettez ce lien d’invitation à la personne : il expire dans 7 jours et ne sert qu’une fois.' } : {}),
    });
  }

  return fail(400, 'Action inconnue.');
}
