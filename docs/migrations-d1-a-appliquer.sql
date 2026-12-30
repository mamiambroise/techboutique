-- TECHBOUTIQUE — SQL à appliquer dans la console D1 du tableau de bord
-- Cloudflare, base « techboutique-db ».
--
-- Procédure (guidée avec Mpividy, aucun jeton API, aucun mot de passe
-- dans le chat) :
--   1. Cloudflare → Workers & Pages → D1 → techboutique-db → Console.
--   2. Coller tout le BLOC 1 ci-dessous, exécuter.
--   3. Coller ensuite la requête du BLOC 2 (vérification), exécuter :
--      elle doit lister exactement les 6 tables attendues.
--
-- Ce fichier reprend, dans l'ordre, drizzle/0000_zippy_night_thrasher.sql
-- (table records, qui porte le JSON « pilot ») puis
-- drizzle/0001_comptes_techboutique.sql (comptes natifs), sans les
-- marqueurs « --> statement-breakpoint » de Drizzle, et avec
-- IF NOT EXISTS partout : le bloc peut être ré-exécuté sans erreur si
-- une partie a déjà été appliquée (idempotence). Il ne crée aucune
-- donnée, aucun compte, aucun secret.

-- ============================================================
-- BLOC 1 — à coller et exécuter en premier
-- ============================================================

-- Migration 0000 : table records (JSON pilot)
CREATE TABLE IF NOT EXISTS `records` (
	`id` text PRIMARY KEY NOT NULL,
	`data` text NOT NULL,
	`rev` integer NOT NULL
);

-- Migration 0001 : comptes TECHBOUTIQUE natifs
-- Aucun secret en clair : mots de passe PBKDF2-SHA256, sessions et
-- jetons stockés en SHA-256.
CREATE TABLE IF NOT EXISTS `users` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`password_hash` text,
	`platform_role` text NOT NULL DEFAULT 'client',
	`status` text NOT NULL DEFAULT 'actif',
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS `users_email_unique` ON `users` (`email`);

CREATE TABLE IF NOT EXISTS `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL REFERENCES `users`(`id`),
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`ip` text,
	`user_agent` text
);

CREATE INDEX IF NOT EXISTS `sessions_user_idx` ON `sessions` (`user_id`);

CREATE TABLE IF NOT EXISTS `shop_memberships` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL REFERENCES `users`(`id`),
	`shop_id` text NOT NULL,
	`shop_name` text,
	`role` text NOT NULL,
	`status` text NOT NULL DEFAULT 'actif',
	`created_at` text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS `shop_memberships_user_shop_unique` ON `shop_memberships` (`user_id`, `shop_id`);

CREATE INDEX IF NOT EXISTS `shop_memberships_shop_idx` ON `shop_memberships` (`shop_id`);

CREATE TABLE IF NOT EXISTS `password_resets` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL REFERENCES `users`(`id`),
	`purpose` text NOT NULL DEFAULT 'reset',
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL
);

CREATE TABLE IF NOT EXISTS `login_attempts` (
	`key` text PRIMARY KEY NOT NULL,
	`fails` integer NOT NULL DEFAULT 0,
	`locks` integer NOT NULL DEFAULT 0,
	`locked_until` integer,
	`updated_at` text NOT NULL
);

-- ============================================================
-- BLOC 2 — vérification, à coller et exécuter après le BLOC 1
-- Résultat attendu : 6 lignes, dans cet ordre alphabétique :
--   login_attempts, password_resets, records, sessions,
--   shop_memberships, users
-- ============================================================

SELECT name FROM sqlite_master
WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
ORDER BY name;
