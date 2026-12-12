CREATE TABLE public.usdc_tsd_attempts (
  owner_address text PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now(),
  registered boolean NOT NULL DEFAULT false
);
ALTER TABLE public.usdc_tsd_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.usdc_tsd_attempts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.usdc_tsd_attempts TO service_role;
CREATE INDEX usdc_tsd_attempts_started_at_idx ON public.usdc_tsd_attempts (started_at);

CREATE OR REPLACE FUNCTION public.claim_usdc_tsd_attempt(p_owner text, p_step text, p_global integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  IF p_owner IS NULL OR length(p_owner) < 26 OR length(p_owner) > 41
     OR p_global IS NULL OR p_global < 1 OR p_step IS NULL OR p_step NOT IN ('nonce', 'register') THEN
    RETURN 'refused';
  END IF;
  -- One claim at a time, so the per-minute allowance cannot be overshot.
  PERFORM pg_advisory_xact_lock(hashtext('usdc_tsd_attempts'));
  IF p_step = 'register' THEN
    -- Allowed once, and only for an attempt this wallet started in the last five minutes.
    UPDATE public.usdc_tsd_attempts SET registered = true
      WHERE owner_address = p_owner AND registered = false AND started_at > now() - interval '5 minutes';
    GET DIAGNOSTICS n = ROW_COUNT;
    RETURN CASE WHEN n = 1 THEN 'ok' ELSE 'wait' END;
  END IF;
  IF EXISTS (SELECT 1 FROM public.usdc_tsd_attempts WHERE owner_address = p_owner AND started_at > now() - interval '1 minute') THEN
    RETURN 'wait';
  END IF;
  IF (SELECT count(*) FROM public.usdc_tsd_attempts WHERE started_at > now() - interval '1 minute') >= p_global THEN
    RETURN 'busy';
  END IF;
  INSERT INTO public.usdc_tsd_attempts (owner_address, started_at, registered) VALUES (p_owner, now(), false)
    ON CONFLICT (owner_address) DO UPDATE SET started_at = now(), registered = false;
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.claim_usdc_tsd_attempt(text, text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_usdc_tsd_attempt(text, text, integer) TO service_role;