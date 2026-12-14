# Vercel deployment

The Next.js application and its `package.json` are in `frontend/`. In Vercel,
set the project's **Root Directory** to `frontend` so the deployment uses the
Next.js app rather than another directory or a static HTML output. The
`vercel.json` in this directory selects the Next.js framework and uses the
package's build script; leave Vercel's output directory unset so Next.js
deployment handling remains enabled.

Set `NEXT_PUBLIC_API_URL` in the Vercel Production environment to the deployed
Django backend's origin (for example, `https://api.example.com`), with no
`/api` path or trailing slash. The production build intentionally fails if
this value is missing. Authentication requests go through the Next.js
`/api/auth/*` route, which keeps the Django token in an HttpOnly, Secure
production cookie and never returns it to browser JavaScript. Enquiry requests
use a same-origin rewrite for `/api/enquiries/*`, so browser CORS is not
involved. The backend must include its own hostname in `ALLOWED_HOSTS`. If the
browser is configured to call the backend directly, add the frontend's Vercel
origin(s) to `CORS_ALLOWED_ORIGINS`.

Vercel's install and build commands are `npm ci` and `npm run build`. Next.js
serves the FORGE login interface at `/` and `/login`; the original marketing
site remains available at `/home`. It handles `/register` and `/approvals` and
direct browser refreshes when deployed with its framework integration.
