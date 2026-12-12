# WhyDonate cleanup: design

Date: 2026-12-12

## Intent

WhyDonate is a joke "donation" page for streams. No money ever changes hands. A viewer types a name, a message and an amount. The OBS overlay (a browser source pointed at the live Vercel site) shows an alert, plays a chime and reads the message aloud in Vietnamese. A second tab, **Tom**, shows a random picture from a folder.

It works, but it was built in a hurry. The owner wants three things:
1. A cleaner structure that is easier to work on.
2. The Tom tab fixed: a `.jfif` picture doesn't show, and the page jumps in size when you switch pictures.
3. A better free Vietnamese voice for the overlay.

The site stays in English. The voice stays Vietnamese.

## Goals

- Every picture in the Tom tab displays, on the live site and locally, in any Chromium browser (Edge included).
- Switching Tom pictures never changes the size of the page or the picture box.
- The overlay reads donation messages with a natural Vietnamese neural voice, free and with no account. When that voice fails, it falls back to the current voice without going silent.
- The code is organised so each piece has one home: donation rules, the donation API, the overlay, the Tom tab, the voice.
- Pure logic (validation, image listing, voice text handling) has automated tests.
- The overlay link in OBS (`/obs/notification.html`) keeps working with no OBS changes.

## Non-goals

- **No database or hosted storage.** Donations stay in server memory, as today. The owner accepted that donations can vanish on a Vercel cold start or redeploy, or be missed when Vercel runs two copies of the server. It's a joke feature.
- No payments, accounts or logins.
- No uploading Tom pictures from the site. Pictures are still added by putting files in `public/tom/` and redeploying.
- No visual redesign. Colours, layout, the Magic Rings background and the shiny title stay as they are, apart from the Tom resize fix.
- No change to what the overlay says. It reads the message only, as today, not the name or the amount.

## Anti-goals (a failure even if it technically works)

- The owner has to change their OBS browser source settings.
- An alert appears on stream but nothing is spoken, while a fallback voice was available.
- The cleanup adds a service, an API key or an environment variable the owner has to set up.
- Something that works today breaks: donating, the "Recently" list, the overlay alert and chime, rate limiting, or Tom's random and download buttons.

## Constraints

- **Next.js 16.2.4, React 19.2, Tailwind 4.** Per `AGENTS.md`, this Next.js has breaking changes compared with older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing code, especially for route handlers, redirects, server and client components, and `next/image`.
- Deployed on Vercel (serverless functions). The voice code runs in a Node.js route, not the Edge runtime.
- The security headers in `next.config.ts` stay. The Content-Security-Policy must still allow everything the site loads: same-origin audio, `blob:` audio if used, and images.
- Free only. No paid plans and nothing that needs a card on file.

## How it works today (relevant facts)

- `app/page.tsx` is one big client component holding both tabs. `DonationStream` is remounted through a `key={refreshKey}` trick after each donation.
- `app/api/donations/route.ts` (217 lines) holds in-memory storage, validation, an IP rate limit (5 per minute) and a Server-Sent Events path that nothing uses. The rate-limit map is never pruned.
- `public/obs/notification.html` is a standalone HTML page. Every 1.5 s it checks `/api/donations`, shows the newest donation, plays `public/obs/notification.mp3`, then calls `/api/tts?lang=vi`. If that fails, it uses the browser's `speechSynthesis`.
- `app/api/tts/route.ts` passes requests through to Google Translate's unofficial `translate_tts` link. That link limits text to about 200 characters and can be blocked.
- `app/api/tom-images/route.ts` lists `public/tom/` at request time. `TomTab` fetches that list and shows the picture with `next/image`.
- **Tom resize, measured:** the grid uses `lg:grid-cols-[1.2fr_0.8fr]`, and the right-hand column's width depends on how long the current file name is. As a result, the picture box changed between 191 and 252 px across the 17 pictures. Long names also wrap to two lines, which makes the card taller.
- **`.jfif`:** the file is a real JPEG. Next's static server sends `.jfif` as `application/octet-stream`, and with `nosniff` in place that breaks it outside the local optimizer path (for example the Vercel optimizer and direct links). Locally, every picture rendered through `next/image`.
- `next.config.ts` contains an `/api/:path* → /api/:path*` rewrite that does nothing, and a CSP `connect-src` that still mentions `localhost:3000`.
- Leftover files: `APP_SUMMARY.md`, `STREAMING_APP.md`, `SECURITY.md` (generated notes, partly in Vietnamese and out of date), the default create-next-app `README.md`, and unused `public/*.svg` template images.
- There are no tests and no test runner.

## Approaches considered

**Storage (the main decision)**
- A. Upstash Redis with polling. One free service, no sleeping, a 500K commands/month budget.
- B. Supabase with realtime push. Instant alerts and a real database, but free projects pause after a week of inactivity.
- C. Move off Vercel to an always-on server.
- D. **Keep memory storage (chosen by the owner).** It's a joke feature, so occasional lost donations are acceptable, and it adds no service.

**Voice**
- **Edge "Read aloud" neural voices through the `msedge-tts` npm package, server-side (chosen, the designer's call, not objected to).** Natural Vietnamese (`vi-VN-HoaiMyNeural`), free, no account. It's unofficial, so Microsoft could change it.
- Google Cloud Text-to-Speech: official with a free monthly allowance, but it needs a Google Cloud account with billing. Rejected because of the "no setup" anti-goal.
- Keep Google Translate only: robotic voice, length limit. Kept as the fallback.

**Overlay**
- **Rebuild the overlay as a Next.js page sharing types and code with the site, and redirect the old `/obs/notification.html` link to it (designer's call).** This removes the duplicated logic and keeps OBS working.
- Leave it as static HTML and only tidy it. Less work, but it keeps the duplication the owner wants gone.

## Design

### Structure

Target layout (names are suggestions; the builder may adjust them):

```
app/
  page.tsx                  server component: header + tabs shell
  components/
    HomeTabs.tsx            client: Donate / Tom switch
    donate/DonationForm.tsx
    donate/DonationList.tsx   (was DonationStream)
    tom/TomTab.tsx            receives the picture list as props
    effects/MagicRings.tsx, effects/ShinyText.tsx   (moved; no visual change)
  obs/page.tsx              the overlay (client), transparent background
  api/donations/route.ts    thin: parse → validate → store → respond
  api/tts/route.ts          Edge voice, then Google Translate fallback
lib/
  donations.ts              Donation type, validation, in-memory store, rate limit
  tom-images.ts             reads public/tom and filters allowed formats
  tts.ts                    text clean-up, splitting, provider calls
tests/ (or *.test.ts next to the lib files)
```

- **One donation type and one set of rules** in `lib/donations.ts`, used by the API, the form, the list and the overlay.
- **Donation list refresh:** replace the `key={refreshKey}` remount with a refresh the list owns (for example, a callback or a shared hook that re-fetches right after a successful post). The list keeps checking every 2 s.
- **Remove the unused SSE code.** Prune old entries from the rate-limit map so it can't grow forever. Behaviour stays at 5 per minute per IP and 100 donations kept.
- Keep `/api/donations` GET and POST working as they do today, with the same request and response shapes.

### Tom tab

- **Picture list:** read `public/tom/` on the server and pass the list to `TomTab` as props, removing the `/api/tom-images` round trip. Allowed formats are `.png .jpg .jpeg .gif .webp`. `.jfif` and `.svg` are dropped from the list.
- **Rename `public/tom/images.jfif` to `images.jpg`.** The bytes are already JPEG. Because `images.jpg` already exists, use a non-clashing name such as `images-2.jpg`.
- **Fixed size:** the picture box has a fixed size that doesn't depend on the other column (for example, fixed grid track widths, or a fixed `w-80 h-80` box with the picture fitted inside). The current file name sits on one line and is shortened with an ellipsis, with the full name shown on hover. The list of picture chips can wrap, but its height must not move the picture box.
- Random and download buttons behave as today.

### Voice

- `/api/tts?text=…` (GET, kept so a cached or old overlay still works) returns `audio/mpeg`.
- **First choice: `msedge-tts`** with voice `vi-VN-HoaiMyNeural`. The builder must confirm the package works from a Vercel Node function and that the voice name is accepted. If the newest `msedge-tts` doesn't work, pick an equivalent maintained Edge-voice package and note it.
- **If no Edge-voice package works from Vercel** (Microsoft blocking cloud servers is a real risk): ship with Google as the production voice, keep the Edge code path in place, and say so clearly in the README and the hand-off. This is not a blocker. *(Designer's call.)* Calling the Edge service from the overlay in the browser is ruled out: the endpoint now requires an Edge browser user agent, and OBS's browser isn't Edge.
- **Where it's checked:** locally first, then on a Vercel **preview** deployment, if the owner deploys one or gives permission to. Never on production as a test.
- **Fallback: the current Google Translate link.** Split text into pieces of 200 characters or fewer at word boundaries and join the audio, or return pieces in order. The builder decides how.
- **Last resort, in the overlay:** browser `speechSynthesis` with `vi-VN`, as today.
- **Input limits:** text is trimmed and capped at 500 characters (the message limit). Empty text returns 400. This stops the route from being used as an open voice service for long text.
- Add a short server-side timeout (a few seconds) to each provider call, so a hung provider falls back instead of leaving the alert silent.

### Overlay

- New page at `/obs`: transparent background, the same card look as today, the same timings (shown about 6 s), the same chime first (`/obs/notification.mp3`), then speech.
- It checks `/api/donations` every 1.5 s, as today. On first load it does **not** announce the donation that is already newest; only donations that arrive after the page opened are announced. This is a change: today the newest existing donation is announced on load. *(Designer's call: avoids a repeat alert every time OBS reloads the source. The owner can veto.)*
- **Queue:** if several donations arrive between two checks, show and read them one after another instead of skipping all but the newest. *(Designer's call.)*
- `next.config.ts` redirects `/obs/notification.html` → `/obs`, and the old HTML file is deleted. Confirm in the Next 16 docs that redirects take priority over `public/` files. If they don't, keep the old file and make it a plain redirect page instead.
- Amount shown as `$` plus an en-US formatted number, as today.

### Cleanup

- **Lint fixes in the effects:** `npm run lint` fails today, at `MagicRings.tsx:121` (a ref updated during render) and `ShinyText.tsx:116` (an `any` type). Fix them with small code changes that keep the look identical, and check the Magic Rings background visually afterwards. Suppressing the rules is a last resort. *(Designer's call.)*
- **CSP and the current voice:** today's CSP has `default-src 'self'` and no `media-src`, so the overlay's `blob:` audio from `/api/tts` is probably blocked. The Google voice has likely never played on stream, and the overlay has been falling back to browser speech. The `media-src` fix below matters, and the "Google speaks when Edge fails" check must actually be run.
- `next.config.ts`: remove the no-op rewrite. Fix the CSP so it lists only what's used (drop `localhost:3000` from `connect-src`; add `media-src 'self' blob:` if the overlay plays blob audio).
- Delete `APP_SUMMARY.md`, `STREAMING_APP.md`, `SECURITY.md` and unused `public/*.svg`. Replace `README.md` with a short one: what the app is, how to run it, the Tom folder, the OBS overlay URL, the voice and its fallbacks.
- Leave `public/tom/836008baa9080f351ec6f4b729ee51f9.jpg` (currently untracked) alone. Committing it is the owner's choice.

### Tests

- Add Vitest. Cover:
  - donation validation (empty name, long name, long message, amount out of range, valid case)
  - the rate limit, including pruning
  - the Tom image filter (allowed and blocked extensions, sorting)
  - TTS text clean-up and splitting into chunks of 200 characters or fewer
- Network providers are not called in tests. Their calling code is kept thin.
- `npm test` script; `npm run lint` and `npm run build` must pass.

## Done means

- `npm test`, `npm run lint` and `npm run build` pass.
- Locally, in the browser: all Tom pictures display, the picture box keeps the same size across every picture, and donating shows in "Recently" within about 2 s.
- With `/obs` open and `/obs/notification.html` redirecting to it, a new donation shows the card, plays the chime, then speaks the message in the Edge Vietnamese voice. With the Edge provider forced to fail, the Google voice speaks instead.

## Left to the builder

- Exact file and component names, the folder layout under `app/components` and `lib`.
- How the donation list refreshes after posting.
- How Google fallback chunks are joined or played.
- The exact fixed-size approach for the Tom picture box.
- Choice of the Edge-voice package if `msedge-tts` doesn't work.
