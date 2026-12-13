-- A draft can change a URL while students still use the published source.
ALTER TABLE app.roadmap_source_checks DROP CONSTRAINT roadmap_source_checks_pkey;
ALTER TABLE app.roadmap_source_checks ADD PRIMARY KEY(roadmap_id,source_id,url);
