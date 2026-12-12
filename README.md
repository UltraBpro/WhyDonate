# WhyDonate

A joke donation page plus an OBS overlay. There are no payments: a "donation" is just a name, an amount and an optional message that shows up on the overlay and is read aloud.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # Vitest
```

`npm run lint` and `npm run build` should also pass.

## Tom pictures

Drop png, jpg, jpeg, gif or webp files into `public/tom/`. The list is read at build time, so adding pictures needs a redeploy.

## OBS

Add a Browser Source in OBS pointed at `https://<site>/obs`. The old `/obs/notification.html` link still works (it redirects to `/obs`).

`/obs` does not announce donations that existed before it was opened, so reloading the OBS source never replays an old alert.

## Voice

Messages are read in Vietnamese with the Edge neural voice `vi-VN-HoaiMyNeural`. If that fails, the server falls back to Google Translate, and then to the browser's own `speechSynthesis` voice. Set `TTS_SKIP_EDGE=1` to skip the Edge voice (for testing only).

## Limits

- Donations live in server memory (the latest 100 are kept) and can vanish on a cold start or redeploy.
- 5 donations per minute per IP; name up to 50 characters, message up to 500, amount 1 to 1,000,000.
