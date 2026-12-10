-- 1. Create access_tokens table with website_type ('business' | 'portfolio')
CREATE TABLE IF NOT EXISTS public.access_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  token_code TEXT UNIQUE NOT NULL,
  website_type TEXT NOT NULL DEFAULT 'business',
  client_note TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  is_used BOOLEAN DEFAULT FALSE,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure column exists if table was already created earlier
ALTER TABLE public.access_tokens
  ADD COLUMN IF NOT EXISTS website_type TEXT NOT NULL DEFAULT 'business';

-- 2. Create website_submissions table with website_type
CREATE TABLE IF NOT EXISTS public.website_submissions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  token_code TEXT NOT NULL,
  website_type TEXT NOT NULL DEFAULT 'business',
  business_name TEXT NOT NULL,
  business_category TEXT NOT NULL,
  logo_option TEXT NOT NULL,
  logo_data TEXT,
  business_email TEXT,
  business_phone TEXT,
  bkash_details TEXT,
  nagad_details TEXT,
  delivery_inside_dhaka NUMERIC DEFAULT 0,
  delivery_outside_dhaka NUMERIC DEFAULT 0,
  recommended_data JSONB DEFAULT '{}'::jsonb,
  good_to_provide_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.website_submissions
  ADD COLUMN IF NOT EXISTS website_type TEXT NOT NULL DEFAULT 'business';

-- 3. Enable Row Level Security & Allow REST API Operations
ALTER TABLE public.access_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anon full access on access_tokens" ON public.access_tokens;
CREATE POLICY "Allow anon full access on access_tokens"
  ON public.access_tokens FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow anon full access on website_submissions" ON public.website_submissions;
CREATE POLICY "Allow anon full access on website_submissions"
  ON public.website_submissions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 4. Grant permissions & force PostgREST schema reload
GRANT ALL ON TABLE public.access_tokens TO anon, authenticated;
GRANT ALL ON TABLE public.website_submissions TO anon, authenticated;
NOTIFY pgrst, 'reload schema';

-- 5. Insert starter tokens for both Business Website and Portfolio Website
INSERT INTO public.access_tokens (token_code, website_type, client_note)
VALUES
  ('SRA-START-2026', 'business', 'Starter Business Website Token'),
  ('SRA-PORT-2026', 'portfolio', 'Starter Portfolio Website Token')
ON CONFLICT (token_code) DO NOTHING;
