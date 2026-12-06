# Deployment

This site is connected to Vercel project `becca-artistry-github`.

- Production branch: `main`
- Vercel project root: `src`
- Build extracts `site-source.tar.gz`, publishes the homepage and admin page, and exposes `api/bookings.js` as a serverless function.
- Production environment variables: `DATABASE_URL` and `ADMIN_PASSWORD` (stored in Vercel, never committed here).

Pushes to `main` are configured to trigger Vercel deployments.
