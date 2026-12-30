-- Comptes TECHBOUTIQUE natifs (étape 1 de la phase serveur).
-- Tables séparées du JSON "pilot" : users, sessions, shop_memberships,
-- password_resets, login_attempts. Aucun secret en clair : mots de passe
-- PBKDF2-SHA256, sessions et jetons stockés en SHA-256.
CREATE TABLE `users` (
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
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL REFERENCES `users`(`id`),
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	`ip` text,
	`user_agent` text
);
--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);
--> statement-breakpoint
CREATE TABLE `shop_memberships` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL REFERENCES `users`(`id`),
	`shop_id` text NOT NULL,
	`shop_name` text,
	`role` text NOT NULL,
	`status` text NOT NULL DEFAULT 'actif',
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shop_memberships_user_shop_unique` ON `shop_memberships` (`user_id`, `shop_id`);
--> statement-breakpoint
CREATE INDEX `shop_memberships_shop_idx` ON `shop_memberships` (`shop_id`);
--> statement-breakpoint
CREATE TABLE `password_resets` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL REFERENCES `users`(`id`),
	`purpose` text NOT NULL DEFAULT 'reset',
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `login_attempts` (
	`key` text PRIMARY KEY NOT NULL,
	`fails` integer NOT NULL DEFAULT 0,
	`locks` integer NOT NULL DEFAULT 0,
	`locked_until` integer,
	`updated_at` text NOT NULL
);
