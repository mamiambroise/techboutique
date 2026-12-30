// Page d'amorçage Superadmin : formulaire câblé, générateur de secrets
// 100 % local (aucun envoi), amorçage serveur refusé sans le bon jeton,
// aperçu simulation verrouillé. Aucun réseau.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { handleAuthRequest, createMemoryAuthStore } from './app/api/store/native-auth.js';
import { previewBlock } from './lib/preview-guard.mjs';

const html = fs.readFileSync(new URL('./public/amorcage.html', import.meta.url), 'utf8');

// Formulaire complet, en français, mot de passe jamais en clair dans la page.
for (const fragment of [
  'Amorçage du premier compte Superadmin',
  'id="a-nom"', 'id="a-email"', 'id="a-mdp"', 'id="a-mdp2"', 'id="a-jeton"',
  'type="password"', 'Confirmer le mot de passe',
  "action:'bootstrapSuperadmin'", "'x-bootstrap-token'",
  'Retirez TECHBOUTIQUE_BOOTSTRAP_TOKEN',
  'Aperçu en mode simulation : aucun compte réel n’est créé ici',
  'Ne les envoyez jamais dans un chat',
]) assert.ok(html.includes(fragment), 'page amorçage : ' + fragment);

// Générateur local : crypto.getRandomValues, 32 octets pour la clé TOTP,
// jeton long, boutons Copier — et AUCUN envoi réseau dans ce bloc.
const debut = html.indexOf('<script id="generateur-local">');
const fin = html.indexOf('</script>', debut);
assert.ok(debut >= 0 && fin > debut, 'bloc générateur présent');
const generateur = html.slice(debut, fin);
assert.match(generateur, /crypto\.getRandomValues/);
assert.match(generateur, /base64Aleatoire\(32\)/, 'clé TOTP = 32 octets');
assert.match(generateur, /base64Aleatoire\(36\)/, 'jeton long');
for (const interdit of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage', 'document.cookie'])
  assert.ok(!generateur.includes(interdit), 'générateur sans envoi ni stockage : ' + interdit);
assert.ok(html.includes('Générer la clé TOTP') && html.includes('Générer le jeton d’amorçage'));
assert.ok(html.includes('Copier la clé TOTP') && html.includes('Copier le jeton d’amorçage'));

// Serveur : sans jeton défini, avec mauvais jeton, sans en-tête → refus.
// Avec le bon jeton → création unique, puis amorçage fermé.
async function bootstrap(env, headers = {}) {
  const store = bootstrap.store;
  const req = new Request('https://techboutique.example/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin: 'https://techboutique.example', ...headers },
    body: JSON.stringify({
      action: 'bootstrapSuperadmin', name: 'Mpividy',
      email: 'boss@example.mg', password: 'plateforme2026',
    }),
  });
  const res = await handleAuthRequest(req, env, { store, iterations: 1000 });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
bootstrap.store = createMemoryAuthStore();
let r = await bootstrap({}, { 'x-bootstrap-token': 'nimporte-quoi' });
assert.equal(r.status, 403, 'sans jeton serveur défini : refus');
r = await bootstrap({ TECHBOUTIQUE_BOOTSTRAP_TOKEN: 'bon-jeton' });
assert.equal(r.status, 403, 'sans en-tête : refus');
r = await bootstrap(
  { TECHBOUTIQUE_BOOTSTRAP_TOKEN: 'bon-jeton' },
  { 'x-bootstrap-token': 'mauvais-jeton' },
);
assert.equal(r.status, 403, 'mauvais jeton : refus');
r = await bootstrap(
  { TECHBOUTIQUE_BOOTSTRAP_TOKEN: 'bon-jeton' },
  { 'x-bootstrap-token': 'bon-jeton' },
);
assert.equal(r.status, 201, JSON.stringify(r.body));
assert.equal(r.body.user.platformRole, 'superadmin');
r = await bootstrap(
  { TECHBOUTIQUE_BOOTSTRAP_TOKEN: 'bon-jeton' },
  { 'x-bootstrap-token': 'bon-jeton' },
);
assert.equal(r.status, 409, 'déjà amorcé : fermé');

// Aperçu simulation : la page est accessible, l'API reste en 403.
const envPreview = { TECHBOUTIQUE_PREVIEW_DEMO: '1' };
assert.equal(previewBlock(new Request('https://apercu.example/amorcage.html'), envPreview), null);
const bloque = previewBlock(
  new Request('https://apercu.example/api/auth', { method: 'POST' }), envPreview,
);
assert.equal(bloque.status, 403);
assert.equal((await bloque.json()).preview, true);

console.log('OK amorçage : page câblée, générateur local sans envoi, jeton exigé, aperçu verrouillé');
