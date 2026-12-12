# Research Career Portal setup / 云端配置

## GitHub Pages
Repository: FinneasY/research-career-portal. Open Settings → Pages, set Source to GitHub Actions (workflow provided). If Actions is unavailable, select Deploy from a branch → main → /(root); the app is static. No local server is required. Expected URL: https://finneasy.github.io/research-career-portal/.

## Supabase (one-time)
1. Create a free project at https://supabase.com/dashboard. Select an appropriate region. Do not enable paid services without consent.
2. In SQL Editor, paste and run supabase/schema.sql (safe to rerun). Verify portal_state has RLS enabled and the portal-materials bucket is private.
3. In Authentication → Users, create and confirm your own email/password user. Disable new signups in Authentication settings if this is a personal workspace. Do not share the password with ChatGPT.
4. Copy Project URL and publishable key (or legacy anon key) from project API settings. NEVER use service_role, secret key or a personal access token. Open Portal → Settings, paste URL and public key, connect, then sign in.
5. Repeat step 4 on other devices, with the same account. Alternatively edit config.js with only the public URL and publishable key for deployment-wide connection settings; the script is already included before app.js.
6. Enter your own search preferences privately: fields, exclusions, regions, types, duration, etc. No personal defaults are published. Suggested initial settings can be entered from your own requirements.
7. Test persistence: add an application, log out, sign in on a second device, confirm the same record. Test isolation with a temporary second user: they must see only their own blank workspace. Check anonymous REST access fails and storage is private. Remove test user after testing. Never test using real CVs until access control has passed.

## Backup
Settings → export JSON downloads private state; store securely. Import explicitly replaces current state, only after confirmation. Storage attachments are NOT included in JSON; download each separately, and back up via Supabase storage. Free-tier automatic backups are not assumed. Do not commit any backup. Concurrent changes cause a revision conflict; reload and reapply. No offline private data cache. Supabase may pause inactive free projects.

## Gmail / ChatGPT
No automatic Gmail API integration currently. Use real sent/reply email evidence, then record date and reference in the authenticated application editor. Do not mark drafts as submitted. Never upload private data to public GitHub. ChatGPT can produce a revision-checked proposed patch; Settings supports preview and explicit confirmation. See the integration guide. Direct private connector access requires separate user-authorized integration; do not share credentials. See chatgpt-integration.md.

## CI security checks
The workflow uses a disposable PostgreSQL instance with simulated Supabase auth claims and storage tables to verify actual database RLS, owner isolation, private bucket, and revision constraints. This does not replace live Supabase authentication, Storage API or cross-device tests. The production deployment also checks public HTTPS endpoints. The SQL fixture is for CI only, never run it on your hosted database.
