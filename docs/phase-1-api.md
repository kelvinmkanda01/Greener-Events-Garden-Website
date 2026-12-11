# Phase 1 backend and CMS API

The backend serves the public site and the single-owner admin area from one origin. The admin interface will later live at `/admin`; API routes use `/api`.

## Content lifecycle

- The database stores a **draft** document and a separate **published** document.
- Admin reads and edits the draft.
- Saving a draft never changes what public visitors see.
- Publishing validates the entire document and copies it to the published version in one database update.
- The public endpoint returns only the published document.
- All content updates use an optimistic version number to avoid silently overwriting another open editing session.

## Content document

The versioned document contains: site identity, navigation, hero, about, events, services, gallery, venue, contact details, social links, footer and legal policy text.

Image fields may be blank until the owner provides real assets. Non-empty image URLs must point to the configured Cloudflare R2 public media path. SVG uploads are not accepted. The project does not generate or bundle images or logos.

## Endpoints

### Public

- `GET /health` — application and database readiness.
- `GET /api/public/content` — published content only.
- `POST /api/public/enquiries` — validate and store a visitor event enquiry; same-origin, 3 requests per 15 minutes per IP, honeypot spam check.

### Administrator

- `POST /api/admin/login` — sign in using the configured single administrator.
- `POST /api/admin/logout` — revoke the current session.
- `GET /api/admin/session` — inspect the current session.
- `GET /api/admin/content` — retrieve the editable draft and its version.
- `PUT /api/admin/content` — validate and save a draft; requires `expectedVersion`.
- `POST /api/admin/content/publish` — publish the current validated draft; requires `expectedVersion`.
- `GET /api/admin/enquiries` — list the latest 100 event enquiries, optionally filtered by status.
- `PATCH /api/admin/enquiries/:id` — update an enquiry status (new, contacted, booked, declined or archived).
- `GET /api/admin/media` — list uploaded media.
- `POST /api/admin/media/upload-url` — request a short-lived direct upload URL.
- `POST /api/admin/media/complete` — verify and register an uploaded object.
- `DELETE /api/admin/media/:id` — delete a managed media object and its record.

Public enquiry fields: name, email and message are required; phone, event type, preferred date and guest count are optional. Enquiries are stored in PostgreSQL and visible only to the authenticated administrator. The website confirms receipt but does not promise a booking. Email notifications are not configured; the administrator checks the protected inbox.

All admin endpoints except login require a valid session. State-changing requests require a same-origin `Origin` header. Admin sessions use an HttpOnly, SameSite=Strict cookie. Login is rate limited.

## Version conflict

Draft save and publish requests must include the version returned by the previous read/save. If the stored version has changed, the API responds with HTTP 409 and the current version. The client should reload and reconcile rather than overwrite newer work.

## Infrastructure boundaries

PostgreSQL access stays in the database module. R2 operations stay in the storage module. No R2 credentials are sent to the browser. The demo can run without R2 configured; upload endpoints return a clear service-unavailable response until storage is configured.

## Deployment prerequisites

Set the required Render environment variables and provision PostgreSQL and R2 only when ready. Do not buy a domain or paid hosting before the client approves the demo.