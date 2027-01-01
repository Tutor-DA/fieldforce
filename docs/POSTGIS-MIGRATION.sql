-- Production design, NOT applied. Deployment review and migration tooling required.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE tenant(id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, name text NOT NULL, retention_days int NOT NULL DEFAULT 30 CHECK(retention_days BETWEEN 7 AND 365));
CREATE TABLE app_user(id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES tenant(id), team_id uuid NOT NULL, phone text NOT NULL, role text NOT NULL CHECK(role IN ('admin','manager','executive')), active boolean NOT NULL DEFAULT true, UNIQUE(tenant_id,phone), UNIQUE(tenant_id,id));
CREATE TABLE work_shift(id uuid PRIMARY KEY, tenant_id uuid NOT NULL, user_id uuid NOT NULL, starts_at timestamptz NOT NULL, expires_at timestamptz NOT NULL, ends_at timestamptz, consent_version text NOT NULL, FOREIGN KEY(tenant_id,user_id) REFERENCES app_user(tenant_id,id), UNIQUE(tenant_id,id), CHECK(expires_at>starts_at), CHECK(ends_at IS NULL OR (ends_at>=starts_at AND ends_at<=expires_at)));
CREATE UNIQUE INDEX one_open_per_employee ON work_shift(user_id) WHERE ends_at IS NULL;
CREATE TABLE location_point(event_id uuid PRIMARY KEY,tenant_id uuid NOT NULL,shift_id uuid NOT NULL,observed_at timestamptz NOT NULL,ingested_at timestamptz NOT NULL DEFAULT now(),position geography(Point,4326) NOT NULL,accuracy_m double precision NOT NULL CHECK(accuracy_m BETWEEN 0.1 AND 5000),FOREIGN KEY(tenant_id,shift_id) REFERENCES work_shift(tenant_id,id));
CREATE INDEX points_shift_timestamp ON location_point(tenant_id,shift_id,observed_at);
CREATE INDEX point_spatial ON location_point USING gist(position);
-- Use a restricted database role which cannot bypass RLS. Transaction SET LOCAL app.tenant_id after server-side auth. Add manager/team constraints in API and separate RLS policy review.
ALTER TABLE app_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_user FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_user_scope ON app_user USING (tenant_id = nullif(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true),'')::uuid);
ALTER TABLE work_shift ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_shift FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_shift_scope ON work_shift USING (tenant_id = nullif(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true),'')::uuid);
ALTER TABLE location_point ENABLE ROW LEVEL SECURITY;
ALTER TABLE location_point FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_point_scope ON location_point USING (tenant_id = nullif(current_setting('app.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true),'')::uuid);
-- Extend equivalent tenant-aware foreign keys and RLS for customers, product catalogue, visits, orders,
-- delivery, role scopes, consent, token/session, access audit and billing before deploying.
