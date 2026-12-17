CREATE TABLE public.spin_claims (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 phone text NOT NULL UNIQUE CHECK (phone ~ '^01[0125][0-9]{8}$'),
 device_hash text UNIQUE,
 name text NOT NULL,
 prize text CHECK (prize IN ('CBC free','10% off','15% off','150 EGP off')),
 wedge_index integer CHECK (wedge_index BETWEEN 0 AND 9),
 provider_token uuid,
 saved_at timestamptz,
 saving_until timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.spin_claims TO service_role;
ALTER TABLE public.spin_claims ENABLE ROW LEVEL SECURITY;
INSERT INTO public.spin_claims (id,phone,name,prize,wedge_index,saved_at,created_at)
SELECT DISTINCT ON (phone) id,phone,name,prize,
 CASE prize WHEN 'CBC free' THEN 0 WHEN '10% off' THEN 1 WHEN '15% off' THEN 2 WHEN '150 EGP off' THEN 3 END,
 created_at,created_at FROM public.entries ORDER BY phone,created_at,id;
CREATE FUNCTION public.acquire_spin_save(claim_id uuid, caller_device_hash text)
RETURNS boolean LANGUAGE sql SET search_path = public AS $$
 WITH acquired AS (
 UPDATE public.spin_claims SET saving_until = now() + interval '30 seconds'
 WHERE id = claim_id AND device_hash = caller_device_hash AND saved_at IS NULL
 AND (saving_until IS NULL OR saving_until < now())
 RETURNING id
 ) SELECT EXISTS (SELECT 1 FROM acquired);
$$;
REVOKE ALL ON FUNCTION public.acquire_spin_save(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_spin_save(uuid,text) TO service_role;