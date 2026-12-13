CREATE TABLE app.roadmaps (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL,
 locale text NOT NULL CHECK(locale IN ('en','am')), country text CHECK(country ~ '^[A-Z]{2}$'),
 state text NOT NULL DEFAULT 'draft' CHECK(state IN ('draft','in_review','published','archived')),
 draft jsonb NOT NULL, version integer NOT NULL DEFAULT 1, revision integer NOT NULL DEFAULT 0,
 published_revision_id uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX roadmaps_locale_state ON app.roadmaps(locale,state,updated_at DESC);
CREATE TABLE app.roadmap_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), roadmap_id uuid NOT NULL REFERENCES app.roadmaps(id),
 revision integer NOT NULL, document jsonb NOT NULL, published_at timestamptz NOT NULL DEFAULT now(),
 actor_id text REFERENCES public."user"(id) ON DELETE SET NULL, UNIQUE(roadmap_id,revision), UNIQUE(id,roadmap_id)
);
ALTER TABLE app.roadmaps ADD FOREIGN KEY(published_revision_id,id) REFERENCES app.roadmap_revisions(id,roadmap_id) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX roadmap_published_cycles ON app.roadmap_revisions USING gin((document->'cycleIds'));
CREATE TABLE app.roadmap_links (
 roadmap_id uuid NOT NULL REFERENCES app.roadmaps(id) ON DELETE CASCADE,
 cycle_id uuid NOT NULL REFERENCES app.scholarship_cycles(id) ON DELETE CASCADE,
 PRIMARY KEY(roadmap_id,cycle_id)
);
CREATE INDEX roadmap_links_cycle ON app.roadmap_links(cycle_id,roadmap_id);
CREATE TABLE app.roadmap_media (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), roadmap_id uuid NOT NULL REFERENCES app.roadmaps(id),
 title text NOT NULL, mime text NOT NULL CHECK(mime IN ('image/png','image/jpeg','application/pdf','video/mp4','video/webm')),
 provider text NOT NULL CHECK(provider IN ('aws_s3','cloudflare_r2')), bucket text NOT NULL, object_key text NOT NULL,
 size_bytes integer NOT NULL CHECK(size_bytes>0 AND size_bytes<=104857600),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','scanning','ready','rejected','deleted')),
 transcript text NOT NULL DEFAULT '', sha256 text, error text, uploaded_by text REFERENCES public."user"(id) ON DELETE SET NULL,
 expires_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX roadmap_media_owner ON app.roadmap_media(roadmap_id,status,created_at DESC);
CREATE TABLE app.application_roadmaps (
 application_id uuid PRIMARY KEY REFERENCES app.applications(id) ON DELETE CASCADE,
 roadmap_id uuid NOT NULL REFERENCES app.roadmaps(id), revision_id uuid NOT NULL,
 answers jsonb NOT NULL DEFAULT '{}', version integer NOT NULL DEFAULT 1,
 started_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(revision_id,roadmap_id) REFERENCES app.roadmap_revisions(id,roadmap_id)
);
CREATE INDEX application_roadmaps_revision ON app.application_roadmaps(revision_id);
CREATE TABLE app.roadmap_progress (
 application_id uuid NOT NULL REFERENCES app.application_roadmaps(application_id) ON DELETE CASCADE,
 step_id uuid NOT NULL, title text NOT NULL, status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','complete','skipped')),
 note text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(application_id,step_id)
);
CREATE TABLE app.roadmap_source_checks (
 roadmap_id uuid NOT NULL REFERENCES app.roadmaps(id) ON DELETE CASCADE, source_id uuid NOT NULL,
 url text NOT NULL, digest text, content text NOT NULL DEFAULT '', checked_at timestamptz,
 changed boolean NOT NULL DEFAULT false, error text, PRIMARY KEY(roadmap_id,source_id)
);
INSERT INTO app.permissions(code,area,label,description,delegable) VALUES
 ('roadmaps.read','Roadmaps','View roadmaps','Read drafts, media, sources and revision history.',true),
 ('roadmaps.edit','Roadmaps','Edit roadmaps','Create and edit roadmap instructions and applicability.',true),
 ('roadmaps.media.manage','Roadmaps','Manage roadmap media','Upload and remove roadmap images and videos.',true),
 ('roadmaps.publish','Roadmaps','Publish roadmaps','Review, publish and archive verified roadmaps.',true);
INSERT INTO app.permission_templates(code,name,description) VALUES
 ('roadmap_editor','Roadmap editor','Prepare roadmaps, source notes and teaching media.'),
 ('roadmap_publisher','Roadmap publisher','Review and publish roadmap content.');
INSERT INTO app.template_permissions(template_code,permission_code) VALUES
 ('roadmap_editor','staff.enter'),('roadmap_editor','roadmaps.read'),('roadmap_editor','roadmaps.edit'),('roadmap_editor','roadmaps.media.manage'),
 ('roadmap_publisher','staff.enter'),('roadmap_publisher','roadmaps.read'),('roadmap_publisher','roadmaps.publish');
INSERT INTO app.plan_features(plan_code,feature_code) VALUES('premium','application_roadmaps') ON CONFLICT DO NOTHING;
