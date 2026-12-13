BEGIN;
ALTER TABLE app.telegram_flows ADD COLUMN native_link boolean NOT NULL DEFAULT false;
COMMIT;
