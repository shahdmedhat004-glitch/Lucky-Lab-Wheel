CREATE TABLE public.spins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  phone TEXT NOT NULL CHECK (char_length(phone) BETWEEN 5 AND 30),
  prize TEXT NOT NULL CHECK (prize IN ('CBC free','10% off','15% off','150 EGP off')),
  wedge_index INT NOT NULL CHECK (wedge_index BETWEEN 0 AND 9),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.spins TO service_role;
ALTER TABLE public.spins ENABLE ROW LEVEL SECURITY;