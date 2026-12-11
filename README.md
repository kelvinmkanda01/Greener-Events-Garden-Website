# Greener Events Garden

Backend and content-management foundation for the Greener Events Garden website.

## Project shape

One domain will serve two areas:
- Public customer website.
- Protected administrator interface at `/admin`.

The administrator is a single configured owner. There is no public registration or multi-tenant account system.

## Technology

- TypeScript + Node.js 22
- Fastify HTTP API
- PostgreSQL
- Cloudflare R2 for owner-supplied media
- Render for backend hosting
- Cloudflare for DNS, CDN and edge security

No logos, photos, stock imagery or AI-generated images are included in this repository. Image fields remain empty until the owner uploads approved assets.

## Phase 1 backend features

- Validated environment configuration.
- Ordered and tracked PostgreSQL migrations.
- Single-administrator Argon2id authentication.
- Hashed, revocable admin sessions in HttpOnly cookies.
- Same-origin checks on state-changing admin requests.
- Public endpoint exposes published content only.
- Admin draft content with optimistic version checks.
- Explicit publish operation, separate from saving drafts.
- Typed and validated content document for homepage, about, events, services, gallery, venue, contact, social links, footer and legal policies.
- Optional Cloudflare R2 direct image upload, verification, listing and safe deletion.
- Media deletion is blocked while an image is referenced by draft or published content.
- Health endpoint and automated unit tests.

## Engineering principles

See `docs/engineering-principles.md`. The API contract is documented in `docs/phase-1-api.md`.

## Local development

1. Use Node.js 22 or later.
2. Copy `.env.example` to `.env`.
3. Configure a PostgreSQL database and set `DATABASE_URL`.
4. Generate the administrator password hash in an interactive terminal:

   ```bash
   npm run hash-password
   ```

   Put the resulting hash in `ADMIN_PASSWORD_HASH`. Use a password with at least 14 characters.
5. Install dependencies and run:

   ```bash
   npm install
   npm test
   npm run typecheck
   npm run build
   npm run dev
   ```

The API listens on `PORT` (default `3000`).

## Required environment variables

- `APP_ORIGIN`: the exact website origin, without a path.
- `DATABASE_URL`: PostgreSQL connection string.
- `ADMIN_EMAIL`: the one administrator's email address.
- `ADMIN_PASSWORD_HASH`: Argon2id password hash.

`DATABASE_SSL=true` when required by the database provider.

Cloudflare R2 is optional during backend development. Either configure all five R2 values in `.env.example` or leave all five empty. Never expose R2 credentials in browser code.

## Enquiries

The public enquiry form offers two visitor-controlled options. **WhatsApp:** it opens the venue's WhatsApp chat with the enquiry pre-filled; the visitor reviews it and presses Send. **Email:** it opens the visitor's default email application with the venue email address, subject and enquiry pre-filled; the visitor reviews it and presses Send. Neither option silently submits the enquiry to the server, and the website does not store enquiries in PostgreSQL. Configure the venue WhatsApp number in international format (country code plus number; digits only recommended) and the venue email address in the published contact details. Until those details are configured, the relevant option explains that the contact detail is unavailable.
When a visitor chooses WhatsApp or email, the frontend first records the enquiry through `POST /api/public/enquiries`, then opens the selected external app with the message pre-filled. The admin can review records at `GET /api/admin/enquiries` and update their status with `PATCH /api/admin/enquiries/:id`. Recording confirms that the visitor initiated the handoff, not that they pressed Send in WhatsApp or email.

## API

Public:
- `GET /health`
- `GET /api/public/content`

Administrator:
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/session`
- `GET /api/admin/content`
- `PUT /api/admin/content`
- `POST /api/admin/content/publish`
- `GET /api/admin/media`
- `POST /api/admin/media/upload-url`
- `POST /api/admin/media/complete`
- `DELETE /api/admin/media/:id`

All admin endpoints except login require a valid session. Mutating requests also require a same-origin `Origin` header. See `docs/phase-1-api.md` for request behaviour and version-conflict handling.

## Cloudflare R2 browser upload CORS

When R2 is configured, set the bucket's CORS policy to allow the exact website origin, the `PUT` method and the `Content-Type` request header. Do not use a wildcard origin for the production bucket. The API returns the required `Content-Type` header with each short-lived upload URL.

## Deployment

The Render Blueprint is configured for a demo-tier web service and does not auto-deploy. Provision PostgreSQL and R2 only when needed. Set all secrets in Render's environment settings, not in Git.

Do not buy the domain or paid hosting before the client has reviewed and approved the demo.
