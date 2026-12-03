CREATE TABLE public.offline_access_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  device_id text NOT NULL CHECK (device_id ~ '^[0-9a-f]{16}$'),
  code_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  redeemed_at timestamptz,
  revoked_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.offline_access_codes TO service_role;

ALTER TABLE public.offline_access_codes ENABLE ROW LEVEL SECURITY;

CREATE INDEX offline_access_codes_user_id_idx ON public.offline_access_codes(user_id);
CREATE INDEX offline_access_codes_device_id_idx ON public.offline_access_codes(device_id);