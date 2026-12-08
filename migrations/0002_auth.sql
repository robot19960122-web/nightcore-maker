CREATE TABLE accounts (id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, email TEXT NOT NULL, stripe_customer_ref TEXT UNIQUE, created_at INTEGER NOT NULL);
CREATE TABLE oauth_challenges (state_hash TEXT PRIMARY KEY, browser_binding_hash TEXT NOT NULL, verifier TEXT NOT NULL, nonce TEXT NOT NULL, next_path TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX oauth_expiry ON oauth_challenges(expires_at);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL);
CREATE INDEX sessions_account ON sessions(account_id);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE buyer_credentials (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), expires_at INTEGER NOT NULL);
CREATE TABLE auth_rate (bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX auth_rate_expiry ON auth_rate(expires_at);
