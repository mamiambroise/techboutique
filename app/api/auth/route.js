import { env } from 'cloudflare:workers';
import { handleAuthRequest } from '../store/native-auth.js';

// Comptes TECHBOUTIQUE natifs. En aperçu simulation
// (TECHBOUTIQUE_PREVIEW_DEMO=1), le verrouillage du Worker refuse toutes
// les /api/* avant d'arriver ici : aucun vrai compte n'est créé sur
// l'aperçu public. Sans base D1 branchée, la route répond 503.
export const dynamic = 'force-dynamic';

export async function GET(req) {
  return handleAuthRequest(req, env);
}
export async function POST(req) {
  return handleAuthRequest(req, env);
}
