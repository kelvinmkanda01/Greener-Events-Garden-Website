# Greener Events Garden

Backend foundation for the Greener Events Garden public website and single-owner admin CMS.

## Architecture

- **API:** Node.js + TypeScript + Fastify
- **Database:** PostgreSQL (Render PostgreSQL)
- **Media:** Cloudflare R2 (S3-compatible)
- **Hosting:** Render
- **Admin:** One configured administrator; no public registration

The public site and admin interface will share one origin/domain. The admin interface will be served under `/admin`; the API is under `/api`.

## Backend capabilities

- Public read-only published website content
- Single-admin login/logout and session inspection
- Database-backed, revocable admin sessions
- Admin content read/update
- Cloudflare R2 presigned image uploads and media records
- Health endpoint and startup database migrations

## Local development

1. Use Node.js 22 or later.
2. Copy `.env.example` to `.env` and fill in the required values.
3. Create a PostgreSQL database.
4. Generate an Argon2id password hash:

   ```bash
   npm run hash-password
   ```

5. Install and start:

   ```bash
   npm install
   npm run dev
   ```

The API listens on `PORT` (default `3000`).

## Required environment variables

See `.env.example`. Never commit real credentials, passwords, database URLs, or Cloudflare keys.

## API overview

- `GET /health`
- `GET /api/public/content`
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/session`
- `GET /api/admin/content`
- `PUT /api/admin/content`
- `POST /api/admin/media/upload-url`
- `POST /api/admin/media/complete`
- `GET /api/admin/media`

All `/api/admin/*` routes except login require an active admin session. Mutating requests also require a same-origin `Origin` header.

## Deployment

Deploy this repository as a Node web service on Render. Set the environment variables from `.env.example`, attach a PostgreSQL database, and configure a Cloudflare R2 bucket plus its public media base URL. The service runs database migrations at startup.

Do not purchase a domain or hosting for the client before the demo is reviewed and approved.