-- Publish the built-in Privacy Policy only for installations that still have no custom policy.
-- Existing administrator-edited privacy content is preserved.
UPDATE public.site_settings
SET value = jsonb_set(
  value,
  '{privacy}',
  to_jsonb('Last updated: December 24, 2026

1. Overview

RIVNEXO PDF respects your privacy. This policy explains what information may be handled when you use our website and browser-based PDF tools.

2. Files you process

Whenever a tool supports browser-based processing, your PDF files are handled on your device and are not uploaded to RIVNEXO PDF by that tool. You are responsible for reviewing the tool''s behavior, keeping backup copies, and avoiding files you are not authorized to process.

Some features or future services may require a file to be sent to a server. If that happens, we will describe the server-side processing in the relevant feature and handle the file only for the purpose of providing that feature.

3. Information we may collect

We may receive information you choose to provide, such as an email address when you contact support or create an account. We may also receive limited technical information needed to operate and protect the website, such as browser details, approximate usage information, error reports, and security logs.

4. How we use information

We use information to provide and maintain the website, respond to requests, improve reliability, prevent abuse, protect the service, and comply with legal obligations. We do not sell your personal information.

5. Cookies and third parties

The website may use essential storage or cookies for authentication, security, preferences, and service operation. We may rely on infrastructure providers for hosting, authentication, database, error reporting, or security services. Those providers may process information only as needed to provide their services and under their own terms and policies.

6. Retention and security

We keep information only for as long as reasonably necessary for the purposes described above, legal requirements, or legitimate security and operational needs. No online service can guarantee absolute security, so do not submit information unless you are comfortable doing so.

7. Your choices and rights

Depending on where you live, you may have rights to request access to, correction of, deletion of, or information about the personal data we hold about you. To make a request, use the contact details published on this website. We may need to verify your identity before completing a request.

8. Children

RIVNEXO PDF is not directed to children under the age required by applicable law. We do not knowingly collect personal information from children without appropriate authorization.

9. Changes to this policy

We may update this policy when our practices or legal obligations change. The updated policy will be published on this page, and the date above will show when it was last revised.

10. Contact

Questions about this privacy policy can be sent through the contact details published on the RIVNEXO PDF website.'::text),
  true
)
WHERE key = 'site'
  AND (value->>'privacy' IS NULL OR btrim(value->>'privacy') = '');
