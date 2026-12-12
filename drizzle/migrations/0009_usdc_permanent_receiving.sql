CREATE TABLE public.usdc_receiving_addresses (
  owner_address text PRIMARY KEY,
  deposit_address text NOT NULL UNIQUE,
  rails text[] NOT NULL,
  min_usd double precision NOT NULL,
  max_usd double precision NOT NULL,
  fee_bps integer NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.usdc_receiving_addresses FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.usdc_receiving_addresses TO service_role;
GRANT UPDATE (enabled) ON public.usdc_receiving_addresses TO service_role;
ALTER TABLE public.usdc_receiving_addresses ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.prevent_usdc_receiving_repoint() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.owner_address IS DISTINCT FROM OLD.owner_address OR NEW.deposit_address IS DISTINCT FROM OLD.deposit_address OR NEW.rails IS DISTINCT FROM OLD.rails OR NEW.min_usd IS DISTINCT FROM OLD.min_usd OR NEW.max_usd IS DISTINCT FROM OLD.max_usd OR NEW.fee_bps IS DISTINCT FROM OLD.fee_bps OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Permanent USDC receiving details cannot be reassigned';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER usdc_receiving_no_repoint BEFORE UPDATE ON public.usdc_receiving_addresses FOR EACH ROW EXECUTE FUNCTION public.prevent_usdc_receiving_repoint();