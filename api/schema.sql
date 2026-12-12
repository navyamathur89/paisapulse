-- PaisaPulse database: signed-in users only. Guests never touch it.
-- No email, name, account number or UPI ID is stored anywhere. Every user table
-- cascade-deletes from users, so DELETE /me removes everything in one statement.

CREATE TABLE IF NOT EXISTS users (
    id          BIGSERIAL PRIMARY KEY,
    google_sub  TEXT NOT NULL UNIQUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS transactions (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    txn_hash    TEXT NOT NULL,
    date        DATE NOT NULL,
    time        TEXT NOT NULL DEFAULT '',
    payee       TEXT NOT NULL,
    merchant    TEXT NOT NULL,
    direction   TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
    amount      NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    narration   TEXT NOT NULL DEFAULT '',
    source_app  TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, txn_hash)
);
CREATE INDEX IF NOT EXISTS transactions_user_date ON transactions (user_id, date);

CREATE TABLE IF NOT EXISTS category_overrides (
    user_id   BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    merchant  TEXT NOT NULL,
    category  TEXT NOT NULL,
    PRIMARY KEY (user_id, merchant)
);

CREATE TABLE IF NOT EXISTS budgets (
    user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category       TEXT NOT NULL,
    monthly_limit  INTEGER NOT NULL CHECK (monthly_limit > 0),
    PRIMARY KEY (user_id, category)
);
