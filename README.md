# Daily Verse (by Bright) — flat file structure for shared hosting

**Created by Akash Bill Bright**
Instagram: https://instagram.com/akashbillbright
YouTube: https://www.youtube.com/@akashbillbright

Every file sits directly inside this one folder — no `css/`, `js/`, or
`assets/` subfolders. This is the layout most shared hosting control
panels (cPanel, Hostinger, GoDaddy, etc.) expect: everything goes straight
into `public_html/` and it's live.

## Files

```
public_html/
├── index.html
├── style.css
├── data.js          – books, live Bible fetch, verse pools, Bible stories
├── i18n.js            – all UI copy (English / Tamil / Hindi)
├── time-period.js      – detects the visitor's current time-of-day period
├── dom-utils.js         – safe DOM helpers (no innerHTML)
├── newsletter.js         – newsletter form validation & feedback
├── script.js               – entry point, wires everything to the DOM
└── favicon.svg
```

`index.html` references all of these with plain relative paths
(`href="style.css"`, `src="script.js"`, etc.) — no folder prefixes.

## What changed from the previous version

1. **Flattened structure.** `css/style.css` → `style.css`,
   `js/*.js` → `*.js`, `assets/icons/favicon.svg` → `favicon.svg`. All
   references inside `index.html` were updated to match, and re-tested —
   the app loads and runs identically to before, just from one folder.
2. **Brand renamed to Bright.** Every occurrence of the old name (the
   newsletter heading, the success message, and the footer watermark, in
   all three languages) now reads "Bright" — e.g. "Made with ❤ by Bright"
   and "Subscribe to the Bright Newsletter."

3. **Newsletter wired to Formspree.** `newsletter.js` now actually POSTs
   validated signups to `https://formspree.io/f/xnjkrdgn` (JSON, no page
   reload). A hidden honeypot field (`_gotcha`) filters basic spam bots,
   the submit button disables and reads "Sending…" while the request is in
   flight, and a proper error message appears if the request fails.
4. **Security hardening.**
   - `index.html` now sets a Content-Security-Policy meta tag restricting
     scripts/styles/connections to this site's own files plus the two
     external services it actually calls (the Bible-text CDN and Formspree).
   - `.htaccess` was added for Apache shared hosting, setting the HTTP
     headers a `<meta>` tag can't (X-Frame-Options, X-Content-Type-Options,
     Referrer-Policy, Permissions-Policy, HSTS) and disabling directory
     listing.
   - The newsletter form has a honeypot anti-spam field (see above).
5. **Creator credit added.** "Akash Bill Bright" plus Instagram/YouTube
   links now appear in the page footer, in a `<meta name="author">` tag,
   and in code comments at the top of `index.html`, `script.js`, and
   `newsletter.js`.

Nothing else changed: the time-based single verse, the live Bible reader,
and the Stories section all work exactly as before — see the code comments
in each file for details.

## A note on the Content-Security-Policy

The CSP meta tag in `index.html` uses `script-src 'self'`, which blocks
inline `<script>` tags and inline event handlers by design (a core XSS
defense). All scripts in this project are already external `.js` files, so
nothing needed to change here — but if you add any third-party script tag
later (analytics, a widget, etc.), you'll need to add its domain to
`script-src` in that meta tag or it will be silently blocked by the
browser.

## Deploying to shared hosting (cPanel / Hostinger / GoDaddy / etc.)

1. Log in to your hosting control panel and open **File Manager** (or
   connect via FTP/SFTP).
2. Navigate to `public_html` (this is usually the web root that your
   domain — e.g. `ELLOverse.in` — already points to).
3. Upload every file from this folder directly into that `public_html`
   folder (not inside a subfolder).
4. Visit your domain. It should load immediately — no build step, no
   database, no server-side code required.

## Deploying to GitHub Pages instead

Works the same way: push these files to a repo's `main` branch (root of
the repo), then **Settings → Pages → Source → Deploy from a branch →
main → / (root)**. Live at `https://<username>.github.io/<repo-name>/`,
or point a custom domain at it from that same Pages settings screen.

## Running locally

Just open `index.html` — the greeting, today's verse, and Bible stories
all work instantly, no server needed. The live "Read the Bible" fetch
needs an actual internet connection reaching the Bible API; if you want
to test that locally too: `python3 -m http.server 8000` and visit
`http://localhost:8000`.
