CREATE TABLE IF NOT EXISTS staff_login_limits (
  account_key text PRIMARY KEY,
  window_end bigint NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0)
);
CREATE INDEX IF NOT EXISTS staff_login_limits_expiry ON staff_login_limits (window_end);

ALTER TABLE staff_login_limits ENABLE ROW LEVEL SECURITY;
