/**
 * Database structure (MySQL / MariaDB).
 *
 * Content is stored as JSON text inside `sections.data_*` and `settings.*` so that every
 * section type can have its own fields (defined in src/content/schemas.ts) without a new
 * table for each. Every editable thing keeps a DRAFT copy (what the admin edits) and a
 * PUBLISHED copy (what visitors see).
 */
import {
  mysqlTable, int, varchar, text, longtext, boolean, datetime, index, uniqueIndex,
} from "drizzle-orm/mysql-core";
import { sql } from "drizzle-orm";

const now = () => datetime("created_at", { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`);

/* ---------- Admin login ---------- */

export const adminUsers = mysqlTable("admin_users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 64 }).notNull(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  createdAt: now(),
  lastLoginAt: datetime("last_login_at", { mode: "date" }),
  passwordChangedAt: datetime("password_changed_at", { mode: "date" }),
}, (t) => [uniqueIndex("admin_users_username").on(t.username)]);

/** Login sessions. `id` is a SHA-256 hash of the cookie token, so a leaked DB can't be used to log in. */
export const sessions = mysqlTable("sessions", {
  id: varchar("id", { length: 64 }).primaryKey(),
  userId: int("user_id").notNull(),
  csrfToken: varchar("csrf_token", { length: 64 }).notNull(),
  expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
  createdAt: now(),
  ip: varchar("ip", { length: 64 }),
  userAgent: varchar("user_agent", { length: 255 }),
}, (t) => [index("sessions_user").on(t.userId)]);

/** Used to lock out brute-force login attempts. */
export const loginAttempts = mysqlTable("login_attempts", {
  id: int("id").autoincrement().primaryKey(),
  ip: varchar("ip", { length: 64 }).notNull(),
  username: varchar("username", { length: 64 }).notNull(),
  success: boolean("success").notNull(),
  createdAt: now(),
}, (t) => [index("login_attempts_ip").on(t.ip, t.createdAt), index("login_attempts_user").on(t.username, t.createdAt)]);

/* ---------- Content ---------- */

/** Site-wide content: branding, menu, footer, contact info, social links. JSON per key. */
export const settings = mysqlTable("settings", {
  key: varchar("key", { length: 64 }).primaryKey(),
  draft: longtext("draft").notNull(),
  published: longtext("published"),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`),
  publishedAt: datetime("published_at", { mode: "date" }),
});

export const pages = mysqlTable("pages", {
  id: int("id").autoincrement().primaryKey(),
  /** URL path without slashes: "" = home, "about", "portfolio/wpd-2017" */
  slug: varchar("slug", { length: 191 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  /** Which layout the page uses: home | standard | album */
  template: varchar("template", { length: 32 }).notNull().default("standard"),
  sortOrder: int("sort_order").notNull().default(0),
  metaDescription: text("meta_description"),
}, (t) => [uniqueIndex("pages_slug").on(t.slug)]);

export const sections = mysqlTable("sections", {
  id: int("id").autoincrement().primaryKey(),
  pageId: int("page_id").notNull(),
  /** Section type, e.g. "heroSlider", "teamGroup" (see src/content/schemas.ts) */
  type: varchar("type", { length: 64 }).notNull(),
  /** Admin-facing name, e.g. "Why join IPFQ" */
  label: varchar("label", { length: 255 }).notNull(),
  dataDraft: longtext("data_draft").notNull(),
  dataPublished: longtext("data_published"),
  visibleDraft: boolean("visible_draft").notNull().default(true),
  visiblePublished: boolean("visible_published").notNull().default(true),
  sortDraft: int("sort_draft").notNull().default(0),
  sortPublished: int("sort_published").notNull().default(0),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`),
  publishedAt: datetime("published_at", { mode: "date" }),
}, (t) => [index("sections_page").on(t.pageId)]);

/** Every image. Public: UPLOADS_DIR/images/<key>/<w>.webp (SVG: original.svg). Private master: UPLOADS_DIR/originals/<key>/. */
export const media = mysqlTable("media", {
  id: int("id").autoincrement().primaryKey(),
  /** Random folder name, e.g. "k3x9q2..." — also the safe public file name. */
  key: varchar("key", { length: 32 }).notNull(),
  originalName: varchar("original_name", { length: 255 }).notNull(),
  /** Stored original file name inside the key folder, e.g. "original.jpg" */
  originalFile: varchar("original_file", { length: 64 }).notNull(),
  mime: varchar("mime", { length: 64 }).notNull(),
  width: int("width").notNull(),
  height: int("height").notNull(),
  bytes: int("bytes").notNull(),
  alt: varchar("alt", { length: 500 }).notNull().default(""),
  /** JSON: [{ "w": 640, "file": "640.webp" }, ...] — empty for SVG */
  variants: text("variants").notNull(),
  createdAt: now(),
}, (t) => [uniqueIndex("media_key").on(t.key)]);

export const articles = mysqlTable("articles", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 191 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  category: varchar("category", { length: 100 }).notNull().default(""),
  excerpt: text("excerpt").notNull(),
  /** Article body as plain text; a blank line starts a new paragraph. */
  body: longtext("body").notNull(),
  coverMediaId: int("cover_media_id"),
  /** draft | published */
  status: varchar("status", { length: 16 }).notNull().default("draft"),
  publishedAt: datetime("published_at", { mode: "date" }),
  createdAt: now(),
  updatedAt: datetime("updated_at", { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (t) => [uniqueIndex("articles_slug").on(t.slug)]);

export const contactMessages = mysqlTable("contact_messages", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  email: varchar("email", { length: 254 }).notNull(),
  phone: varchar("phone", { length: 50 }).notNull().default(""),
  company: varchar("company", { length: 200 }).notNull().default(""),
  message: text("message").notNull(),
  ip: varchar("ip", { length: 64 }),
  createdAt: now(),
  readAt: datetime("read_at", { mode: "date" }),
  /** pending | sent | failed | not_configured */
  emailStatus: varchar("email_status", { length: 20 }).notNull().default("pending"),
  emailError: varchar("email_error", { length: 500 }),
}, (t) => [index("contact_messages_created").on(t.createdAt)]);

/** Non-content configuration that is not drafted, e.g. SMTP (password stored encrypted). */
export const config = mysqlTable("config", {
  key: varchar("key", { length: 64 }).primaryKey(),
  value: text("value").notNull(),
});
