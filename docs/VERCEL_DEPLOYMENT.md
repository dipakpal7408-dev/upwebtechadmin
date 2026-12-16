# Vercel deployment

UP Web Tech uses Next.js App Router and can be deployed as a standard Vercel project.

## Import the repository

1. Sign in to Vercel and choose **Add New → Project**.
2. Import `upwebtech/upwebtechadmin` from GitHub and select the `main` branch.
3. Keep the detected **Next.js** framework preset and the repository root as the project root.
4. Leave the build command as `npm run build` (or Vercel's detected Next.js default) and the install command as `npm install`.
5. Before the first production deployment, add these Environment Variables for **Production**, **Preview**, and **Development** as appropriate:
   - `NEXT_PUBLIC_SUPABASE_URL`: the Supabase project URL.
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the Supabase publishable/anon key.
6. Deploy. Vercel will provide the deployment URL. Add any custom domain in Project → Settings → Domains.

## Security and launch notes

- Never add a Supabase service-role key to a `NEXT_PUBLIC_*` variable or commit secrets to Git.
- Configure Supabase Auth redirect/site URLs to include the Vercel production domain and preview domains you intend to use.
- Apply reviewed database migrations 01–11 in order to the intended Supabase project before enabling their corresponding live workflows. Do not apply demo seed data to production.
- The current application still has legacy preview screens and demo persona selection. A successful Vercel build is not, by itself, production-readiness approval for real client data.
- Payment processing and money movement remain intentionally disabled. Do not add payment provider credentials or enable a gateway.
- Review the GitHub Actions CI run (lint + production build) and complete the production security checklist in the main README before onboarding customers.
