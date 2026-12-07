ALTER TABLE app.scholarship_cycles
    ADD COLUMN opens_on date,
    ADD COLUMN explicitly_closed boolean NOT NULL DEFAULT false;

CREATE INDEX published_cycle_lookup
    ON app.scholarship_cycles (scholarship_id, published_at DESC, id DESC)
    WHERE state = 'published';
