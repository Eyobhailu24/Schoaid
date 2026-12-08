CREATE TABLE app.user_controls (
  user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  status text NOT NULL CHECK(status IN ('active','suspended','deleted')) DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX user_name_sort ON public."user"(name,id);
CREATE INDEX user_created_sort ON public."user"("createdAt",id);
INSERT INTO app.permissions(code,area,label,description,delegable) VALUES
 ('users.manage','Accounts','Manage users','Create and update accounts, suspend access, revoke sessions and close accounts.',true),
 ('reviews.manage','Reviews','Manage review requests','Reassign requests and edit or remove review feedback.',true)
ON CONFLICT(code) DO NOTHING;
