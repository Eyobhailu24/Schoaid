BEGIN;
ALTER TABLE app.telegram_flows ADD COLUMN native_session_id text REFERENCES public.session(id) ON DELETE CASCADE;
COMMIT;
