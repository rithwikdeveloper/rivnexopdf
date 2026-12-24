-- Publish the built-in About content only for installations that still have no custom About text.
-- Existing administrator-edited content is preserved.
UPDATE public.site_settings
SET value = jsonb_set(
  value,
  '{about}',
  to_jsonb('RIVNEXO PDF provides simple, free tools for everyday PDF tasks.

Our tools help you merge, split, compress, convert, rotate, watermark and organize PDF files directly in your browser. The interface is designed to be clear and practical, so you can finish common document tasks without complicated software.

Whenever possible, processing happens in your browser. This means your files can stay on your device while you work. You are always responsible for reviewing the output and keeping backup copies of important documents.

RIVNEXO PDF is built for students, professionals, small businesses and anyone who needs a straightforward way to work with PDFs.

For questions or feedback, please use the contact details published on this website.'::text),
  true
)
WHERE key = 'site'
  AND (value->>'about' IS NULL OR btrim(value->>'about') = '');
