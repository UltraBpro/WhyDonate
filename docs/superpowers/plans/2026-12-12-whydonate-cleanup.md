# WhyDonate Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure WhyDonate so each piece has one home, fix the Tom tab (`.jfif` and resizing), and give the OBS overlay a natural Vietnamese voice with fallbacks, with no visual redesign and no new services.

**Architecture:**
- Pure logic moves into `lib/` (donations, Tom image listing, speech) with Vitest tests. API routes become thin wrappers around it.
- The home page becomes a server component that reads the Tom folder and hands the list to client tabs.
- The OBS overlay becomes a Next page at `/obs`, reached from the old link by a redirect.

**Tech Stack:** Next.js 16.2.4 (App Router), React 19.2, TypeScript, Tailwind 4, Vitest, `msedge-tts` 2.x.

**Spec:** `docs/superpowers/specs/2026-12-12-whydonate-cleanup-design.md`

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next-specific code (route handlers, `next.config` redirects and headers, server and client components, `next/image`). This Next.js has breaking changes.
- No database, hosted storage, API key or required environment variable. Donations stay in server memory.
- Keep 5 donations per minute per IP, 100 donations kept, name ≤ 50 characters, message ≤ 500 characters (optional), amount 1–1,000,000.
- The site stays in English. The voice is Vietnamese: `vi-VN-HoaiMyNeural` first, then Google Translate `tl=vi`, then browser `speechSynthesis` with `vi-VN`.
- `/obs/notification.html` must keep working for OBS (by redirecting to `/obs`). `/obs/notification.mp3` stays where it is.
- No visual redesign. The only intended visual change is the fixed-size Tom picture box with a one-line, shortened file name.
- Do not commit `public/tom/836008baa9080f351ec6f4b729ee51f9.jpg`, which is untracked and the owner's to commit. Always `git add` explicit paths.
- Any route that uses `msedge-tts` runs on the Node.js runtime.
- At the end: `npm test`, `npm run lint` and `npm run build` all pass.

## Review Focus

1. **Vietnamese text with diacritics and emoji** (for example "Chúc mừng 🎉 anh em"): the speech text and its 200-character Google chunks keep every character. None are split mid-character or lost.
2. **Donation with no message:** the overlay still shows the card and plays the chime. It makes no `/api/tts` call and logs no errors.
3. **One word longer than 200 characters** (a pasted link, or "aaaa…"): Google chunking cuts it hard at 200 instead of producing an empty or oversized chunk.
4. **Two donations in the same millisecond, or a server restart or second Vercel copy between overlay checks:** each donation is announced exactly once. None are skipped and none are repeated. Today's `Date.now()` ids can collide.
5. **Tom file names with spaces, Unicode or `#`, and upper-case extensions** (`Tom #1 ảnh.JPG`): the picture is listed and its `src` loads.

---

### Task 1: Test runner and the donation core

**Files:**
- Modify: `package.json` (add `vitest` dev dependency; `"test": "vitest run"`)
- Create: `vitest.config.mts` (Node environment, `@/` alias to the project root, include `lib/**/*.test.ts`)
- Create: `lib/donations.ts`
- Test: `lib/donations.test.ts`

**Interfaces:**
- Produces:
  - `type Donation = { id: string; name: string; message: string; amount: number; timestamp: number }`
  - `const LIMITS = { nameMax: 50, messageMax: 500, amountMin: 1, amountMax: 1_000_000, keep: 100, ratePerWindow: 5, rateWindowMs: 60_000 }`
  - `validateDonation(input: { name: unknown; message: unknown; amount: unknown }): { ok: true; value: { name: string; message: string; amount: number } } | { ok: false; errors: string[] }` (trims; message may be missing or empty)
  - `createDonationStore(now?: () => number): { add(v: { name: string; message: string; amount: number }): Donation; list(): Donation[] }`. `add` uses `crypto.randomUUID()` for `id`, keeps the newest `LIMITS.keep`, and `list()` returns them oldest first.
  - `createRateLimiter(now?: () => number): { allow(key: string): boolean; size(): number }`. On every `allow`, it drops keys whose timestamps have all expired.
  - `formatAmount(amount: number): string` returns `"$" + amount.toLocaleString("en-US")`.

- [ ] **Step 1: Install Vitest and add the config and the `test` script**

Run: `npm install -D vitest`, then create `vitest.config.mts` as described in Files.

- [ ] **Step 2: Write the failing tests in `lib/donations.test.ts`**

```ts
test('rejects empty name', () => expect(validateDonation({ name: '  ', message: '', amount: 5 })).toEqual({ ok: false, errors: ['Name cannot be empty'] }));
test('rejects name over 50', () => expect(validateDonation({ name: 'a'.repeat(51), message: '', amount: 5 }).ok).toBe(false));
test('rejects message over 500', () => expect(validateDonation({ name: 'A', message: 'm'.repeat(501), amount: 5 }).ok).toBe(false));
test.each([0, -1, 1_000_001, NaN, '5'])('rejects amount %s', (amount) => expect(validateDonation({ name: 'A', message: '', amount }).ok).toBe(false));
test('accepts and trims, message optional', () => expect(validateDonation({ name: ' An ', message: undefined, amount: 1 })).toEqual({ ok: true, value: { name: 'An', message: '', amount: 1 } }));
test('store keeps newest 100, oldest first', () => { const s = createDonationStore(); for (let i = 0; i < 101; i++) s.add({ name: `n${i}`, message: '', amount: 1 }); expect(s.list()).toHaveLength(100); expect(s.list()[0].name).toBe('n1'); expect(s.list()[99].name).toBe('n100'); });
test('ids are unique within the same millisecond', () => { const s = createDonationStore(() => 1000); const a = s.add({ name: 'a', message: '', amount: 1 }); const b = s.add({ name: 'b', message: '', amount: 1 }); expect(a.id).not.toBe(b.id); });
test('rate limit: 5 per minute per key', () => { let t = 0; const r = createRateLimiter(() => t); for (let i = 0; i < 5; i++) expect(r.allow('ip')).toBe(true); expect(r.allow('ip')).toBe(false); t = 60_001; expect(r.allow('ip')).toBe(true); });
test('rate limit prunes expired keys', () => { let t = 0; const r = createRateLimiter(() => t); r.allow('a'); r.allow('b'); t = 60_001; r.allow('c'); expect(r.size()).toBe(1); });
test('formatAmount', () => expect(formatAmount(1234567)).toBe('$1,234,567'));
```

The error strings keep today's wording: `'Name cannot be empty'`, `'Name must not exceed 50 characters'`, `'Message must not exceed 500 characters'`, `'Amount must be between 1 and 1,000,000'`.

- [ ] **Step 3: Run them to verify they fail**

Run: `npm test`
Expected: FAIL (cannot resolve `./donations`).

- [ ] **Step 4: Implement `lib/donations.ts` with the signatures above**

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.mts lib/donations.ts lib/donations.test.ts
git commit -m "Add Vitest and donation core logic"
```

### Task 2: Thin donations API, form and list

**Files:**
- Modify: `app/api/donations/route.ts` (rewrite around `lib/donations.ts`; delete the SSE code)
- Move and modify: `app/components/DonationForm.tsx` → `app/components/donate/DonationForm.tsx`
- Move and modify: `app/components/DonationStream.tsx` → `app/components/donate/DonationList.tsx`
- Create: `app/components/donate/useDonations.ts`
- Modify: `app/page.tsx` (imports, and remove `refreshKey`)

**Interfaces:**
- Consumes: Task 1's `validateDonation`, `createDonationStore`, `createRateLimiter`, `formatAmount`, `Donation`.
- Produces:
  - `GET /api/donations` returns `Donation[]` (oldest first) with `Cache-Control: no-store`.
  - `POST /api/donations` returns `201 { success: true, donation }`. Failures return `400 { success: false, errors: string[] }` or `429 { success: false, errors: ['Too many requests. Please try again in 1 minute.'] }`, and a bad JSON body returns `400` with `errors`. Failures always carry `errors: string[]`.
  - `useDonations(pollMs = 2000): { donations: Donation[]; error: string; refresh(): Promise<void> }` (client hook)
  - `<DonationForm onSuccess?: () => void />`, `<DonationList donations error />`

- [ ] **Step 1: Rewrite the route**

Use one module-level store and one rate limiter. The rate-limit key is the first entry of `x-forwarded-for`, then `x-real-ip`, then `'unknown'`. Keep `export const runtime = 'nodejs'`.

- [ ] **Step 2: Add `useDonations` and wire the page**

`DonationList` becomes presentational. `page.tsx` calls `useDonations()` and passes `refresh` as the form's `onSuccess`, replacing the `key={refreshKey}` remount. The amount badge uses `formatAmount`.

- [ ] **Step 3: Verify in the browser**

Run: `npm run dev`, then open `/`.
Expected:
- A donation appears in "Recently" immediately after submitting.
- The 6th submit within a minute shows "Too many requests…" in the form, not "An error occurred".
- An empty name shows "Name cannot be empty".

- [ ] **Step 4: Run tests and lint for the touched files**

Run: `npm test` and `npx eslint app/api/donations app/components/donate app/page.tsx`
Expected: pass, no errors.

- [ ] **Step 5: Commit**

```bash
git add app/api/donations/route.ts app/components/donate app/page.tsx
git rm app/components/DonationForm.tsx app/components/DonationStream.tsx
git commit -m "Make donations API thin and share one donation model"
```

### Task 3: Tom tab: server-read list, `.jfif` and fixed size

**Files:**
- Create: `lib/tom-images.ts`
- Test: `lib/tom-images.test.ts`
- Create: `app/components/HomeTabs.tsx` (client: holds the Donate/Tom switch; everything stateful from `page.tsx` moves here)
- Modify: `app/page.tsx` (server component: `const images = await listTomImages(path.join(process.cwd(), 'public', 'tom'))`, then render `<HomeTabs tomImages={images} />`)
- Move and modify: `app/components/TomTab.tsx` → `app/components/tom/TomTab.tsx`
- Rename: `public/tom/images.jfif` → `public/tom/images-2.jpg` (`git mv`)
- Delete: `app/api/tom-images/route.ts`

**Interfaces:**
- Produces:
  - `type TomImage = { src: string; label: string }`
  - `const TOM_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp']`
  - `filterTomImages(fileNames: string[]): TomImage[]`: case-insensitive extension match, `src = '/tom/' + encodeURIComponent(name)`, sorted by `label` with `localeCompare`
  - `listTomImages(dir: string): Promise<TomImage[]>`: reads files only, returns `[]` if the folder is missing
  - `<TomTab images: TomImage[] />`

- [ ] **Step 1: Write the failing tests**

```ts
test('keeps allowed formats, case-insensitive', () => expect(filterTomImages(['a.PNG', 'b.jpg', 'c.jfif', 'd.svg', 'e.txt', 'f.webp']).map(i => i.label)).toEqual(['a.PNG', 'b.jpg', 'f.webp']));
test('encodes awkward names', () => expect(filterTomImages(['Tom #1 ảnh.JPG'])[0].src).toBe('/tom/Tom%20%231%20%E1%BA%A3nh.JPG'));
test('sorted by label', () => expect(filterTomImages(['b.png', 'a.png']).map(i => i.label)).toEqual(['a.png', 'b.png']));
test('missing folder gives empty list', async () => expect(await listTomImages('/definitely/not/here')).toEqual([]));
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npm test lib/tom-images.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lib/tom-images.ts`**

- [ ] **Step 4: Run them to verify they pass**

Run: `npm test lib/tom-images.test.ts`
Expected: pass.

- [ ] **Step 5: Split the page, rename the `.jfif` file and fix the Tom layout**

TomTab takes `images` as props (no fetch, no loading state). Make it render without layout shift:
- The picture box has a fixed size independent of the side column, for example `w-80 h-80 shrink-0` with the image `object-contain` inside, and the grid tracks don't depend on content.
- The current-name line is `truncate` with `title={label}`.
- Random and download behave as before.

- [ ] **Step 6: Verify in the browser**

Run: `npm run dev`, open `/`, then the Tom tab, then run in the page console:

```js
const chips=[...document.querySelectorAll('section button.rounded-full')]; const sizes=new Set();
for (const c of chips){ c.click(); await new Promise(r=>setTimeout(r,800)); const img=document.querySelector('section img'); sizes.add(`${document.querySelector('section').offsetHeight}|${img.parentElement.offsetWidth}x${img.parentElement.offsetHeight}|${img.naturalWidth>0}`); } [...sizes]
```

Expected: exactly one entry, ending in `|true`. Also check at a viewport width of 1280 and at 375.

- [ ] **Step 7: Commit**

```bash
git add lib/tom-images.ts lib/tom-images.test.ts app/components/HomeTabs.tsx app/components/tom/TomTab.tsx app/page.tsx
git mv public/tom/images.jfif public/tom/images-2.jpg
git rm app/components/TomTab.tsx app/api/tom-images/route.ts
git commit -m "Tom: list images on the server, fixed-size picture box, drop .jfif"
```

### Task 4: Vietnamese voice with fallback

**Files:**
- Modify: `package.json` (add `msedge-tts`)
- Create: `lib/tts.ts`
- Test: `lib/tts.test.ts`
- Modify: `app/api/tts/route.ts`

**Interfaces:**
- Produces:
  - `const TTS_MAX_CHARS = 500`, `const GOOGLE_CHUNK_MAX = 200`, `const EDGE_VOICE = 'vi-VN-HoaiMyNeural'`, `const PROVIDER_TIMEOUT_MS = 8000`
  - `cleanSpeechText(raw: string): string`: collapses whitespace, trims, cuts to 500 code points with `Array.from`
  - `splitForGoogle(text: string, max = GOOGLE_CHUNK_MAX): string[]`: splits at spaces and hard-cuts any longer word. Lengths are counted in code points. Never returns an empty chunk.
  - `type TtsProvider = { name: string; synthesize(text: string, signal: AbortSignal): Promise<Uint8Array> }`
  - `synthesizeWithFallback(text: string, providers: TtsProvider[], timeoutMs = PROVIDER_TIMEOUT_MS): Promise<{ audio: Uint8Array; provider: string }>`: tries providers in order, treats a timeout or empty audio as a failure, and throws if all fail.
  - `edgeProvider: TtsProvider`: `msedge-tts`, `EDGE_VOICE`, an MP3 `OUTPUT_FORMAT` (check the exported enum, for example `AUDIO_24KHZ_48KBITRATE_MONO_MP3`); collects `audioStream` into one buffer
  - `googleProvider: TtsProvider`: today's `translate_tts` URL with `tl=vi`, one request per `splitForGoogle` chunk, MP3 buffers concatenated in order
  - `GET /api/tts?text=…` returns `200 audio/mpeg` plus `X-TTS-Provider: edge|google` and `Cache-Control: no-store`. Empty text after cleaning returns `400 { success: false, error: 'Text required' }`, and total failure returns `502`. The `lang` query parameter is ignored. If `process.env.TTS_SKIP_EDGE === '1'`, the route uses only Google (optional, for testing only).

- [ ] **Step 1: Write the failing tests**

```ts
test('clean: trims, collapses, caps at 500 code points', () => { expect(cleanSpeechText('  a \n b  ')).toBe('a b'); expect(Array.from(cleanSpeechText('ả'.repeat(600)))).toHaveLength(500); });
test('split keeps Vietnamese and emoji intact', () => { const t = 'Chúc mừng 🎉 anh em '.repeat(30).trim(); const parts = splitForGoogle(t); expect(parts.join(' ')).toBe(t); parts.forEach(p => expect(Array.from(p).length).toBeLessThanOrEqual(200)); });
test('split hard-cuts a single long word', () => { const parts = splitForGoogle('x'.repeat(450)); expect(parts.map(p => p.length)).toEqual([200, 200, 50]); });
test('split never returns empty chunks', () => expect(splitForGoogle('a   b')).toEqual(['a b']));
test('fallback uses second provider when first throws', async () => { const r = await synthesizeWithFallback('hi', [{ name: 'edge', synthesize: async () => { throw new Error('x'); } }, { name: 'google', synthesize: async () => new Uint8Array([1]) }]); expect(r.provider).toBe('google'); });
test('fallback treats timeout as failure', async () => { const r = await synthesizeWithFallback('hi', [{ name: 'edge', synthesize: () => new Promise(() => {}) }, { name: 'google', synthesize: async () => new Uint8Array([1]) }], 20); expect(r.provider).toBe('google'); });
test('fallback treats empty audio as failure', async () => { await expect(synthesizeWithFallback('hi', [{ name: 'edge', synthesize: async () => new Uint8Array() }])).rejects.toThrow(); });
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npm test lib/tts.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Install `msedge-tts` and implement `lib/tts.ts` and the route**

Run: `npm install msedge-tts`. The route sets `export const runtime = 'nodejs'`. Unit tests never call the real providers.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: all pass.

- [ ] **Step 5: Check both real voices locally**

Run: `npm run dev`, then `curl -s -D - "http://localhost:3000/api/tts?text=Xin%20ch%C3%A0o%20anh%20em" -o edge.mp3`
Expected: `200`, `content-type: audio/mpeg`, `x-tts-provider: edge`, and `edge.mp3` larger than 1 KB that plays a Vietnamese female voice.

Then restart with `TTS_SKIP_EDGE=1` and run the same curl.
Expected: `x-tts-provider: google`.

Delete the two mp3 files afterwards; they are scratch files, not for commit. If Edge fails locally, try one other maintained Edge-voice package. If that also fails, keep the Edge path and note it for the hand-off (spec: Google is then the production voice; not a blocker).

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json lib/tts.ts lib/tts.test.ts app/api/tts/route.ts
git commit -m "Vietnamese Edge neural voice with Google Translate fallback"
```

### Task 5: Overlay page at `/obs`

**Files:**
- Create: `lib/overlay-queue.ts`
- Test: `lib/overlay-queue.test.ts`
- Create: `app/obs/page.tsx` (client) and `app/obs/layout.tsx` if needed for a transparent `html`/`body` background (the root layout's body classes must not paint a background)
- Modify: `next.config.ts` (add `redirects()`: `/obs/notification.html` → `/obs`, `permanent: false`; CSP adds `media-src 'self' blob:`)
- Delete: `public/obs/notification.html`

**Interfaces:**
- Consumes: Task 1's `Donation` and `formatAmount`. Task 4's `GET /api/tts?text=` (`audio/mpeg`).
- Produces:
  - `createSeenTracker(max = 500): { seed(list: Donation[]): void; takeNew(list: Donation[]): Donation[] }`
    - `seed` marks everything as seen without returning it.
    - `takeNew` returns the unseen donations in list order and marks them seen.
    - It remembers at most `max` ids.

- [ ] **Step 1: Write the failing tests**

```ts
const d = (id: string) => ({ id, name: id, message: '', amount: 1, timestamp: 0 });
test('seed announces nothing', () => { const t = createSeenTracker(); t.seed([d('a'), d('b')]); expect(t.takeNew([d('a'), d('b')])).toEqual([]); });
test('returns several new ones in order, once', () => { const t = createSeenTracker(); t.seed([d('a')]); expect(t.takeNew([d('a'), d('b'), d('c')]).map(x => x.id)).toEqual(['b', 'c']); expect(t.takeNew([d('a'), d('b'), d('c')])).toEqual([]); });
test('server restart / other copy: unseen ids still announced once', () => { const t = createSeenTracker(); t.seed([d('a'), d('b')]); expect(t.takeNew([d('x')]).map(x => x.id)).toEqual(['x']); expect(t.takeNew([d('a'), d('b'), d('x')])).toEqual([]); });
test('memory is bounded', () => { const t = createSeenTracker(3); t.seed([d('1'), d('2'), d('3'), d('4')]); expect(t.takeNew([d('1')]).map(x => x.id)).toEqual(['1']); });
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npm test lib/overlay-queue.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lib/overlay-queue.ts`, then run the tests to verify they pass**

Run: `npm test`
Expected: all pass.

- [ ] **Step 4: Build `app/obs/page.tsx`**

- Polling: every 1500 ms, check `/api/donations` with `cache: 'no-store'`. The first successful response goes to `seed`, and later responses go to `takeNew`. Push new donations onto a play queue.
- Playing: show one donation at a time, using the same card markup, colours and slide-in/out animation as the old HTML. Visible for 6000 ms, then a 400 ms slide-out.
- Sound: play `/obs/notification.mp3` at volume 0.8. On `ended`, on error, or if it hasn't started after 2000 ms, speak.
- Speech:
  - Only if `message.trim()` is non-empty: fetch `/api/tts?text=`, then play the blob at volume 0.95.
  - On failure, fall back to `speechSynthesis` with `lang='vi-VN'`.
  - Revoke the blob URL on `ended`, not right after `play()`.
- Queue: the next donation starts only after the card has hidden and the speech has finished (or failed).

- [ ] **Step 5: Add the redirect and the CSP change; delete the old HTML**

- [ ] **Step 6: Verify in the browser**

Run: `npm run dev`
- Open `/obs/notification.html`. Expected: it ends at `/obs` with a transparent page and no alert for existing donations.
- In another tab, post two donations quickly, the second with an empty message. Expected:
  - Two cards, one after another.
  - The chime plays both times.
  - Only the first message is spoken, by the Edge voice. Check the `/api/tts` response header `x-tts-provider: edge`.
  - No CSP errors in the console.
- Reload `/obs`. Expected: nothing is re-announced.

- [ ] **Step 7: Commit**

```bash
git add lib/overlay-queue.ts lib/overlay-queue.test.ts app/obs next.config.ts
git rm public/obs/notification.html
git commit -m "Move OBS overlay to /obs with queue, redirect old link"
```

### Task 6: Cleanup, lint and README

**Files:**
- Move: `app/components/MagicRings.tsx`, `app/components/ShinyText.tsx` → `app/components/effects/` (update imports)
- Modify: `MagicRings.tsx` (stop assigning `propsRef.current` during render; update it in a `useEffect` or `useLayoutEffect` instead) and `ShinyText.tsx` (replace `as any` with a proper type for the `motion.span` style)
- Modify: `next.config.ts` (remove the `/api/:path*` rewrite; drop `localhost:3000` from `connect-src`)
- Delete: `APP_SUMMARY.md`, `STREAMING_APP.md`, `SECURITY.md`, `public/file.svg`, `public/globe.svg`, `public/next.svg`, `public/vercel.svg`, `public/window.svg` (first check that none is referenced: `git grep -n "file.svg\|globe.svg\|next.svg\|vercel.svg\|window.svg"`)
- Rewrite: `README.md`

**Interfaces:**
- Consumes: everything above. No new interfaces.

- [ ] **Step 1: Move the effects and fix the two lint errors without changing the look**

- [ ] **Step 2: Clean `next.config.ts` and delete the leftover files**

- [ ] **Step 3: Write `README.md`**

Keep it short, with these sections:
- What it is: a joke donation page plus an OBS overlay, no payments.
- Run: `npm install`, `npm run dev`, `npm test`.
- Tom pictures: drop png/jpg/jpeg/gif/webp files into `public/tom/` and redeploy.
- OBS: a browser source pointed at `https://<site>/obs`; the old `/obs/notification.html` link also works.
- Voice: the Edge `vi-VN-HoaiMyNeural` voice, then Google Translate, then the browser voice. Optional `TTS_SKIP_EDGE=1` for testing.
- Limits: donations live in memory and can vanish on a cold start or redeploy.

- [ ] **Step 4: Full verification**

Run: `npm test`, `npm run lint`, `npm run build`
Expected: all three succeed with no errors.

Then `npm run dev`:
- Check the Donate tab, where the Magic Rings background looks and moves as before.
- Run the Task 3 Step 6 Tom check.
- Run the Task 5 Step 6 overlay check.

- [ ] **Step 5: Commit**

```bash
git add -A app next.config.ts README.md
git rm APP_SUMMARY.md STREAMING_APP.md SECURITY.md public/file.svg public/globe.svg public/next.svg public/vercel.svg public/window.svg
git commit -m "Clean up leftovers, fix lint, rewrite README"
```

(`git add -A app` only covers `app/`. It never touches `public/tom/`.)

### After the plan: Vercel preview check (owner's action)

This needs the owner. Pushing the branch gives a Vercel preview deployment. On the preview:
- Open `/api/tts?text=Xin%20ch%C3%A0o` and read `X-TTS-Provider`.
- If it's `google`, Edge is blocked from Vercel. Per the spec, record that in the README and the hand-off; it's not a blocker.
- Never test on production.
