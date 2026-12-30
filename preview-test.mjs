import assert from 'node:assert/strict'
import {isPreviewDemo, previewBlock} from './lib/preview-guard.mjs'

// Sans la variable, rien n'est bloqué : comportement normal inchangé.
for (const env of [{}, {TECHBOUTIQUE_PREVIEW_DEMO: '0'}, {TECHBOUTIQUE_PREVIEW_DEMO: ''}, undefined]) {
  assert.equal(isPreviewDemo(env), false)
  for (const path of ['/api/store', '/api/market', '/api/papi-test']) {
    assert.equal(previewBlock(new Request('https://apercu.example' + path), env), null)
  }
}

// Avec TECHBOUTIQUE_PREVIEW_DEMO=1, toutes les API réelles sont refusées,
// y compris avec de faux en-têtes d'identité forgés par un visiteur.
const env = {TECHBOUTIQUE_PREVIEW_DEMO: '1'}
assert.equal(isPreviewDemo(env), true)
for (const [method, path] of [
  ['GET', '/api/store'],
  ['POST', '/api/store'],
  ['GET', '/api/store?check=1'],
  ['GET', '/api/market'],
  ['POST', '/api/market'],
  ['GET', '/api/papi-test'],
  ['GET', '/api/auth'],
  ['POST', '/api/auth'],
  ['POST', '/api/papi-test'],
]) {
  const req = new Request('https://apercu.example' + path, {
    method,
    headers: {
      'oai-authenticated-user-id': 'usurpateur',
      'oai-authenticated-user-email': 'mamiambroise@gmail.com',
      'X-Techboutique': '1',
    },
  })
  const res = previewBlock(req, env)
  assert.ok(res instanceof Response, method + ' ' + path + ' doit être bloqué')
  assert.equal(res.status, 403)
  const body = await res.json()
  assert.equal(body.preview, true)
}

// Les pages et les modes démo restent accessibles en simulation.
for (const path of ['/', '/?demo=admin', '/?demo=admin&boutique=numerique', '/marche?demo=1', '/marche.html', '/compte.html', '/simulation.js', '/favicon.svg']) {
  assert.equal(previewBlock(new Request('https://apercu.example' + path), env), null, path + ' doit rester accessible')
}

console.log('OK aperçu simulation : API réelles refusées, pages démo accessibles')
