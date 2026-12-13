ALTER TABLE app.roadmap_media ALTER COLUMN roadmap_id DROP NOT NULL;
ALTER TABLE app.roadmap_media ADD COLUMN guide_slug text, ADD COLUMN guide_locale text,
  ADD COLUMN source_kind text NOT NULL DEFAULT 'upload', ADD COLUMN youtube_id text;
ALTER TABLE app.roadmap_media ALTER COLUMN provider DROP NOT NULL;
ALTER TABLE app.roadmap_media ALTER COLUMN bucket DROP NOT NULL;
ALTER TABLE app.roadmap_media ALTER COLUMN object_key DROP NOT NULL;
ALTER TABLE app.roadmap_media DROP CONSTRAINT roadmap_media_mime_check;
ALTER TABLE app.roadmap_media DROP CONSTRAINT roadmap_media_size_bytes_check;
ALTER TABLE app.roadmap_media ADD CONSTRAINT teaching_media_scope CHECK (
 (roadmap_id IS NOT NULL AND guide_slug IS NULL AND guide_locale IS NULL) OR
 (roadmap_id IS NULL AND guide_slug IS NOT NULL AND guide_locale IN ('en','am')));
ALTER TABLE app.roadmap_media ADD CONSTRAINT teaching_media_source CHECK (
 (source_kind='upload' AND youtube_id IS NULL AND provider IS NOT NULL AND bucket IS NOT NULL AND object_key IS NOT NULL
  AND mime IN ('image/png','image/jpeg','application/pdf','video/mp4','video/webm') AND size_bytes>0 AND size_bytes<=104857600) OR
 (source_kind='youtube' AND youtube_id ~ '^[A-Za-z0-9_-]{11}$' AND youtube_id IS NOT NULL AND provider IS NULL AND bucket IS NULL
  AND object_key IS NULL AND mime='video/youtube' AND size_bytes=0 AND status IN ('ready','deleted')));
CREATE INDEX teaching_media_guides ON app.roadmap_media(guide_slug,guide_locale,status,created_at DESC) WHERE guide_slug IS NOT NULL;
ALTER TABLE app.guide_steps ADD COLUMN media jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(media)='array');
