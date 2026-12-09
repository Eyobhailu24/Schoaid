CREATE TABLE app.platform_guidance (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 seed_key text,
 locale text NOT NULL CHECK(locale IN ('en','am')),
 title text NOT NULL,
 body text NOT NULL,
 keywords text NOT NULL DEFAULT '',
 destination text NOT NULL DEFAULT 'help',
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','published','archived')),
 revision integer NOT NULL DEFAULT 0,
 version integer NOT NULL DEFAULT 1,
 published jsonb,
 published_at timestamptz,
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(seed_key,locale)
);
CREATE INDEX platform_guidance_search ON app.platform_guidance USING gin(to_tsvector('simple',COALESCE(published->>'title','')||' '||COALESCE(published->>'body','')||' '||COALESCE(published->>'keywords','')));
CREATE INDEX platform_guidance_locale ON app.platform_guidance(locale,state);
