ALTER TABLE public.usdc_receiving_addresses
  ADD COLUMN checked_at timestamptz,
  ADD COLUMN check_failed_at timestamptz;

CREATE OR REPLACE FUNCTION public.prevent_usdc_receiving_repoint() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.owner_address IS DISTINCT FROM OLD.owner_address OR NEW.deposit_address IS DISTINCT FROM OLD.deposit_address OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Permanent USDC receiving details cannot be reassigned';
  END IF;
  RETURN NEW;
END;
$$;

GRANT UPDATE (rails, min_usd, max_usd, fee_bps, checked_at, check_failed_at) ON public.usdc_receiving_addresses TO service_role;