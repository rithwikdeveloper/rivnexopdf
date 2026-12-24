-- Publish the built-in terms only for installations that still have no custom terms.
-- Existing administrator-edited terms are preserved.
UPDATE public.site_settings
SET value = jsonb_set(
  value,
  '{terms}',
  to_jsonb('Last updated: December 24, 2026

1. Acceptance of these terms

By accessing or using RIVNEXO PDF, you agree to these Terms of Use. If you do not agree, please do not use the service.

2. The service

RIVNEXO PDF provides browser-based tools for working with PDF files, including merging, splitting, compressing, converting, rotating, watermarking and related tasks. Features may change, be temporarily unavailable, or be discontinued at any time.

3. Your files and responsibility

Our tools are designed to process files in your browser. You are responsible for keeping your own backup copies, checking the output, and ensuring that you have the right to upload and process every file you use. Do not use the service to process unlawful, infringing, harmful, or confidential material unless you are authorized to do so.

4. Acceptable use

You may not misuse the service, interfere with its operation, attempt unauthorized access, introduce malicious code, abuse automated requests, or use it in a way that violates applicable law or the rights of others.

5. Intellectual property

You retain ownership of the files and content you process. RIVNEXO PDF and its original software, design, branding, and content remain protected by applicable intellectual-property laws. These terms do not transfer ownership of either your content or our materials.

6. No warranty

The service is provided on an “as is” and “as available” basis. To the extent permitted by law, we make no warranties that the service will be uninterrupted, error-free, secure, or suitable for a particular purpose. You should independently verify important results before relying on them.

7. Limitation of liability

To the extent permitted by law, RIVNEXO PDF is not liable for indirect, incidental, special, consequential, or loss-of-data damages arising from your use of, or inability to use, the service.

8. Changes and termination

We may update these terms or limit, suspend, or end access to the service when reasonably necessary. The updated terms will be published on this page, and continued use after an update means you accept the revised terms.

9. Contact

Questions about these terms can be sent through the contact details published on the RIVNEXO PDF website.'::text),
  true
)
WHERE key = 'site'
  AND (value->>'terms' IS NULL OR btrim(value->>'terms') = '');
