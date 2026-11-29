CREATE TABLE public.bridge_customers (
  owner_address text PRIMARY KEY,
  customer_id text NOT NULL UNIQUE,
  virtual_account_id text,
  destination_address text,
  destination_rail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bridge_customers TO service_role;
REVOKE ALL ON public.bridge_customers FROM anon, authenticated;
ALTER TABLE public.bridge_customers ENABLE ROW LEVEL SECURITY;