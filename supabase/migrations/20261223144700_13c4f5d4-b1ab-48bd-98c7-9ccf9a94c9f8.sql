DROP POLICY IF EXISTS "public read settings" ON public.site_settings;
CREATE POLICY "public read site settings" ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (key = 'site');