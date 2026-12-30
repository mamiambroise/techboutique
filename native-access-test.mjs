// Bascule gestion sur les comptes natifs : autorisation /api/store par
// session native, isolation entre boutiques, création de boutique et
// « Devenir boutique » écrivant shop_memberships, TOTP raccordé et chiffré.
// SQLite mémoire avec les vraies migrations, aucun réseau.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  handleAuthRequest, createD1AuthStore, createMemoryAuthStore,
} from './app/api/store/native-auth.js';
import { nativeStoreUser, syncNativeMemberships } from './app/api/store/native-access.js';
import { totp } from './app/api/store/second.js';
import { buyerAction } from './app/api/market/model.js';

const ITER = 1000;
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
      all: () => ({ results: st.all() }),
    };
  },
};
const items = new Map();
const BUCKET = {
  put(k, body, options) { items.set(k, { body, ...options, size: body?.length || 0, json: async () => JSON.parse(body) }); },
  head: (k) => items.get(k) || null,
  get: (k) => items.get(k) || null,
};
const pilot = {
  owner: 'legacy-owner', shops: [], requests: [], ads: [], seen: [], buyers: [],
};
sql.prepare('INSERT INTO records VALUES (?, ?, 0)').run('pilot', JSON.stringify(pilot));

const totpKey = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64');
const env = {
  DB, BUCKET,
  TECHBOUTIQUE_BOOTSTRAP_TOKEN: 'jeton-amorcage-test',
  TECHBOUTIQUE_TOTP_KEY: totpKey,
  // TECHBOUTIQUE_TRUST_LEGACY_HEADERS volontairement absent : défaut sûr.
};
globalThis.testContext = { env, user: null };
let route = fs.readFileSync('app/api/store/route.js', 'utf8')
  .replace(/^import .*cloudflare:workers.*$/m, 'const {env}=globalThis.testContext')
  .replace(/^import .*chatgpt-auth.*$/m, 'const getChatGPTUser=async()=>globalThis.testContext.user,chatGPTSignInPath=()=>"/compte.html"')
  .replace("import seed from './seed.json'", 'const seed={}')
  .replace("from '../market/model.js'", "from '" + new URL('app/api/market/model.js', import.meta.url) + "'")
  .replaceAll("from './", "from '" + new URL('app/api/store/', import.meta.url));
const api = await import('data:text/javascript;base64,' + Buffer.from(route).toString('base64'));
const authStore = createD1AuthStore(DB);

function client() {
  const jar = new Map();
  const absorb = (res) => {
    for (const c of res.headers.getSetCookie?.() || []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i), value = pair.slice(i + 1);
      if (value) jar.set(name, value); else jar.delete(name);
    }
  };
  const cookie = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  async function auth(body, headers = {}) {
    const req = new Request('https://techboutique.example/api/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json', origin: 'https://techboutique.example',
        ...(cookie() ? { cookie: cookie() } : {}),
        ...(jar.has('tb-csrf') ? { 'x-csrf-token': jar.get('tb-csrf') } : {}),
        ...headers,
      },
      body: JSON.stringify(body),
    });
    const res = await handleAuthRequest(req, env, { store: authStore, iterations: ITER });
    absorb(res);
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }
  async function store(op, fields = {}, { query = '', headers = {}, csrf = true } = {}) {
    const current = op ? await store(null, {}, { query }) : null;
    const rev = current?.body?.rev ?? 0;
    const req = new Request('https://techboutique.example/api/store' + query, {
      method: op ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json', 'X-Techboutique': '1',
        origin: 'https://techboutique.example',
        ...(cookie() ? { cookie: cookie() } : {}),
        ...(csrf && jar.has('tb-csrf') ? { 'x-csrf-token': jar.get('tb-csrf') } : {}),
        ...headers,
      },
      body: op ? JSON.stringify({ op, rev, token: crypto.randomUUID(), ...fields }) : undefined,
    });
    const res = await api[op ? 'POST' : 'GET'](req);
    absorb(res);
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }
  return { auth, store, jar };
}
const pilotData = () => JSON.parse(sql.prepare("SELECT data FROM records WHERE id='pilot'").get().data);
const memberships = () => sql.prepare('SELECT * FROM shop_memberships ORDER BY shop_id, role').all();

// --- Amorçage Superadmin natif ---
const boss = client();
let r = await boss.auth(
  { action: 'bootstrapSuperadmin', name: 'Mpividy', email: 'boss@example.mg', password: 'plateforme2026' },
  { 'x-bootstrap-token': 'jeton-amorcage-test' },
);
assert.equal(r.status, 201, JSON.stringify(r.body));

// Vue plateforme : métadonnées seulement, aucune boutique interne.
r = await boss.store(null);
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal(r.body.root, true);
assert.deepEqual(r.body.shops, []);

// --- Superadmin crée une boutique : pilot + appartenance Admin écrits ---
r = await boss.store('create', {
  name: 'Kanto Digital', town: 'Antananarivo', email: 'admin@kanto.example.mg',
  plan: 'Premium', period: 'Annuel',
});
assert.equal(r.status, 200, JSON.stringify(r.body));
const kanto = pilotData().shops.find((s) => s.name === 'Kanto Digital');
assert.ok(kanto, 'boutique écrite dans le pilot');
assert.equal(memberships().length, 1, 'appartenance Admin écrite');
assert.equal(memberships()[0].shop_id, kanto.id, 'shop_id = id pilot stable');
assert.equal(memberships()[0].role, 'Admin boutique');
const inviteAdmin = r.body.nativeInvites?.[0]?.inviteToken;
assert.ok(inviteAdmin, 'invitation Admin remise au Superadmin');

// Produit secret dans la boutique : invisible pour le Superadmin.
const d1 = pilotData();
d1.shops[0].products.push({
  id: 'P001', name: 'Produit Secret Kanto', cat: 'Livres PDF', kind: 'Numérique',
  unit: 'pièce', qty: 0, base: 0, price: 15000, cost: 4000, visible: true,
});
d1.shops[0].orders.push({ id: 'cmd-secrete', user: 'client-x', email: 'x@example.mg', lines: [], total: 15000, status: 'En attente', payments: [] });
sql.prepare("UPDATE records SET data=?, rev=rev+1 WHERE id='pilot'").run(JSON.stringify(d1));
r = await boss.store(null);
assert.equal(r.status, 200);
assert.ok(!JSON.stringify(r.body).includes('Produit Secret Kanto'), 'Superadmin sans accès aux produits');
assert.ok(!JSON.stringify(r.body).includes('cmd-secrete'), 'Superadmin sans accès aux commandes');
assert.equal(r.body.directory[0].name, 'Kanto Digital', 'métadonnées plateforme visibles');

// --- Admin invité définit son mot de passe et accède à SA boutique ---
const admin = client();
r = await admin.auth({ action: 'resetConfirm', token: inviteAdmin, password: 'kanto2026pass' });
assert.equal(r.status, 200, JSON.stringify(r.body));
r = await admin.auth({ action: 'login', email: 'admin@kanto.example.mg', password: 'kanto2026pass' });
assert.equal(r.status, 200);
r = await admin.store(null);
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal(r.body.shops.length, 1);
assert.equal(r.body.shops[0].id, kanto.id);
assert.equal(r.body.shops[0].role, 'Admin boutique');
assert.equal(r.body.activeShopId, kanto.id);
assert.deepEqual(r.body.nativeShops, [{ id: kanto.id, name: 'Kanto Digital', role: 'Admin boutique' }]);

// CSRF absent sur écriture native : refusé.
r = await admin.store('product', { sid: kanto.id }, { csrf: false });
assert.equal(r.status, 403, 'CSRF exigé sur /api/store natif');

// --- Deuxième boutique, autre Admin : isolation stricte ---
r = await boss.store('create', {
  name: 'Maison Soa', town: 'Fianarantsoa', email: 'admin@soa.example.mg',
  plan: 'Business', period: 'Mensuel',
});
assert.equal(r.status, 200, JSON.stringify(r.body));
const soa = pilotData().shops.find((s) => s.name === 'Maison Soa');
assert.ok(soa);
r = await admin.store(null, {}, { query: '?shop=' + soa.id });
assert.equal(r.status, 403, 'boutique active forgée refusée');
r = await admin.store('product', { sid: soa.id, name: 'Intrusion', cat: 'X', kind: 'Physique', unit: 'pièce', qty: 1, price: 100 });
assert.equal(r.status, 403, 'écriture dans une autre boutique refusée');
r = await admin.store(null);
assert.ok(!JSON.stringify(r.body.shops).includes('Maison Soa'), 'autre boutique invisible');

// --- Employé créé par l'Admin dans sa boutique, rôle limité ---
r = await admin.store('member', { sid: kanto.id, email: 'vendeuse@kanto.example.mg', role: 'Vendeuse' });
assert.equal(r.status, 200, JSON.stringify(r.body));
const inviteEmployee = r.body.nativeInvites?.find((i) => i.email === 'vendeuse@kanto.example.mg')?.inviteToken;
assert.ok(inviteEmployee, 'invitation employé remise à l’Admin');
assert.ok(memberships().some((m) => m.shop_id === kanto.id && m.role === 'Vendeuse'));
const employee = client();
await employee.auth({ action: 'resetConfirm', token: inviteEmployee, password: 'atelier2026pass' });
r = await employee.auth({ action: 'login', email: 'vendeuse@kanto.example.mg', password: 'atelier2026pass' });
assert.equal(r.status, 200);
r = await employee.store(null);
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal(r.body.shops[0].role, 'Vendeuse');
assert.deepEqual(r.body.shops[0].members, [], 'personnel non visible pour une employée');
assert.equal(r.body.shops[0].products[0].cost, undefined, 'coûts masqués hors finance');
r = await employee.store('product', {
  sid: kanto.id, name: 'Interdit', cat: 'Livres PDF', kind: 'Numérique',
  unit: 'pièce', qty: 0, price: 1000,
});
assert.equal(r.status, 403, 'employée limitée à son rôle');
r = await employee.store(null, {}, { query: '?shop=' + soa.id });
assert.equal(r.status, 403, 'employée isolée de l’autre boutique');

// --- Client sans appartenance : aucune gestion ---
const buyer = client();
r = await buyer.auth({ action: 'register', name: 'Mialy', email: 'mialy@example.mg', password: 'motdepasse2026' });
assert.equal(r.status, 201);
r = await buyer.store(null);
assert.equal(r.status, 403);
assert.equal(r.body.market, true);

// --- En-têtes oai forgés : refusés par défaut ---
const forged = client();
r = await forged.store(null, {}, {
  headers: {
    'oai-authenticated-user-id': 'usurpateur',
    'oai-authenticated-user-email': 'boss@example.mg',
  },
});
assert.equal(r.status, 401, 'en-tête forgé refusé sans confiance legacy');

// --- « Devenir boutique » validé crée boutique + appartenance Admin ---
const d2 = pilotData();
const buyerRow = sql.prepare("SELECT id FROM users WHERE email='mialy@example.mg'").get();
buyerAction(d2, { userId: buyerRow.id, email: 'mialy@example.mg', native: true, memberships: [] }, {
  op: 'request', token: 'demande-boutique-1234', name: 'Boutique Mialy',
  town: 'Toamasina', plan: 'Starter', period: 'Mensuel', detail: 'Fichiers PDF',
});
sql.prepare("UPDATE records SET data=?, rev=rev+1 WHERE id='pilot'").run(JSON.stringify(d2));
const request = pilotData().requests.find((x) => x.name === 'Boutique Mialy');
assert.ok(request, 'demande enregistrée');
r = await boss.store('review', { id: request.id, yes: true, reason: '' });
assert.equal(r.status, 200, JSON.stringify(r.body));
const mialyShop = pilotData().shops.find((s) => s.name === 'Boutique Mialy');
assert.ok(mialyShop, 'boutique créée après validation');
assert.ok(
  memberships().some((m) => m.shop_id === mialyShop.id && m.user_id === buyerRow.id && m.role === 'Admin boutique'),
  'appartenance Admin du demandeur écrite',
);
r = await buyer.store(null);
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal(r.body.shops[0].id, mialyShop.id);
assert.equal(r.body.shops[0].role, 'Admin boutique');

// --- TOTP raccordé à la session native, secret chiffré au repos ---
r = await admin.store('start2', { sid: kanto.id });
assert.equal(r.status, 200, JSON.stringify(r.body));
const setupKey = r.body.security.setupKey;
assert.ok(setupKey, 'clé de configuration TOTP');
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const bits = [...setupKey].map((c) => alphabet.indexOf(c).toString(2).padStart(5, '0')).join('');
const secret = [];
for (let i = 0; i + 8 <= bits.length; i += 8) secret.push(parseInt(bits.slice(i, i + 8), 2));
const step = Math.floor(Date.now() / 30000);
r = await admin.store('enable2', { sid: kanto.id, code: await totp(secret, step) });
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal(r.body.security.mfa, true);
const adminRow = sql.prepare("SELECT id FROM users WHERE email='admin@kanto.example.mg'").get();
const guardRow = sql.prepare('SELECT data FROM records WHERE id=?').get('guard:native:' + adminRow.id);
assert.ok(guardRow, 'état TOTP rattaché au compte natif');
const guard = JSON.parse(guardRow.data);
assert.ok(guard.secret?.enc && guard.secret?.iv, 'secret TOTP chiffré au repos');
assert.ok(!JSON.stringify(guard).includes(JSON.stringify(secret)), 'secret TOTP absent en clair');
// Nouvel appareil (sans cookie d'appareil) : verrouillé malgré la session.
const adminNewDevice = client();
adminNewDevice.jar.set('__Host-tb-session', admin.jar.get('__Host-tb-session'));
adminNewDevice.jar.set('tb-csrf', admin.jar.get('tb-csrf'));
r = await adminNewDevice.store(null);
assert.equal(r.body.locked, true, 'TOTP exigé sur nouvel appareil');
r = await adminNewDevice.store('unlock', { sid: kanto.id, code: await totp(secret, step + 1) });
assert.equal(r.status, 200, JSON.stringify(r.body));
assert.equal(r.body.shops[0].id, kanto.id, 'déverrouillage TOTP puis accès boutique');

// --- Session expirée puis révoquée : refusées ---
sql.prepare("UPDATE sessions SET expires_at='2020-01-01T00:00:00.000Z' WHERE user_id=?").run(buyerRow.id);
r = await buyer.store(null);
assert.equal(r.status, 401, 'session expirée refusée');
r = await employee.auth({ action: 'logout' });
assert.equal(r.status, 200);
r = await employee.store(null);
assert.equal(r.status, 401, 'session révoquée refusée');

// --- Compensation : appartenance orpheline inerte, ré-exécution idempotente ---
const memory = createMemoryAuthStore();
const before = { shops: [] };
const after = {
  shops: [{
    id: 'boutique-orpheline', name: 'Orpheline', owner: null,
    adminEmail: 'orpheline@example.mg', members: [],
  }],
};
const invites = await syncNativeMemberships(memory, before, after);
assert.equal(invites.length, 1);
assert.equal(memory.memberships.length, 1);
assert.equal(
  nativeStoreUser({ shops: [] }, {
    id: memory.memberships[0].userId, email: 'orpheline@example.mg',
    platformRole: 'client', memberships: memory.memberships,
  }),
  null,
  'appartenance sans boutique pilot : aucun accès',
);
await syncNativeMemberships(memory, before, after);
assert.equal(memory.memberships.length, 1, 'synchronisation idempotente');

console.log('OK bascule gestion native : Superadmin sans interne, création boutique + Admin, isolation, employé limité, client refusé, Devenir boutique, TOTP chiffré, sessions');
