CREATE TABLE public.bridge_pilot_wallets (
  owner_address text PRIMARY KEY,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bridge_pilot_wallets TO service_role;
ALTER TABLE public.bridge_pilot_wallets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.bridge_used_envelopes (
  sig text PRIMARY KEY,
  used_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.bridge_used_envelopes TO service_role;
ALTER TABLE public.bridge_used_envelopes ENABLE ROW LEVEL SECURITY;
CREATE INDEX bridge_used_envelopes_used_at_idx ON public.bridge_used_envelopes (used_at);