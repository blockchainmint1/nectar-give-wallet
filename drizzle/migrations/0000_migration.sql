INSERT INTO public.organizations (id, slug, name, txc_property_id, minter_wallet_address, status, is_featured)
VALUES ('4774aa4d-ccd8-42eb-aa06-db50dfcbe6eb', 'nectargive', 'NectarGIVE', 37, 'TbMELaDs18ANkWuF21iCWt7xYdmWx7GS9S', 'active', true)
ON CONFLICT (id) DO NOTHING;