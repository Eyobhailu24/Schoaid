ALTER TABLE app.outbox_jobs ADD COLUMN last_error text;
ALTER TABLE app.outbox_jobs ADD COLUMN last_attempt_at timestamptz;
CREATE TABLE app.worker_heartbeats (
  id text PRIMARY KEY,
  seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app.automation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  job_id uuid REFERENCES app.outbox_jobs(id) ON DELETE SET NULL,
  status text NOT NULL CHECK(status IN ('running','completed','failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  error text
);
CREATE INDEX automation_runs_kind_time ON app.automation_runs(kind,started_at DESC);
CREATE INDEX automation_runs_job ON app.automation_runs(job_id,started_at DESC);
CREATE INDEX help_index_jobs_revision ON app.outbox_jobs((payload->>'revisionId')) WHERE kind='help_index';
INSERT INTO app.permissions(code,area,label,description,delegable) VALUES
 ('knowledge.read','Knowledge','Read knowledge status','Inspect article indexing and test retrieval.',true),
 ('knowledge.manage','Knowledge','Manage knowledge indexing','Reindex published help and configure the assistant.',true),
 ('automation.read','Automation','Read automation status','Inspect worker health, tasks and job history.',true),
 ('automation.manage','Automation','Manage automation','Retry eligible jobs and request discovery scans.',true);
