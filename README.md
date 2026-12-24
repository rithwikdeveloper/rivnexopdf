# Rivnexo PDF

PROJECT: RIVNEXO PDF — COMPLETE ADMIN PANEL AND AUTHENTICATION



IMPORTANT: Extend my EXISTING RIVNEXO PDF project. Inspect the existing source code, authentication, database, and working PDF tools before making changes. Do not create a duplicate project or break existing functionality.



BUSINESS RULES

- Every PDF tool is free for every registered user.

- No payments, subscriptions, premium plans, billing, credits, paywalls, or paid APIs.

- Every user must log in before accessing PDF tools.

- Preserve the existing PDF functionality and mobile-responsive design.

- Prefer free-tier-compatible services and browser-side PDF processing.



1. ADMIN URLS

Create these routes:

- /admin/login — separate admin login page.

- /admin — protected admin dashboard.

- /admin/users — user management.

- /admin/website — website content editor.

- /admin/tools — PDF tool management.

- /admin/settings — site settings.

- /admin/faqs — FAQ management.

- /admin/activity — administrative audit log.



Use the actual published domain automatically. Do not invent or promise a production URL before deployment.



2. ADMIN USERNAME AND PASSWORD

I want a dedicated admin login using a username and password, separate from the ordinary user login.



Implement a secure initial administrator setup:

- If the backend supports username/password authentication, use it securely.

- Otherwise, use a supported server-side username-to-admin-account lookup that authenticates the administrator through the configured identity provider.

- Do not assume Supabase or Google OAuth automatically supports arbitrary usernames.

- Create an authorized administrator role that is assigned only through a trusted backend setup process.

- Provide a secure first-admin setup procedure using protected backend configuration, a one-time setup flow, or a server-side administrative command supported by the chosen platform.

- Never hardcode credentials in source code, frontend JavaScript, public environment variables, or a public database table.

- Never invent a default username or password and claim it already works.

- Never expose passwords, password hashes, tokens, or authentication secrets.

- If setup requires manual action, show me the exact dashboard settings and steps.



Add secure logout, session expiry, password changes or reset, login rate limiting where supported, and generic failed-login messages. Avoid account enumeration.



3. ADMIN DASHBOARD

Create a polished dashboard with:

- Total registered users, based on real backend data.

- Available and disabled PDF tools.

- Actual tool usage statistics where collected lawfully.

- Service status and recent administrative activity.

- Navigation to every admin management page.

- Responsive desktop and mobile layouts.

- Loading, empty, error, and success states.



Never invent statistics or display fake successful operations.



4. WEBSITE CONTENT EDITOR

Allow authorized administrators to manage:

- Website name and logo.

- Brand colors and theme.

- Homepage headings and descriptions.

- Navigation labels and tool ordering.

- Footer text and links.

- About page content.

- Contact and help information.

- FAQ questions and answers.

- Privacy policy and terms content.



Persist edits in the existing backend and reflect them on the published website. Include edit, preview, save, cancel, and validation controls. Sanitize user-generated content before rendering it.



5. PDF TOOL MANAGEMENT

List every existing PDF tool. Let administrators:

- Enable or disable tools.

- Change tool display names and descriptions.

- Change homepage ordering and categories.

- View basic usage counts when available.

- Display a maintenance message for disabled tools.



Enforce disabled-tool restrictions on any relevant backend operations, not just by hiding buttons. Do not mark unfinished tools as operational.



6. USER MANAGEMENT

Create a secure table showing authorized account metadata such as:

- User ID.

- Display name.

- Email address where necessary and permitted.

- Account creation date.

- Account status.



Allow administrators to suspend and restore user accounts through verified backend operations. Require confirmation for consequential actions.



Never show user passwords, password hashes, OAuth tokens, private documents, or private authentication secrets. Never allow ordinary users to grant themselves admin access. Avoid collecting unnecessary personal data.



7. WEBSITE SETTINGS

Provide controls for supported settings:

- Site branding.

- Maintenance mode.

- Homepage announcements.

- Support contact information.

- Feature availability.

- Privacy and FAQ content.



Validate all settings and persist them securely. Clearly show when a setting cannot be implemented without additional backend configuration.



8. SECURITY REQUIREMENTS

- Reuse the existing Lovable Cloud or Supabase backend if configured.

- Verify administrator identity and role on every protected backend operation.

- Apply row-level security to user-owned database records.

- Protect sensitive mutations using verified server-side authorization.

- Deny access by default if authentication or role verification fails.

- Do not trust frontend route guards as the only protection.

- Do not expose service-role keys or secret credentials in browser code.

- Do not allow users to modify their own roles through profile updates.

- Ensure a regular user receives an access-denied response when attempting direct admin API calls.

- Record important admin actions in an audit log, including actor, timestamp, action, and result, without recording passwords, tokens, or document contents.

- Require confirmation before destructive actions.

- Do not create a public endpoint that grants the first admin role without proper protection.



9. REGULAR USER AUTHENTICATION

Preserve or implement:

- Email and password registration and login.

- Google login with proper provider configuration.

- Password reset.

- Logout and account profile.

- Redirect to login when a logged-out visitor tries to access protected tools.



A normal user must not gain admin permissions by editing a URL, browser storage, requests, or profile data.



10. FREE PDF TOOLKIT

Preserve all working tools, including Merge PDF, Split PDF, Compress PDF, Image to PDF, PDF to Image, Rotate PDF, Delete Pages, PDF Viewer, Watermark, Page Numbers, and other existing functional tools.



All tools remain free for all registered users. Do not add billing, subscriptions, credits, premium features, or paywalls.



Prefer browser-based processing and do not store original uploaded documents by default. Explain limitations for advanced conversion or OCR when free libraries cannot reliably support them.



11. TESTING

After implementation, verify:

- Admin login succeeds only for the configured administrator.

- Incorrect credentials are rejected.

- Normal users cannot access /admin or protected admin operations.

- Direct API requests without administrator authorization are denied.

- Admin changes persist after refresh.

- Website edits appear on the public site.

- Tool enable/disable settings work.

- User suspension and restoration work.

- Logout ends the administrator session.

- Existing user login and PDF tools continue to function.

- The interface works on Android and desktop.

- No fake data, fake success messages, broken routes, or exposed secrets remain.



12. DELIVERY AND INSTRUCTIONS

First inspect the current project and identify the existing backend and authentication approach. Then implement the admin panel in stages without destroying existing functionality.



After implementation, tell me:

1. The exact admin login URL path.

2. How to securely create the first administrator.

3. Where to set the administrator username and password.

4. How to open the dashboard after login.

5. Which backend/provider settings I must configure manually.

6. What security tests were performed.

7. Any features that remain incomplete.



Do not claim the administrator account exists until it has actually been created and verified. Do not print the configured password in public application pages or commit it to source control. Keep the project free for users and do not add any payment functionality.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c8deb1fc-0502-400e-96e3-fe840cc3378b).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
