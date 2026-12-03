-- Schema RushTix (dipakai mode naive dan safe).
-- Constraint UNIQUE (concert_id, user_id) hanya ditambahkan di mode safe (lihat constraints-safe.sql).
DROP TABLE IF EXISTS orders, users, ticket_categories, concerts CASCADE;

CREATE TABLE concerts (
  id            SERIAL PRIMARY KEY,
  name          TEXT        NOT NULL,
  venue         TEXT        NOT NULL,
  starts_at     TIMESTAMPTZ NOT NULL,
  sale_opens_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE ticket_categories (
  id         SERIAL PRIMARY KEY,
  concert_id INTEGER NOT NULL REFERENCES concerts(id),
  name       TEXT    NOT NULL,
  price      INTEGER NOT NULL,
  quota      INTEGER NOT NULL CHECK (quota >= 0),
  sold       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE users (
  id    SERIAL PRIMARY KEY,
  name  TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE
);

CREATE TABLE orders (
  id          BIGSERIAL PRIMARY KEY,
  user_id     INTEGER     NOT NULL REFERENCES users(id),
  concert_id  INTEGER     NOT NULL REFERENCES concerts(id),
  category_id INTEGER     NOT NULL REFERENCES ticket_categories(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX orders_concert_user_idx ON orders (concert_id, user_id);
