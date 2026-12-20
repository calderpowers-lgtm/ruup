# Deploying RUUP?

## Local persistent mode

This is the default. No external services are required.

1. Copy `.env.example` to `.env.local`.
2. Set `RUUP_SESSION_SECRET` and `RUUP_CRON_SECRET`.
3. Run `npm install && npm run build && npm start`.
4. Persist the `data/` directory. It holds SQLite and uploaded photos.

Schedule cleanup:

```bash
curl -X POST "$NEXT_PUBLIC_APP_URL/api/cron/cleanup" \
  -H "Authorization: Bearer $RUUP_CRON_SECRET"
```

The Node process also runs cleanup every minute.

## Supabase mode

1. Create a Supabase project.
2. Run `supabase/migrations/001_init.sql`, `supabase/migrations/002_cleanup.sql`, and `supabase/migrations/003_dance_floor.sql`.
3. Confirm the private `ruup-photos` storage bucket exists.
4. Set:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server only)
5. Keep privileged keys off the client. The browser never receives the service role key.
6. Point a cron job at `/api/cron/cleanup` or call `expire_ruup_night()`.

RLS is enabled on every RUUP? table. Direct browser reads of private rows are denied. Discovery uses `nearby_profiles`, which returns public fields only and is executable by the service role. Exact coordinates, date of birth, and private transgender identity never leave the server.

## Verification providers

Live selfie verification needs one of:

- `PERSONA_API_KEY`
- `VERIFF_API_KEY`
- `STRIPE_IDENTITY_SECRET`
- `AWS_REKOGNITION_ENABLED`

Until a provider adapter is fully wired with those credentials, production verification stays unconfigured and users cannot receive a verified badge from a checkbox or photo upload. Development simulation is available only when `NODE_ENV` is not `production`.

## Production clock

Dev clock overrides, verification simulation, and other development controls are ignored and rejected when `NODE_ENV=production`.

## Report retention

`ruup_reports` is separate from nightly conversations. Default retention is 90 days (`RUUP_REPORT_RETENTION_DAYS`). After that window, expired report rows can be deleted by cleanup.
