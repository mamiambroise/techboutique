import {sqliteTable,text,integer,uniqueIndex,index} from 'drizzle-orm/sqlite-core';
export const records=sqliteTable('records',{id:text('id').primaryKey(),data:text('data').notNull(),rev:integer('rev').notNull()});
// Comptes TECHBOUTIQUE natifs (drizzle/0001_comptes_techboutique.sql).
export const users=sqliteTable('users',{
 id:text('id').primaryKey(),email:text('email').notNull(),name:text('name').notNull(),
 phone:text('phone'),passwordHash:text('password_hash'),
 platformRole:text('platform_role').notNull().default('client'),
 status:text('status').notNull().default('actif'),
 createdAt:text('created_at').notNull(),updatedAt:text('updated_at').notNull(),
},t=>[uniqueIndex('users_email_unique').on(t.email)]);
export const sessions=sqliteTable('sessions',{
 tokenHash:text('token_hash').primaryKey(),
 userId:text('user_id').notNull().references(()=>users.id),
 createdAt:text('created_at').notNull(),expiresAt:text('expires_at').notNull(),
 ip:text('ip'),userAgent:text('user_agent'),
},t=>[index('sessions_user_idx').on(t.userId)]);
export const shopMemberships=sqliteTable('shop_memberships',{
 id:text('id').primaryKey(),
 userId:text('user_id').notNull().references(()=>users.id),
 shopId:text('shop_id').notNull(),shopName:text('shop_name'),
 role:text('role').notNull(),status:text('status').notNull().default('actif'),
 createdAt:text('created_at').notNull(),
},t=>[uniqueIndex('shop_memberships_user_shop_unique').on(t.userId,t.shopId),index('shop_memberships_shop_idx').on(t.shopId)]);
export const passwordResets=sqliteTable('password_resets',{
 tokenHash:text('token_hash').primaryKey(),
 userId:text('user_id').notNull().references(()=>users.id),
 purpose:text('purpose').notNull().default('reset'),
 createdAt:text('created_at').notNull(),expiresAt:text('expires_at').notNull(),
});
export const loginAttempts=sqliteTable('login_attempts',{
 key:text('key').primaryKey(),fails:integer('fails').notNull().default(0),
 locks:integer('locks').notNull().default(0),lockedUntil:integer('locked_until'),
 updatedAt:text('updated_at').notNull(),
});
