CREATE TABLE app.mobile_releases (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 platform text NOT NULL CHECK(platform IN ('android','ios')),
 distribution text NOT NULL CHECK(distribution IN ('direct','store')),
 version text NOT NULL CHECK(version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
 build_id uuid NOT NULL, commit_sha text NOT NULL CHECK(commit_sha ~ '^[a-f0-9]{40}$'),
 format text NOT NULL CHECK(format IN ('apk','aab','ipa')),
 provider text NOT NULL CHECK(provider IN ('aws_s3','cloudflare_r2')),
 bucket text NOT NULL, object_key text NOT NULL,
 size_bytes bigint NOT NULL CHECK(size_bytes>0),
 sha256 text NOT NULL CHECK(sha256 ~ '^[a-f0-9]{64}$'),
 install_url text, published boolean NOT NULL DEFAULT false,
 published_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(platform,distribution,version,sha256),
 CHECK((platform='android' AND distribution='direct' AND format='apk') OR (platform='android' AND distribution='store' AND format='aab') OR (platform='ios' AND distribution='store' AND format='ipa'))
);
CREATE INDEX mobile_release_latest ON app.mobile_releases(platform,distribution,published_at DESC) WHERE published;
