// Comptes TECHBOUTIQUE natifs : inscription, connexion, sessions, CSRF,
// rôles, isolation entre boutiques, réinitialisation, en-têtes forgés.
// Base en mémoire + adaptateur D1 sur SQLite mémoire, aucun réseau.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  handleAuthRequest, createMemoryAuthStore, createD1AuthStore,
  nativeIdentity, trustLegacyHeaders, passwordProblem,
} from './app/api/store/native-auth.js';

const ITER = 1000; // rapide en test ; production : 210 000
let clock = Date.parse('2026-12-30T10:00:00Z');
const now = () => clock;

function client(store, env = {}) {
  const jar = new Map();
  async function call(body, { method = 'POST', headers = {}, csrf = true } = {}) {
    const cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    const req = new Request('https://techboutique.example/api/auth', {
      method,
      headers: {
        'Content-Type': 'application/json',
        origin: 'https://techboutique.example',
        'cf-connecting-ip': '41.0.0.1',
        ...(cookie ? { cookie } : {}),
        ...(csrf && jar.has('tb-csrf') ? { 'x-csrf-token': jar.get('tb-csrf') } : {}),
        ...headers,
      },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    });
    const res = await handleAuthRequest(req, env, { store, iterations: ITER, now });
    for (const c of res.headers.getSetCookie?.() || []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i);
      const value = pair.slice(i + 1);
      if (value) jar.set(name, value); else jar.delete(name);
      if (name === '__Host-tb-session' && value) {
        assert.match(c, /HttpOnly/); assert.match(c, /Secure/); assert.match(c, /SameSite=Lax/);
      }
    }
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }
  return { call, jar };
}

const store = createMemoryAuthStore();
const env = { TECHBOUTIQUE_BOOTSTRAP_TOKEN: 'jeton-amorcage-test', TECHBOUTIQUE_AUTH_DEV_RETURN_RESET: '1' };

// Mot de passe faible refusé, politique en français.
assert.match(passwordProblem('court1', 'a@b.mg'), /10 caractères/);
const anon = client(store, env);
let r = await anon.call({ action: 'register', name: 'Mialy', email: 'mialy@example.mg', password: 'faible1' });
assert.equal(r.status, 400);

// Inscription publique : client uniquement, même si un rôle est injecté.
r = await anon.call({
  action: 'register', name: 'Mialy Rabe', email: 'Mialy@Example.mg',
  phone: '034 00 000 00', password: 'motdepasse2026',
  platformRole: 'superadmin', role: 'Admin boutique', shopId: 'kanto',
});
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.equal(r.body.user.platformRole, 'client');
assert.deepEqual(r.body.user.shops, []);
assert.ok(anon.jar.has('__Host-tb-session'));

// E-mail déjà utilisé refusé sans créer de doublon.
const anon2 = client(store, env);
r = await anon2.call({ action: 'register', name: 'Autre', email: 'mialy@example.mg', password: 'autremotdepasse1' });
assert.equal(r.status, 409);

// Session courante, puis déconnexion (CSRF exigé).
r = await anon.call(null, { method: 'GET' });
assert.equal(r.body.user.email, 'mialy@example.mg');
r = await anon.call({ action: 'logout' }, { csrf: false });
assert.equal(r.status, 403, 'CSRF absent doit être refusé');
r = await anon.call({ action: 'logout' });
assert.equal(r.status, 200);
r = await anon.call(null, { method: 'GET' });
assert.equal(r.body.user, null);

// Mauvaise connexion : message générique, identique si l'e-mail n'existe pas.
const c1 = client(store, env);
const bad1 = await c1.call({ action: 'login', email: 'mialy@example.mg', password: 'mauvaismotdepasse1' });
const bad2 = await c1.call({ action: 'login', email: 'inconnu@example.mg', password: 'mauvaismotdepasse1' });
assert.equal(bad1.status, 401);
assert.equal(bad1.body.error, bad2.body.error);

// Blocage après échecs répétés, même avec le bon mot de passe.
for (let i = 0; i < 4; i++)
  await c1.call({ action: 'login', email: 'mialy@example.mg', password: 'mauvaismotdepasse1' });
r = await c1.call({ action: 'login', email: 'mialy@example.mg', password: 'motdepasse2026' });
assert.equal(r.status, 429, 'blocage progressif après 5 échecs');
clock += 16 * 60000; // blocage de 15 minutes écoulé
r = await c1.call({ action: 'login', email: 'mialy@example.mg', password: 'motdepasse2026' });
assert.equal(r.status, 200);
assert.equal(r.body.user.platformRole, 'client');

// Session expirée refusée.
clock += 15 * 86400000;
r = await c1.call(null, { method: 'GET' });
assert.equal(r.body.user, null, 'session expirée');
clock -= 15 * 86400000;

// Amorçage Superadmin : jeton serveur requis, une seule fois.
const boss = client(store, env);
r = await boss.call({ action: 'bootstrapSuperadmin', name: 'Mpividy', email: 'boss@example.mg', password: 'plateforme2026' });
assert.equal(r.status, 403);
r = await boss.call(
  { action: 'bootstrapSuperadmin', name: 'Mpividy', email: 'boss@example.mg', password: 'plateforme2026' },
  { headers: { 'x-bootstrap-token': 'jeton-amorcage-test' } },
);
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.equal(r.body.user.platformRole, 'superadmin');
const boss2 = client(store, env);
r = await boss2.call(
  { action: 'bootstrapSuperadmin', name: 'Second', email: 'second@example.mg', password: 'plateforme2026' },
  { headers: { 'x-bootstrap-token': 'jeton-amorcage-test' } },
);
assert.equal(r.status, 409, 'amorçage fermé après le premier Superadmin');

// Un client ne peut pas créer d'Admin boutique.
r = await c1.call({ action: 'login', email: 'mialy@example.mg', password: 'motdepasse2026' });
assert.equal(r.status, 200);
r = await c1.call({ action: 'createShopAdmin', shopId: 'kanto', email: 'admin@example.mg', name: 'Admin' });
assert.equal(r.status, 403);

// Superadmin crée l'Admin de Kanto Digital : invitation à usage unique.
r = await boss.call({ action: 'createShopAdmin', shopId: 'kanto', shopName: 'Kanto Digital', email: 'admin@example.mg', name: 'Admin Kanto' });
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.deepEqual(r.body.user.shops, [{ shopId: 'kanto', shopName: 'Kanto Digital', role: 'Admin boutique' }]);
const inviteAdmin = r.body.inviteToken;
assert.ok(inviteAdmin);
// L'invité ne peut pas se connecter avant d'avoir défini son mot de passe.
const admin = client(store, env);
r = await admin.call({ action: 'login', email: 'admin@example.mg', password: 'motdepasse2026' });
assert.equal(r.status, 401);
r = await admin.call({ action: 'resetConfirm', token: inviteAdmin, password: 'kanto2026pass' });
assert.equal(r.status, 200);
// Jeton d'invitation à usage unique.
r = await admin.call({ action: 'resetConfirm', token: inviteAdmin, password: 'kanto2026pass' });
assert.equal(r.status, 400);
r = await admin.call({ action: 'login', email: 'admin@example.mg', password: 'kanto2026pass' });
assert.equal(r.status, 200);
assert.equal(r.body.user.shops[0].role, 'Admin boutique');

// Admin boutique crée un employé dans SA boutique…
r = await admin.call({ action: 'createEmployee', shopId: 'kanto', role: 'Vendeuse', email: 'vendeuse@example.mg', name: 'Vendeuse' });
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.equal(r.body.user.shops[0].role, 'Vendeuse');
// …mais pas dans une autre boutique (isolation), ni un rôle Admin.
r = await admin.call({ action: 'createEmployee', shopId: 'autre-boutique', role: 'Caissier', email: 'x@example.mg', name: 'X' });
assert.equal(r.status, 403, 'isolation entre boutiques');
r = await admin.call({ action: 'createEmployee', shopId: 'kanto', role: 'Admin boutique', email: 'y@example.mg', name: 'Y' });
assert.equal(r.status, 400);

// Changement de mot de passe : autres appareils déconnectés, rotation.
const adminPhone = client(store, env);
await adminPhone.call({ action: 'login', email: 'admin@example.mg', password: 'kanto2026pass' });
r = await admin.call({ action: 'changePassword', currentPassword: 'kanto2026pass', password: 'nouveaumdp2026' });
assert.equal(r.status, 200);
r = await adminPhone.call(null, { method: 'GET' });
assert.equal(r.body.user, null, 'autre appareil déconnecté après changement');
r = await admin.call(null, { method: 'GET' });
assert.equal(r.body.user.email, 'admin@example.mg', 'session courante rotée et valide');

// Réinitialisation : jeton usage unique, sessions révoquées.
const reset = client(store, env);
r = await reset.call({ action: 'resetRequest', email: 'inconnu@example.mg' });
assert.equal(r.status, 200);
assert.ok(!r.body.devToken, 'aucun jeton pour un e-mail inconnu');
r = await reset.call({ action: 'resetRequest', email: 'mialy@example.mg' });
assert.equal(r.status, 200);
const resetToken = r.body.devToken;
assert.ok(resetToken);
r = await reset.call({ action: 'resetConfirm', token: resetToken, password: 'nouveaupass2026' });
assert.equal(r.status, 200);
r = await reset.call({ action: 'resetConfirm', token: resetToken, password: 'nouveaupass2026' });
assert.equal(r.status, 400, 'jeton à usage unique');
r = await c1.call(null, { method: 'GET' });
assert.equal(r.body.user, null, 'sessions révoquées après réinitialisation');

// En-têtes oai forgés : jamais honorés par défaut.
assert.equal(trustLegacyHeaders({}), false);
assert.equal(trustLegacyHeaders({ TECHBOUTIQUE_TRUST_LEGACY_HEADERS: '1' }), true);
const forged = new Request('https://techboutique.example/api/auth', {
  headers: { 'oai-authenticated-user-id': 'usurpateur', 'oai-authenticated-user-email': 'boss@example.mg' },
});
assert.equal(await nativeIdentity(forged, {}, store), null);

// Identité native depuis une vraie session.
const sessionReq = new Request('https://techboutique.example/api/market', {
  headers: { cookie: `__Host-tb-session=${boss.jar.get('__Host-tb-session')}` },
});
const identity = await nativeIdentity(sessionReq, {}, store);
assert.equal(identity.email, 'boss@example.mg');
assert.equal(identity.platformRole, 'superadmin');

// Adaptateur D1 sur SQLite mémoire avec les vraies migrations.
const sql = new DatabaseSync(':memory:');
for (const file of ['drizzle/0000_zippy_night_thrasher.sql', 'drizzle/0001_comptes_techboutique.sql']) {
  sql.exec(fs.readFileSync(file, 'utf8').replaceAll('--> statement-breakpoint', ''));
}
const DB = {
  prepare(q) {
    const st = sql.prepare(q);
    return {
      bind: (...params) => ({
        first: () => st.get(...params) || null,
        run: () => ({ meta: st.run(...params) }),
        all: () => ({ results: st.all(...params) }),
      }),
    };
  },
};
const d1Store = createD1AuthStore(DB);
const d1 = client(d1Store, env);
r = await d1.call({ action: 'register', name: 'Client D1', email: 'd1@example.mg', password: 'compte2026pass' });
assert.equal(r.status, 201, JSON.stringify(r.body));
const row = sql.prepare('SELECT email, platform_role, password_hash FROM users').get();
assert.equal(row.platform_role, 'client');
assert.match(row.password_hash, /^pbkdf2-sha256\$/);
assert.ok(!row.password_hash.includes('compte2026pass'), 'aucun mot de passe en clair');
const sessionRow = sql.prepare('SELECT token_hash FROM sessions').get();
assert.match(sessionRow.token_hash, /^[a-f0-9]{64}$/, 'session stockée hachée');
assert.notEqual(sessionRow.token_hash, d1.jar.get('__Host-tb-session'));
r = await d1.call({ action: 'logout' });
assert.equal(r.status, 200);
r = await d1.call({ action: 'login', email: 'd1@example.mg', password: 'compte2026pass' });
assert.equal(r.status, 200);

console.log('OK comptes natifs : inscription, connexion, blocage, sessions, CSRF, rôles, isolation boutiques, réinitialisation, D1');
