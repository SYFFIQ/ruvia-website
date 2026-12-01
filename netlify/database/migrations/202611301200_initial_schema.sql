-- Ruvia store schema (Netlify Database, Postgres).
--
-- Each table keeps the columns the store looks up, joins and reports on, plus `doc`:
-- the whole record as Ruvia Admin edits it, including nested lists such as order
-- items, order timelines and stock adjustments. The API (netlify/functions/api)
-- writes the columns and `doc` together from one record, so they always agree.
--
-- `version` goes up by one on every write. The admin sends back the version it
-- last saw, so two people can't silently overwrite each other's changes.
--
-- Netlify applies this file on deploy. `npm run dev` applies it to the local
-- database (see vite.config.ts). Never edit it once deployed: add a new file.

CREATE TABLE categories (
  id          text PRIMARY KEY,
  name        text NOT NULL,
  slug        text NOT NULL UNIQUE,
  sort_order  integer NOT NULL DEFAULT 0,
  doc         jsonb NOT NULL,
  version     integer NOT NULL DEFAULT 1,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id          text PRIMARY KEY,
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  category_id text NOT NULL REFERENCES categories (id),
  price       numeric(10, 2) NOT NULL CHECK (price >= 0),
  sale_price  numeric(10, 2) CHECK (sale_price >= 0),
  sku         text,
  status      text NOT NULL CHECK (status IN ('Draft', 'Active', 'Archived')),
  doc         jsonb NOT NULL,
  version     integer NOT NULL DEFAULT 1,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON products (category_id);

CREATE TABLE inventory (
  product_id    text PRIMARY KEY REFERENCES products (id) ON DELETE CASCADE,
  on_hand       integer NOT NULL,
  reorder_level integer NOT NULL DEFAULT 0,
  doc           jsonb NOT NULL,
  version       integer NOT NULL DEFAULT 1,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE customers (
  id             text PRIMARY KEY,
  email          text NOT NULL,
  name           text NOT NULL,
  phone          text NOT NULL DEFAULT '',
  status         text NOT NULL CHECK (status IN ('Active', 'Blocked', 'Anonymised')),
  rewards_points integer NOT NULL DEFAULT 0,
  -- Null for a guest who has ordered but not made an account. Never sent to the browser.
  password_hash  text,
  doc            jsonb NOT NULL,
  version        integer NOT NULL DEFAULT 1,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX customers_email_key ON customers (lower(email));

CREATE TABLE orders (
  id                text PRIMARY KEY,
  customer_id       text REFERENCES customers (id) ON DELETE SET NULL,
  subtotal          numeric(10, 2) NOT NULL,
  discount          numeric(10, 2) NOT NULL DEFAULT 0,
  shipping          numeric(10, 2) NOT NULL DEFAULT 0,
  total             numeric(10, 2) NOT NULL,
  voucher_code      text,
  payment_status    text NOT NULL CHECK (payment_status IN ('Unpaid', 'Paid', 'Refunded')),
  fulfilment_status text NOT NULL CHECK (fulfilment_status IN ('Pending', 'Paid', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Return requested', 'Returned')),
  source            text NOT NULL CHECK (source IN ('sample', 'shop', 'admin')),
  -- Lets a guest open their own order confirmation. Never shown in the admin.
  access_token      text,
  doc               jsonb NOT NULL,
  version           integer NOT NULL DEFAULT 1,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_customer_idx ON orders (customer_id);
CREATE INDEX orders_created_idx ON orders (created_at DESC);

CREATE TABLE payments (
  id           text PRIMARY KEY,
  order_id     text NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  provider     text NOT NULL CHECK (provider IN ('stripe', 'sandbox')),
  -- Stripe Checkout Session id (cs_test_...).
  provider_ref text UNIQUE,
  method       text NOT NULL,
  amount       numeric(10, 2) NOT NULL,
  currency     text NOT NULL DEFAULT 'MYR',
  status       text NOT NULL CHECK (status IN ('pending', 'paid', 'failed', 'cancelled')),
  detail       text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_order_idx ON payments (order_id);

CREATE TABLE reviews (
  id          text PRIMARY KEY,
  product_id  text NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  customer_id text NOT NULL REFERENCES customers (id) ON DELETE CASCADE,
  rating      smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  status      text NOT NULL CHECK (status IN ('Pending', 'Approved', 'Hidden')),
  doc         jsonb NOT NULL,
  version     integer NOT NULL DEFAULT 1,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_product_idx ON reviews (product_id);

CREATE TABLE vouchers (
  id          text PRIMARY KEY,
  code        text NOT NULL UNIQUE,
  type        text NOT NULL CHECK (type IN ('Percent', 'Fixed', 'Free shipping')),
  value       numeric(10, 2) NOT NULL DEFAULT 0,
  min_spend   numeric(10, 2) NOT NULL DEFAULT 0,
  starts_at   timestamptz NOT NULL,
  ends_at     timestamptz NOT NULL,
  usage_limit integer NOT NULL DEFAULT 0,
  used        integer NOT NULL DEFAULT 0,
  applies_to  text NOT NULL DEFAULT 'all',
  active      boolean NOT NULL DEFAULT true,
  doc         jsonb NOT NULL,
  version     integer NOT NULL DEFAULT 1,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lucky_draws (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  status     text NOT NULL CHECK (status IN ('Draft', 'Scheduled', 'Running', 'Ended')),
  published  boolean NOT NULL DEFAULT false,
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz NOT NULL,
  doc        jsonb NOT NULL,
  version    integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE content_items (
  id         text PRIMARY KEY,
  type       text NOT NULL CHECK (type IN ('banner', 'recipe', 'faq')),
  title      text NOT NULL,
  status     text NOT NULL CHECK (status IN ('Draft', 'Published', 'Unpublished')),
  doc        jsonb NOT NULL,
  version    integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staff_users (
  id            text PRIMARY KEY,
  email         text NOT NULL,
  name          text NOT NULL,
  role          text NOT NULL CHECK (role IN ('super', 'product', 'marketing', 'support')),
  status        text NOT NULL CHECK (status IN ('Active', 'Invited', 'Deactivated')),
  -- Never sent to the browser.
  password_hash text,
  last_sign_in  timestamptz,
  doc           jsonb NOT NULL,
  version       integer NOT NULL DEFAULT 1,
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX staff_users_email_key ON staff_users (lower(email));

CREATE TABLE activity_log (
  id        text PRIMARY KEY,
  user_id   text NOT NULL,
  action    text NOT NULL,
  entity    text NOT NULL,
  entity_id text NOT NULL,
  summary   text NOT NULL,
  at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX activity_log_at_idx ON activity_log (at DESC);

-- One row: the store settings (delivery fees, contact details).
CREATE TABLE settings (
  id         text PRIMARY KEY DEFAULT 'store' CHECK (id = 'store'),
  doc        jsonb NOT NULL,
  version    integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Housekeeping: whether the starting data is in, and the session-signing secret
-- when SESSION_SECRET isn't set.
CREATE TABLE app_meta (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
