CREATE TABLE orders (
 id TEXT PRIMARY KEY, account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
 tier TEXT NOT NULL, status TEXT NOT NULL, stripe_session_ref TEXT UNIQUE, stripe_payment_ref TEXT UNIQUE,
 amount_subtotal INTEGER NOT NULL, amount_tax INTEGER, amount_total INTEGER, currency TEXT NOT NULL,
 created_at INTEGER NOT NULL, paid_at INTEGER, refunded_at INTEGER
);
CREATE INDEX orders_account ON orders(account_id, status);
CREATE UNIQUE INDEX orders_pending ON orders(account_id) WHERE status = 'pending';
CREATE TABLE plans (
 order_id TEXT PRIMARY KEY REFERENCES orders(id), account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 tier TEXT NOT NULL CHECK(tier IN ('maker','maker-annual','studio','studio-annual')),
 starts_at INTEGER NOT NULL, ends_at INTEGER NOT NULL, revoked_at INTEGER
);
CREATE INDEX plans_account ON plans(account_id, ends_at);
CREATE TABLE payment_events (event_id TEXT PRIMARY KEY, received_at INTEGER NOT NULL);
CREATE INDEX payment_events_age ON payment_events(received_at);
CREATE TABLE batch_usage (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 quota_month TEXT NOT NULL, used INTEGER NOT NULL CHECK(used >= 0), PRIMARY KEY(account_id, quota_month)
);
CREATE TABLE batch_authorizations (
 account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 request_id TEXT NOT NULL, quota_month TEXT NOT NULL, tracks INTEGER NOT NULL,
 versions_per_track INTEGER NOT NULL, units INTEGER NOT NULL, remaining_after_grant INTEGER NOT NULL,
 created_at INTEGER NOT NULL, PRIMARY KEY(account_id, request_id)
);
CREATE INDEX batch_authorizations_age ON batch_authorizations(created_at);
CREATE TRIGGER meter_batch AFTER INSERT ON batch_authorizations
BEGIN
 INSERT INTO batch_usage(account_id, quota_month, used) VALUES(NEW.account_id, NEW.quota_month, NEW.units)
 ON CONFLICT(account_id, quota_month) DO UPDATE SET used = used + NEW.units;
END;
CREATE INDEX buyer_credentials_account ON buyer_credentials(account_id);
CREATE INDEX buyer_credentials_expiry ON buyer_credentials(expires_at);
