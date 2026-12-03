# NumNum Stays

The website for [NumNum Stays](https://numnumstays.com): cosy, colourful short-stay apartments in Saket, South Delhi. Built with Next.js 16 (App Router), React 19 and Tailwind CSS 4. The content, photos, logins and enquiries live in Supabase, and the site is deployed on Vercel.

## Changing the site

Everything a guest reads is edited in the admin portal at **`/admin`**, with no code involved:

| Screen | What you can do |
| --- | --- |
| Stays | Add, hide, delete and reorder stays. Edit names, door numbers, words, facts, lists and the Airbnb link. Upload photos, drag them into order, star the five shown at the top of a stay's page, and describe them. The share picture is redrawn by itself. |
| Categories | The groups stays are listed in: their order, card layout, intro, and whether they're in the top menu |
| Page text | Headings and paragraphs on the home, all stays, stay, about and terms pages |
| Business details | Phone numbers, WhatsApp, email, Instagram, address, map pin, check-in and checkout times |
| Enquiries | Messages from the enquiry form, with reply links. Each one is also emailed. |
| Analytics | Visitors, page views, booking taps, and where visitors come from. No cookies. |
| Team and email | Invite or remove admins, change your password, and choose who gets enquiry emails |

Saving publishes in a few seconds: the portal calls `/api/revalidate`, which refreshes the cached pages.

Photos are resized in the browser before they upload (480, 960 and 1600 pixels wide, WebP), so large phone photos are fine.

## Why it's light on Vercel

- Every page is static. Visitors never cause a database call or a function run. Pages are only rebuilt when an admin saves something.
- Photos come straight from Supabase Storage, already sized, and don't go through Vercel's image optimiser.
- There's no middleware, and links don't prefetch.
- The admin portal is a set of static pages that talk to Supabase from the browser.
- Analytics are sent from the browser straight to Supabase.
- The only server function is `/api/revalidate`, run when an admin saves.

## Pages

| Route | What it is |
| --- | --- |
| `/` | Home: hero with the door-number picker, all stays, good-to-know facts, how to book, contact and map |
| `/stays` | All stays, by category |
| `/stays/[slug]` | One stay: photo mosaic, facts, highlights, notes, map, every photo in a lightbox, booking links and an enquiry form |
| `/about` | About NumNum Stays, plus a table of every stay |
| `/terms` | Terms & conditions, check-in and checkout times |
| `/admin` | The admin portal (sign-in required) |

Old URLs from the previous site (`/room1` to `/room7`, `/about.html`, `/terms.html`) redirect to their new pages; see `next.config.ts`. When a stay's web address is changed in the portal, its old address keeps working too.

## Supabase

The site uses a shared Supabase project (`ggwvmshjtxtexadsspci`). Everything that belongs to this site starts with `nn_`.

- **Database**: the schema, security rules and functions are in `supabase/migrations/`.
- **Storage**: photos and share pictures are in the public `nn-photos` bucket. Only admins can upload.
- **Logins**: email and password. New admins are invited from Team and email.
- **Edge Functions**, in `supabase/functions/`:
  - `nn-enquiry` saves enquiries from the site and emails them.
  - `nn-admin` sends password-reset emails and invitations, removes admins, and sends test emails.

  Both send email through [Resend](https://resend.com) and need a `RESEND_API_KEY` secret (Supabase → Edge Functions → Secrets). Deploy one with:

  ```bash
  supabase functions deploy nn-admin --no-verify-jwt --project-ref ggwvmshjtxtexadsspci
  ```

  They check sign-ins themselves, so they're deployed with `--no-verify-jwt`.

The sender address (in Team and email) must use a domain verified in Resend. To send from `numnumstays.com`, verify it in Resend, add the DNS records it gives you where the domain's DNS is managed, then change the sender.

## Run it locally

Create `.env.local` with:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://ggwvmshjtxtexadsspci.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
```

Then:

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
npm run typecheck
```

Requires Node.js 20.9 or later.

## Project layout

```
src/
  app/(site)/     the public pages
  app/admin/      the admin portal's pages
  app/api/        /api/revalidate
  admin/          the admin portal: screens, forms, photo upload, analytics
  components/     public UI: header, footer, hero picker, gallery, stay cards, booking panel, enquiry form
  lib/            content loading, types, URL helpers, metadata
supabase/
  migrations/     database schema
  functions/      nn-enquiry and nn-admin
public/
  media/          the night-in video loop and its poster
  og/home.jpg     the home page's link preview
```

## Deployment

Pushing to `main` deploys to production on Vercel. The project needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` set in its environment variables.

To use the custom domain, add `numnumstays.com` under **Vercel → Project → Settings → Domains** and update the DNS records it shows you (the domain currently points at Netlify). Then set **Site address** in the portal's Team and email screen, so links in emails use it. The site picks up its own public URL from Vercel; to override it, set `NEXT_PUBLIC_SITE_URL`.
