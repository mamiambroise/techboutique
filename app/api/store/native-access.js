// Bascule gestion sur les comptes TECHBOUTIQUE natifs.
//
// Correspondance boutiques : l'identifiant stable d'une boutique est son
// `id` dans le JSON `pilot` (records) ; c'est exactement le `shop_id`
// des appartenances `shop_memberships`. Aucun second identifiant n'est
// créé : une appartenance ne donne accès qu'à la boutique pilot du même id.
//
// Autorisation /api/store par session native :
// - Superadmin natif : vue plateforme uniquement (métadonnées, shops: []),
//   jamais l'interne des boutiques (produits, fichiers, messages, gestion).
// - Admin/employé : uniquement la boutique de l'appartenance active,
//   choisie explicitement (?shop= ou sid) et vérifiée serveur à chaque
//   requête ; forger un sid d'une autre boutique est refusé.
// - Client sans appartenance : aucune gestion.
//
// Synchronisation pilot -> shop_memberships : quand une action de gestion
// crée ou modifie l'accès d'une boutique (création par le Superadmin,
// « Devenir boutique » validé, désignation d'Admin, acceptation, personnel),
// les appartenances natives sont écrites AVANT la persistance du pilot.
// Si l'écriture des appartenances échoue, le pilot n'est pas persisté :
// aucune boutique sans Admin natif. Si le pilot échoue ensuite (conflit de
// révision), l'appartenance orpheline est inerte (la boutique n'existe pas
// dans le pilot, l'accès est refusé) et la ré-exécution est idempotente
// (upsert sur user_id+shop_id). C'est la compensation documentée, faute de
// transaction unique entre le JSON pilot et les tables de comptes.
import { SHOP_ADMIN_ROLE, inviteNativeUser, normalizeEmail } from './native-auth.js';

const activeMemberships = (native) =>
  (native?.memberships || []).filter((m) => m.status === 'actif');

// Identité de gestion compatible avec le moteur existant (engine/office),
// ou null si le compte natif n'a aucun droit de gestion.
// `requestedShopId` : boutique active demandée par l'interface ; elle est
// vérifiée contre les appartenances, jamais crue sur parole.
export function nativeStoreUser(d, native, requestedShopId = null) {
  if (!native) return null;
  if (native.platformRole === 'superadmin') {
    return {
      userId: native.id, email: native.email, native: true,
      nativeSuperadmin: true, platformRole: 'superadmin',
      memberships: [], storeScope: null,
    };
  }
  const memberships = activeMemberships(native)
    .filter((m) => d.shops.some((s) => s.id === m.shopId && !s.archived));
  if (!memberships.length) return null;
  let active = null;
  if (requestedShopId) {
    active = memberships.find((m) => m.shopId === requestedShopId) || null;
    if (!active) return { denied: true, email: native.email, native: true };
  } else {
    active = memberships[0];
  }
  return {
    userId: native.id, email: native.email, native: true,
    platformRole: native.platformRole || 'client',
    memberships, storeScope: active.shopId, nativeRole: active.role,
  };
}

// Boutiques accessibles au compte natif, pour le sélecteur d'interface.
export function nativeShopChoices(d, native) {
  if (!native || native.platformRole === 'superadmin') return [];
  return activeMemberships(native)
    .map((m) => {
      const shop = d.shops.find((s) => s.id === m.shopId);
      return shop ? { id: shop.id, name: shop.name, role: m.role } : null;
    })
    .filter(Boolean);
}

// Rôle natif d'un utilisateur dans une boutique pilot, ou undefined.
// Source d'autorité quand l'identité est native : shop_memberships,
// pas la liste `members` du pilot (qui reste l'affichage historique).
export function nativeRoleInShop(u, shopId) {
  if (!u?.native || u.nativeSuperadmin) return undefined;
  return (u.memberships || []).find((m) => m.shopId === shopId && m.status === 'actif')?.role;
}

const accessSignature = (s) => JSON.stringify({
  owner: s.owner || null,
  adminEmail: s.adminEmail || null,
  name: s.name,
  members: (s.members || []).map((m) => [m.email, m.role, !!m.suspended]),
});

// Boutiques dont l'accès a changé entre l'état avant action et après.
// Seules celles-ci sont synchronisées : on ne crée jamais de comptes
// natifs pour les boutiques historiques non touchées par l'action.
export function changedAccessShops(before, after) {
  const previous = new Map((before?.shops || []).map((s) => [s.id, accessSignature(s)]));
  return (after?.shops || []).filter((s) => previous.get(s.id) !== accessSignature(s));
}

// Appartenances souhaitées pour une boutique pilot, d'après son état :
// Admin (propriétaire natif ou e-mail désigné) + employés actifs.
function desiredMemberships(shop) {
  const desired = [];
  if (shop.owner && !String(shop.owner).startsWith('invited:')) {
    desired.push({ userId: shop.owner, email: shop.adminEmail || null, role: SHOP_ADMIN_ROLE });
  } else if (shop.adminEmail) {
    desired.push({ email: normalizeEmail(shop.adminEmail), role: SHOP_ADMIN_ROLE });
  }
  for (const member of shop.members || []) {
    if (member.suspended || !member.email) continue;
    const email = normalizeEmail(member.email);
    if (desired.some((x) => x.email === email)) continue;
    desired.push({ email, role: member.role });
  }
  return desired;
}

// Synchronise les appartenances natives des boutiques modifiées.
// Retourne les invitations créées (jeton remis une seule fois à l'acteur
// pour transmission à la personne ; aucun e-mail n'est envoyé pour
// l'instant). Lève une erreur si l'écriture échoue : l'appelant ne doit
// alors pas persister le pilot.
export async function syncNativeMemberships(store, before, after, { now = Date.now() } = {}) {
  const invites = [];
  if (!store) return invites;
  for (const shop of changedAccessShops(before, after)) {
    const desired = desiredMemberships(shop);
    if (!desired.length) continue; // boutique historique sans accès natif : ne rien toucher
    const wantedUserIds = new Set();
    for (const want of desired) {
      let target = want.userId ? await store.getUserById(want.userId) : null;
      if (!target && want.email) {
        const invited = await inviteNativeUser(store, {
          email: want.email, name: shop.name, now,
        });
        target = invited.target;
        if (invited.inviteToken) {
          invites.push({
            email: target.email, shopId: shop.id, shopName: shop.name,
            role: want.role, inviteToken: invited.inviteToken,
          });
        }
      }
      if (!target) continue; // propriétaire historique inconnu des comptes natifs
      wantedUserIds.add(target.id);
      await store.addMembership({
        id: crypto.randomUUID(), userId: target.id, shopId: shop.id,
        shopName: shop.name, role: want.role, status: 'actif',
        createdAt: new Date(now).toISOString(),
      });
    }
    // Retrait des appartenances qui ne correspondent plus à l'accès pilot
    // (Admin remplacé, employé retiré ou suspendu).
    if (typeof store.listShopMemberships === 'function' &&
        typeof store.removeMembership === 'function') {
      for (const existing of await store.listShopMemberships(shop.id)) {
        if (!wantedUserIds.has(existing.userId)) {
          await store.removeMembership(existing.userId, shop.id);
        }
      }
    }
  }
  return invites;
}
