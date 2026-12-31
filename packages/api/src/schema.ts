// wafi-react-api - Drizzle schema
// Multi-tenant from day one. tenant_id on every table.

import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  index,
  uniqueIndex,
  pgEnum
} from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// ============================================================================
// Enums
// ============================================================================

export const scopeTypeEnum = pgEnum('scope_type', ['dns', 'ip', 'edge'])
export const scopeNameEnum = pgEnum('scope_name', ['site-web-prod', 'api-gateway', 'lab-dmz', 'workstations-vrf'])
export const ruleTypeEnum = pgEnum('rule_type', ['rpz', 'cidr', 'doh', 'dot', 'geoip'])
export const ruleActionEnum = pgEnum('rule_action', ['nxdomain', 'drop', 'challenge', 'lockdown'])
export const deploymentStatusEnum = pgEnum('deployment_status', ['draft', 'plan_fige', 'canary', 'active', 'rolled_back'])
export const allowlistSourceEnum = pgEnum('allowlist_source', ['git', 'api'])
export const allowlistTypeEnum = pgEnum('allowlist_type', ['domain', 'cidr', 'exact'])
export const edgeModeEnum = pgEnum('edge_mode', ['observe', 'challenge', 'lockdown'])
export const userRoleEnum = pgEnum('user_role', ['viewer', 'operator', 'approver', 'admin'])
export const auditActionEnum = pgEnum('audit_action', [
  'create_policy', 'update_policy', 'delete_policy',
  'create_revision', 'deploy_canary', 'promote_global', 'rollback',
  'create_allowlist', 'update_allowlist', 'delete_allowlist',
  'create_api_key', 'revoke_api_key', 'rotate_signing_key',
  'webauthn_verify', 'webauthn_register'
])

// ============================================================================
// Tables
// ============================================================================

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 100 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
})

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  email: varchar('email', { length: 255 }).notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  role: userRoleEnum('role').notNull().default('viewer'),
  passwordHash: text('password_hash'),
  webauthnCredentials: jsonb('webauthn_credentials').$type<Array<{
    id: string
    publicKey: string
    counter: number
    transports?: string[]
  }>>().default([]).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  emailIdx: uniqueIndex('users_email_tenant_idx').on(table.email, table.tenantId)
}))

export const policies = pgTable('policies', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 200 }).notNull(),
  ttlSec: integer('ttl_sec').notNull().default(3600),
  status: deploymentStatusEnum('status').notNull().default('draft'),
  currentRevisionId: uuid('current_revision_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  tenantIdx: index('policies_tenant_idx').on(table.tenantId)
}))

export const scopes = pgTable('scopes', {
  id: uuid('id').primaryKey().defaultRandom(),
  policyId: uuid('policy_id').notNull().references(() => policies.id, { onDelete: 'cascade' }),
  name: scopeNameEnum('name').notNull(),
  type: scopeTypeEnum('type').notNull(),
  targets: text('targets').array().notNull(),
  metadata: jsonb('metadata'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  policyIdx: index('scopes_policy_idx').on(table.policyId)
}))

export const rules = pgTable('rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  policyId: uuid('policy_id').notNull().references(() => policies.id, { onDelete: 'cascade' }),
  type: ruleTypeEnum('type').notNull(),
  value: text('value').notNull(),
  action: ruleActionEnum('action').notNull(),
  severity: varchar('severity', { length: 10 }).notNull(), // low, medium, high, critical
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  policyIdx: index('rules_policy_idx').on(table.policyId)
}))

export const allowlistEntries = pgTable('allowlist_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  type: allowlistTypeEnum('type').notNull(),
  value: text('value').notNull(),
  reason: varchar('reason', { length: 500 }).notNull(),
  source: allowlistSourceEnum('source').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  tenantIdx: index('allowlist_tenant_idx').on(table.tenantId),
  valueIdx: index('allowlist_value_idx').on(table.value)
}))

export const revisions = pgTable('revisions', {
  id: uuid('id').primaryKey().defaultRandom(),
  policyId: uuid('policy_id').notNull().references(() => policies.id, { onDelete: 'cascade' }),
  rulesHash: varchar('rules_hash', { length: 64 }).notNull(),
  scopesHash: varchar('scopes_hash', { length: 64 }).notNull(),
  allowlistHash: varchar('allowlist_hash', { length: 64 }).notNull(),
  manifestJws: text('manifest_jws').notNull(),
  status: deploymentStatusEnum('status').notNull().default('draft'),
  deployedAt: timestamp('deployed_at', { withTimezone: true }),
  rolledBackAt: timestamp('rolled_back_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  policyIdx: index('revisions_policy_idx').on(table.policyId),
  statusIdx: index('revisions_status_idx').on(table.status)
}))

export const manifests = pgTable('manifests', {
  id: uuid('id').primaryKey().defaultRandom(),
  revisionId: uuid('revision_id').notNull().references(() => revisions.id, { onDelete: 'cascade' }),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  scopes: text('scopes').array().notNull(),
  rulesHash: varchar('rules_hash', { length: 64 }).notNull(),
  issuedAt: timestamp('issued_at', { withTimezone: true }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  nonce: varchar('nonce', { length: 64 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  revisionIdx: uniqueIndex('manifests_revision_idx').on(table.revisionId),
  tenantIdx: index('manifests_tenant_idx').on(table.tenantId)
}))

export const auditEntries = pgTable('audit_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  revisionId: uuid('revision_id').references(() => revisions.id, { onDelete: 'set null' }),
  actorId: uuid('actor_id').notNull().references(() => users.id, { onDelete: 'restrict' }),
  actorRole: userRoleEnum('actor_role').notNull(),
  action: auditActionEnum('action').notNull(),
  diff: jsonb('diff'),
  metadata: jsonb('metadata'),
  timestamp: timestamp('timestamp', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  tenantIdx: index('audit_tenant_idx').on(table.tenantId),
  revisionIdx: index('audit_revision_idx').on(table.revisionId),
  actorIdx: index('audit_actor_idx').on(table.actorId),
  timestampIdx: index('audit_timestamp_idx').on(table.timestamp)
}))

export const apiKeys = pgTable('api_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 100 }).notNull(),
  prefix: varchar('prefix', { length: 24 }).notNull(),
  keyHash: varchar('key_hash', { length: 64 }).notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true })
}, (table) => ({
  tenantIdx: index('api_keys_tenant_idx').on(table.tenantId),
  hashIdx: uniqueIndex('api_keys_hash_idx').on(table.keyHash)
}))

export const webauthnChallenges = pgTable('webauthn_challenges', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  type: varchar('type', { length: 20 }).notNull(),
  challenge: text('challenge').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
}, (table) => ({
  userIdx: index('webauthn_challenges_user_idx').on(table.userId)
}))

export const signingKeys = pgTable('signing_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  kid: varchar('kid', { length: 64 }).notNull().unique(),
  publicKey: text('public_key').notNull(), // Base64 encoded
  privateKey: text('private_key').notNull(), // Base64 encoded (encrypted at rest in production)
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  isActive: boolean('is_active').notNull().default(true)
}, (table) => ({
  kidIdx: uniqueIndex('signing_keys_kid_idx').on(table.kid)
}))

// ============================================================================
// Relations
// ============================================================================

export const tenantsRelations = relations(tenants, ({ many }) => ({
  users: many(users),
  policies: many(policies),
  allowlistEntries: many(allowlistEntries),
  manifests: many(manifests),
  auditEntries: many(auditEntries)
}))

export const usersRelations = relations(users, ({ one, many }) => ({
  tenant: one(tenants, { fields: [users.tenantId], references: [tenants.id] }),
  auditEntries: many(auditEntries)
}))

export const policiesRelations = relations(policies, ({ one, many }) => ({
  tenant: one(tenants, { fields: [policies.tenantId], references: [tenants.id] }),
  scopes: many(scopes),
  rules: many(rules),
  revisions: many(revisions),
  currentRevision: one(revisions, { fields: [policies.currentRevisionId], references: [revisions.id] })
}))

export const scopesRelations = relations(scopes, ({ one }) => ({
  policy: one(policies, { fields: [scopes.policyId], references: [policies.id] })
}))

export const rulesRelations = relations(rules, ({ one }) => ({
  policy: one(policies, { fields: [rules.policyId], references: [policies.id] })
}))

export const allowlistEntriesRelations = relations(allowlistEntries, ({ one }) => ({
  tenant: one(tenants, { fields: [allowlistEntries.tenantId], references: [tenants.id] })
}))

export const revisionsRelations = relations(revisions, ({ one, many }) => ({
  policy: one(policies, { fields: [revisions.policyId], references: [policies.id] }),
  manifest: one(manifests, { fields: [revisions.id], references: [manifests.revisionId] })
}))

export const manifestsRelations = relations(manifests, ({ one }) => ({
  revision: one(revisions, { fields: [manifests.revisionId], references: [revisions.id] }),
  tenant: one(tenants, { fields: [manifests.tenantId], references: [tenants.id] })
}))

export const auditEntriesRelations = relations(auditEntries, ({ one }) => ({
  tenant: one(tenants, { fields: [auditEntries.tenantId], references: [tenants.id] }),
  revision: one(revisions, { fields: [auditEntries.revisionId], references: [revisions.id] }),
  actor: one(users, { fields: [auditEntries.actorId], references: [users.id] })
}))

export const signingKeysRelations = relations(signingKeys, ({}) => ({}))

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  tenant: one(tenants, { fields: [apiKeys.tenantId], references: [tenants.id] })
}))

// ============================================================================
// Type exports
// ============================================================================

export type Tenant = typeof tenants.$inferSelect
export type NewTenant = typeof tenants.$inferInsert

export type User = typeof users.$inferSelect
export type NewUser = typeof users.$inferInsert

export type Policy = typeof policies.$inferSelect
export type NewPolicy = typeof policies.$inferInsert

export type Scope = typeof scopes.$inferSelect
export type NewScope = typeof scopes.$inferInsert

export type Rule = typeof rules.$inferSelect
export type NewRule = typeof rules.$inferInsert

export type AllowlistEntry = typeof allowlistEntries.$inferSelect
export type NewAllowlistEntry = typeof allowlistEntries.$inferInsert

export type Revision = typeof revisions.$inferSelect
export type NewRevision = typeof revisions.$inferInsert

export type Manifest = typeof manifests.$inferSelect
export type NewManifest = typeof manifests.$inferInsert

export type AuditEntry = typeof auditEntries.$inferSelect
export type NewAuditEntry = typeof auditEntries.$inferInsert

export type SigningKey = typeof signingKeys.$inferSelect
export type NewSigningKey = typeof signingKeys.$inferInsert

export type ApiKey = typeof apiKeys.$inferSelect
export type NewApiKey = typeof apiKeys.$inferInsert

export type WebAuthnChallenge = typeof webauthnChallenges.$inferSelect
export type NewWebAuthnChallenge = typeof webauthnChallenges.$inferInsert