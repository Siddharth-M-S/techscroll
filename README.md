# TechScroll

A private link reader for friends. Read at the publisher, search by topic, like, save and copy a member-only link. Members can suggest public URLs. There are no original posts, uploads, comments or follows.

## Run locally

Use Node 24 and npm. From the extracted folder run

```sh
npm ci
npm run dev -- -H 127.0.0.1
```

Open http://127.0.0.1:3000. Without DATABASE_URL or NEXT_PUBLIC_SUPABASE_URL, development uses an in-memory PostgreSQL instance (PGlite) with the real migration and a single simulated identity. Restart to reset it. Demo mode is off on Vercel and in production. Never publish the dev server.

Sample cards point to existing resources. Older installs should apply supabase/migrations/002_dates.sql once. Known sample publication dates are shown in UTC and undated fixtures say Sample. Manual links show when they were shared. Titles, summaries, categories, confidence and illustrative Unsplash photos are demo fixtures. The production pipeline uses publisher metadata. The seed adds 20 cards and five inactive example sources in addition to the nine built-in sources.

## Set up a private deployment

1. Copy `.env.example` to `.env.local`. Run `openssl rand -hex 24` twice for independent INVITE_CODE and CRON_SECRET values. Share only the invite with trusted friends. Rotate it and redeploy to stop old invitations.
2. In [Supabase](https://supabase.com/dashboard) create a separate Free project. Save the database password. Open SQL Editor → New query, paste [001.sql](supabase/migrations/001.sql) and run once as postgres on the fresh project. Leave the database timezone at UTC.
3. From Connect and Settings → API Keys, set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (anon or publishable) and SUPABASE_SERVICE_ROLE_KEY (service_role or secret key). The admin key is only for server-side Auth. From Connect → Transaction pooler copy the Postgres URI for port 6543 to DATABASE_URL. URL-encode the password, include the provider's TLS settings and use the default postgres account. The server needs a transaction to bind the verified Auth identity and switch to the authenticated role. Never expose this URI. Disable the Data API in the dedicated project so raw REST requests cannot bypass the app's feed limits. Supabase Auth remains enabled.
4. Under Authentication → Providers enable email/password, disable Confirm email and disable public signup (Allow new users to sign up). The app checks the invite on the server and creates a confirmed user using admin.createUser, then adds a member row. If the username conflicts, the new Auth identity is removed. Existing users just sign in. Unverified email addresses do not establish identity. Choose a unique password. No outgoing email setup is required.
5. In [Google AI Studio](https://aistudio.google.com/apikey) select a project with Free tier, create an API key and set GEMINI_API_KEY. Use an available free text model in GEMINI_MODEL. Leave the key empty for keyword classification only. Titles and short descriptions may be sent to Google. Do not submit sensitive URLs or private content.
6. In [Google Cloud Console](https://console.cloud.google.com/) create or select a project, go to APIs & Services → Library → YouTube Data API v3 → Enable. Under Credentials create an API key, restrict it to YouTube Data API v3, then set YOUTUBE_API_KEY. If unavailable leave it blank. RSS still runs. Do not enable billing or start paid trials.
7. Restart the server. Click **Have an invite? Join now**, set a username, email and password and enter the code. Optional on an empty test project only, run `npm run seed` once. No demo accounts are added to hosted Auth.
8. Push the project root including .github to a private GitHub repository. Keep .env.local out of Git. Import it at [Vercel](https://vercel.com/new) with Hobby for personal use, Next.js and Node 24. Set all variables from step 1–6 for Production. Only the two NEXT_PUBLIC values are public. Deploy and set Supabase Authentication → URL configuration → Site URL to the final HTTPS origin. Redeploy after env changes. The production build uses Next.js 16 and React 19. Missing database, authentication, invite or cron configuration keeps the site in setup mode. API requests return HTTP 503 until configured.
9. In GitHub Settings → Secrets and variables → Actions add repository **variable** TECHSCROLL_URL (final HTTPS origin without trailing slash) and **secret** CRON_SECRET matching Vercel. Enable Actions for the default branch. Open Fetch tech feeds → Run workflow to populate the first cards. Check Vercel function logs for /api/ingest, and confirm new rows with the SQL below. Test sign-in in another browser and submit a public tech article before inviting the group.

```sql
select source_name,category,ai_confidence,title from items order by created_at desc limit 20;
select name,last_fetched_at from sources order by name;
```

## Schedules and quotas

Vercel Hobby permits one run per job daily. The included vercel.json runs /api/awake daily at 05:15 UTC and /api/ingest at 06:17 UTC. The included GitHub workflow covers the other eleven even hours. Both routes require the CRON_SECRET bearer token. Check Settings → Cron Jobs on Vercel and GitHub Actions history. Schedules are best effort and database activity cannot guarantee against provider pauses. Only if a plan already allows shorter intervals, disable the GitHub schedule and replace vercel.json with vercel.two-hour.json. Do not use that file on Hobby.

For a local configured test, in another terminal with the secret set run

```sh
curl --fail -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/awake
curl --fail -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/ingest
```

RSS is the primary source. Edit sources in Supabase for trusted RSS URLs, YouTube queries or channel:CHANNEL_ID. Set active to false to pause a source. A fetch failure for one feed does not discard other results. Only dated articles from the past seven days are eligible. YouTube uses up to two search requests daily across the app. Quota resets use UTC. Respect publisher terms, copyright, YouTube policies and hotlink permissions. Disable any sources you lack rights to use. External images load directly and can disclose viewer IP addresses to the source. No media is hosted or proxied here.

Each run reserves up to 50 new canonical URL hashes and processes batches of ten. Gemini is capped at 99 attempts per day across all members. Failed calls use the specified keyword rule, category Other and confidence 0.6 for matches. No automatic second opinion. Rejected or expired URLs retain only a hash and verdict. A worker interrupted after reservation may skip the item permanently. Unique URLs for the same story can still appear separately. Items are pruned after ingestion to 60 days by publication date and 2,000 newest insertions. Compact dedupe records accumulate separately. Monitor database size and egress.

Manual links allow HTTP(S) on default ports, public IPv4 only, at most three redirects, 5 seconds and 1 MB of HTML. Each hop uses a pinned DNS result. No cookies, browser rendering, login, Instagram APIs or scraping. Instagram previews use only publicly returned metadata. Login walls, network restrictions, blocked bots and missing metadata may prevent previews. Ten validated submissions per member per UTC day count even if rejected. Reading is limited to 100 page requests per member per UTC hour. Trending counts likes from the previous 48 hours and may change during pagination. Bookmarks are visible in the database to members under the requested RLS policy. The UI only lists the current member's bookmarks.

The target is ₹0 on free quotas. No billing setup is necessary for this code. At 100 members reading five 20-card pages daily, 1 KB per card would mean roughly 300 MB of card data per month before overhead. Actual usage, provider eligibility, function time, database traffic and included GitHub runner minutes vary. Thousands of active users are not guaranteed on these plans.

## Files and verification

- app/page.tsx, app/layout.tsx and app/style.css define the responsive reader.
- components/ contains the session form, navigation, reader, card and shadcn-style button.
- app/api/ contains session, feed, submit-link, ingest and awake handlers.
- lib/db.ts and lib/api.ts handle database access, validation errors and identity.
- lib/sources.ts, metadata.ts and classify.ts implement ingestion and caching.
- supabase/migrations/001.sql defines all tables, RLS, indexes and initial sources.
- scripts/ contains the seed and SQL, ingestion and browser checks.

Run `npm test` without external credentials, `npm run typecheck` and `npm run build`. To run browser checks use a fresh demo on port 3170 with `npm run dev -- -H 127.0.0.1 -p 3170` and in another terminal run `CHROME_PATH=/usr/bin/chromium npm run test:ui`. Adjust the executable path for your local Chromium. Screenshots go to /tmp. Tests use in-memory Postgres, synthetic API responses for Gemini and a fixture for the public page fetch. They do not prove cloud authentication or provider quotas.

If traffic grows, consider Cloudflare Workers with OpenNext for server routes. Static Pages alone cannot serve this app. Verify Postgres connectivity, Node DNS and HTTP compatibility, timeout and free compute limits first. Do not weaken link validation for a migration.

## Reading and embeds

Existing installations should run supabase/migrations/003_briefs.sql in the Supabase SQL editor before deploying this version. Fresh installations already include the column in 001.sql.

Tap a title or thumbnail to expand it, or use the action at the bottom of the card. The arrow opens the source directly. Gemini can return a summary and three to five points alongside classification. These use the publisher title and excerpt only and may contain errors. They are stored with the item. Old items are never reclassified. Insufficient material, malformed summaries and quota failures leave the excerpt available. Sample summaries are hand-written.

YouTube and Instagram frames load on demand from fixed provider domains. Opening a frame contacts the platform and can share browser information. Private accounts, disabled embeds, regional restrictions, browser privacy settings or provider login requirements may prevent playback. The original link stays available. The Instagram profile sample is a link to one public profile, with no automatic importing of posts.

## Direct Vercel release without GitHub

Use the Vercel CLI from the source folder. Run `vercel link` and choose the existing TechScroll project. Set the Production environment variables in Vercel. Run `vercel deploy --prod` after changing them. The deployment ignores local environment files. Never run the sample seed on the production database.

For two-hour refreshes without GitHub Actions, use Supabase Vault. Save the production HTTPS vercel.app origin without a trailing slash as techscroll_origin and the same random CRON_SECRET as techscroll_cron. Run supabase/schedule.sql in SQL Editor. Check Cron job history and Vercel logs. The schedule skips 06:17 UTC because Vercel handles that run. Use one supplemental scheduler only. The daily Vercel jobs work independently after database setup.

Before inviting anyone check the actual production URL. Confirm signup with an incorrect code fails, register one member, verify a fresh browser must sign in, trigger ingestion, then save one item and check it survives sign-out. If the invite is unknown, replace INVITE_CODE in Vercel and redeploy. Existing members remain registered.

## Current production configuration

The hosted app uses the signed Supabase Edge Function option. This replaces the direct DATABASE_URL and SUPABASE_SERVICE_ROLE_KEY settings in Vercel. Supabase provides both credentials to its own runtime. Keep the Data API disabled. Public Auth signup should be disabled in Supabase because the invite route uses admin.createUser. Auth identities without a matching public.users record have no feed access.

The function accepts Ed25519-signed application requests with a 90-second clock window. Feed and member requests also check the user token. Vercel validates the invite before signing registration. The server signs only specific application operations. Never expose EDGE_SIGNING_KEY. For a new installation generate your own Ed25519 pair, store the base64 PKCS8 DER private key as EDGE_SIGNING_KEY on Vercel and place the base64 SPKI DER public key in edge/public.key. Keep the private key out of Git.

Run npm ci and node scripts/build-edge.mjs after changing shared server logic. Deploy the generated .edge-bundle.mjs as index.ts of the Supabase function named techscroll, with gateway JWT verification disabled because the function verifies the request signature itself. Deploy Vercel with NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, EDGE_SIGNING_KEY, INVITE_CODE and CRON_SECRET. Test that unsigned function calls return 403 and unauthenticated feed requests are rejected.

For this configuration the optional GEMINI_API_KEY and GEMINI_MODEL belong in Supabase Edge Function secrets and YOUTUBE_API_KEY in Vercel Production. With no keys, RSS and keyword fallback remain available. Only future items are evaluated when adding Gemini.

The hosted scheduler uses a separate random 32-byte hexadecimal techscroll_cron token in Supabase Vault, independent of CRON_SECRET. Vercel stores only its SHA-256 hex digest in SCHEDULE_TOKEN_SHA256 for /api/ingest. Use supabase/schedule.sql once after setting the Vault secrets. GitHub scheduling stays off unless TECHSCROLL_URL is set. Leave it unset with the Supabase scheduler.

## Live-feed staging check

The member Home → Latest view checks on foreground return, reconnect, and
every 90 seconds while visible. It preserves the current cards and scroll
position until the reader taps **New updates**. “Last checked” is the browser's
last successful check, not a publisher-ingestion timestamp. The feed stays private.

The production schedule is unchanged. The optional
`supabase/schedule-fast.staging.sql` is a staging-only two-minute scheduler
experiment; do not apply it to production without validating job execution,
source policies and quotas (roughly 720 calls/day), and measuring publisher
timestamp to visible card. Reapply `supabase/schedule.sql` to roll it back.
Supabase Cron records the queued HTTP call; check the HTTP response and actual
article write separately. No priority alert is inferred from unverified headlines.

Run `npm run test:qa` for request deadlines, bounded RSS retry behavior and the
staging schedule stub. `scripts/entry-auth-qa.mjs` runs at port 3171 against a
production-shaped **local** app and browser-intercepted synthetic Auth, member,
and feed responses. Use only the `qa-auth.invalid` origin and dummy values for
the required auth/bridge variables for that test. Never use production secrets.
