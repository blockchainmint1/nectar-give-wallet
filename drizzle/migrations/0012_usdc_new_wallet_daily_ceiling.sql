CREATE TABLE public.usdc_registration_slots (
  day date NOT NULL,
  owner_address text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, owner_address)
);
ALTER TABLE public.usdc_registration_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.usdc_registration_slots FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.usdc_registration_slots TO service_role;
CREATE INDEX usdc_registration_slots_created_at_idx ON public.usdc_registration_slots (created_at);

CREATE OR REPLACE FUNCTION public.claim_usdc_registration_slot(p_owner text, p_daily integer, p_minute integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d date := (now() AT TIME ZONE 'utc')::date;
BEGIN
  IF p_owner IS NULL OR length(p_owner) < 26 OR length(p_owner) > 41
     OR p_daily IS NULL OR p_daily < 1 OR p_minute IS NULL OR p_minute < 1 THEN
    RETURN 'refused';
  END IF;
  -- One claim at a time, so two wallets cannot both take the last place.
  PERFORM pg_advisory_xact_lock(hashtext('usdc_registration_slots'));
  IF EXISTS (SELECT 1 FROM public.usdc_registration_slots WHERE day = d AND owner_address = p_owner) THEN
    RETURN 'ok';
  END IF;
  IF (SELECT count(*) FROM public.usdc_registration_slots WHERE day = d) >= p_daily THEN
    RETURN 'day_full';
  END IF;
  IF (SELECT count(*) FROM public.usdc_registration_slots WHERE created_at > now() - interval '1 minute') >= p_minute THEN
    RETURN 'busy';
  END IF;
  INSERT INTO public.usdc_registration_slots (day, owner_address) VALUES (d, p_owner);
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.claim_usdc_registration_slot(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_usdc_registration_slot(text, integer, integer) TO service_role;