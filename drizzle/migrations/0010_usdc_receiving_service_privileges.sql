REVOKE ALL ON public.usdc_receiving_addresses FROM service_role;
GRANT SELECT, INSERT ON public.usdc_receiving_addresses TO service_role;
GRANT UPDATE (enabled) ON public.usdc_receiving_addresses TO service_role;