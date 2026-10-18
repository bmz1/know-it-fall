-- Better Auth's tables, generated with its own migration compiler (better-auth 1.7.10, email + password).

create table "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null);

create table "session" ("id" text not null primary key, "expiresAt" date not null, "token" text not null unique, "createdAt" date not null, "updatedAt" date not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);

create table "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date not null, "updatedAt" date not null);

create table "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" date not null, "createdAt" date not null, "updatedAt" date not null);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");

-- Authored content. Live game state never touches D1.
CREATE TABLE question_set (
  id          TEXT PRIMARY KEY,
  owner_id    TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE INDEX question_set_by_owner ON question_set(owner_id, updated_at);

CREATE TABLE category (
  id        TEXT PRIMARY KEY,
  set_id    TEXT NOT NULL REFERENCES question_set(id) ON DELETE CASCADE,
  name      TEXT NOT NULL,
  position  INTEGER NOT NULL
);

CREATE INDEX category_by_set ON category(set_id, position);

CREATE TABLE question (
  id           TEXT PRIMARY KEY,
  set_id       TEXT NOT NULL REFERENCES question_set(id) ON DELETE CASCADE,
  category_id  TEXT REFERENCES category(id) ON DELETE CASCADE, -- NULL = race pool
  pool         TEXT NOT NULL CHECK (pool IN ('main', 'race')),
  kind         TEXT NOT NULL CHECK (kind IN ('mc', 'tf', 'number')),
  prompt       TEXT NOT NULL,
  payload      TEXT NOT NULL, -- JSON, decoded with Effect Schema per kind
  position     INTEGER NOT NULL,
  CHECK ((pool = 'race') = (category_id IS NULL)),
  CHECK (pool = 'main' OR kind = 'mc')
);

CREATE INDEX question_by_set ON question(set_id, pool);
