# Cloudflare staging

This folder contains the Cloudflare Workers runtime and D1 schema for the Greener Events Garden staging site.

## Deploy

From this folder, run:

```sh
npx wrangler deploy
npx wrangler secret put SETUP_TOKEN
```

Set `SETUP_TOKEN` to the one-time setup value configured on the staging Worker. Never commit that value.

The Worker serves the existing public and admin frontend files embedded in `worker.js`, uses D1 for website content, admin sessions and enquiries, and currently returns a clear unavailable response for media uploads until R2 is enabled on the Cloudflare account.

## Staging routes

- Public website: `/`
- Admin login: `/admin`
- One-time administrator setup: `/admin/setup`
- Health check: `/health`

The setup route is available only while the `admin_users` table has no administrator. Once the first admin is created, setup is permanently closed for this staging database.
