ALTER TABLE app.telegram_flows ADD COLUMN native_challenge text;
CREATE INDEX telegram_flows_expiration_idx ON app.telegram_flows(expires_at);
