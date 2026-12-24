# Kia Bhutan — shingkhar.com (Astro + Cloudflare)

Rebuild of https://shingkhar.com/ with the original menu, text, logo, colours
(#bc162c / #b6030b red, #00040d ink), fonts (Lato + Noto Sans), images and URLs,
in a Kia-India-style + Carzone-style layout.

## Commands
| Command | Action |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Local dev server |
| `npm run build` | Build to `./dist` (static pages + Worker for `/api/form`) |
| `npm run preview` | Preview the production build in workerd |
| `npx wrangler deploy` | Deploy to Cloudflare Workers |

## Structure
- `src/data/*.json` – content extracted from the live WordPress site (models, specs, posts, pages, videos)
- `src/data/site.ts` – menu, phones, email, showroom hours, hero slides
- `public/wp-content/uploads/…` – all images, same paths as the old site (old image links keep working)
- `src/pages/[slug].astro` – model pages, spec pages and posts on their original URLs
- `src/api/form.ts` – Contact / Spare Parts / Career email handler, currently unused (only server route, Cloudflare build)

## Forms (WhatsApp)
The Contact, Spare Parts and Career forms open WhatsApp with the details filled in; the visitor
presses send there. The number is `mobile` in `src/data/site.ts`, also used by the call button beside Send.
This works on every host. WhatsApp links cannot carry files, so applicants attach their resume in the chat.

`src/api/form.ts` (email through Resend) is still in the Cloudflare build, but the forms no longer use it.

## GitHub Pages
Every push to `main` runs `.github/workflows/deploy.yml`, which builds the site with
`BASE_PATH=/shingkhar.com` and publishes it to the `gh-pages` branch, served at
https://choki-dev.github.io/shingkhar.com/.
That build is fully static: root links are prefixed with `/shingkhar.com`, and the unused
`/api/form` route is left out.
