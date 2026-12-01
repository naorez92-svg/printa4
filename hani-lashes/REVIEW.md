# REVIEW of SPEC.md (v1.0): HANI LASHES Smart Reel Studio

Reviewer: independent (video engineering + social media marketing). Date: 2026-11-30.
Inputs: SPEC.md, vendor/ (README, mp4-muxer 5.1.3 build + d.ts), testdata/, the artifact platform's capability docs (`sample`, `downloads`, runtime contract 0.2.99), and live probes in **Google Chrome for Testing 153.0.8010.12, headless, Linux, 2 cores** via Python Playwright.

Severity tags:
- **[BLOCKER]**: the app won't build, the QA can't run, or real users hit a broken core flow.
- **[MAJOR]**: output is wrong, slow or bad quality, or the item overfits/misleads.
- **[MINOR]**: polish.

---

## A. Measured facts (headless Chrome 153, Linux) that drive several fixes

| Probe | Result |
|---|---|
| `about:blank` page | `VideoEncoder`, `AudioEncoder`, `VideoDecoder` are **undefined**. WebCodecs is secure-context only. |
| `file://` page | `isSecureContext=true` and WebCodecs is present. **But** a `<video src="file://…">` taints the canvas (`getImageData` → SecurityError, so `new VideoFrame(canvas)` would throw too). `fetch(file://)` is blocked as well. |
| `http://localhost` page + `fetch → Blob → blob:` URL | Everything works. **QA must serve the page over http://localhost and load media as Blobs.** |
| `VideoEncoder.isConfigSupported` 1080×1920 | `avc1.640028`, `avc1.640032`, `avc1.640033`, `avc1.4d0028` and `avc1.42E028` → **true** with `no-preference`/`prefer-software`, **false** with `prefer-hardware`. `avc1.42E01F` @1080×1920 → false (level 3.1 is too low); @720×1280 → true. VP9/AV1 true, HEVC false. |
| Real encode | 60 frames at 1080×1920 → 60 chunks in **0.9 s** (≈15 ms/frame). `meta.decoderConfig.codec='avc1.640028'`, avcC description 39 B. |
| `AudioEncoder.isConfigSupported` | `mp4a.40.2` @48k/44.1k → **false**. `opus` @48k → **true**. |
| `MediaRecorder.isTypeSupported` | `video/mp4` true; `video/mp4;codecs=avc1,opus` true; anything with `mp4a` false; webm true. |
| HEVC `.mp4` (hvc1) in `<video>` | `canPlayType('…hvc1…')=''`, `error` event with **MEDIA_ERR_SRC_NOT_SUPPORTED (4)**. It is detectable, so the app must show a clear message. |
| Display-rotation metadata (1920×1080 with rotation=90) | `videoWidth×videoHeight = 1080×1920` and `drawImage` applies the rotation correctly. |
| Seek accuracy (frame-ID clip, GOP 60, B-frames) | Seeking to `k/30` gives the **previous frame on ~1 of 3 frames**. Seeking to `(k+0.5)/30` (frame centre) gives **0 errors**. |
| Seek cost 1080p | 41 ms/seek with `seeked` only. **108 ms/seek with the spec's rVFC-80 ms race**, because rVFC never fires on a paused video in headless Chrome, so every seek waits the full 80 ms. |
| Seek cost 4K (2160×3840) | ~95–175 ms/seek; `drawImage` downscale ≈22 ms. |
| Misc | `requestVideoFrameCallback`, `ctx.filter`, `ctx.letterSpacing` and OffscreenCanvas are present. `navigator.deviceMemory` is null. `hardwareConcurrency=2`. |
| Testdata | All 6 clips are H.264 High **1080×960** at 30 fps, 1.8–3.4 s long, with **no audio track**. The stills are 1080×960. |

Platform facts (artifact capability docs, contract 0.2.99) that the spec gets wrong are covered in items 4–7 below.

---

## B. Problems & fixes

### Delivery / build / platform

1. **[BLOCKER] The spec depends on CDNs** (jsDelivr/unpkg for mp4-muxer, Google Fonts). They are unreachable in the sandbox and add a production failure point.
   **Fix:** make the page fully self-contained. `build.py` inlines `vendor/mp4-muxer.js`, the 6 woff2 files and `logo_circle.webp` as base64 into `dist/index.html`. There must be no `http(s)://` reference in the output; the build asserts this.

2. **[BLOCKER] Fonts the spec uses do not exist in vendor/.** The spec asks for Cormorant Garamond (not provided), Heebo 500/800 (only 400/700/900 exist) and Frank Ruhl Libre 500/700 (only 900 exists).
   **Fix:** remap.
   - UI and body text: Heebo 400/700.
   - Hook and beat text: Heebo 900.
   - Diary/serif accent: Frank Ruhl Libre 900.
   - Big numbers: Suez One.
   - Script accents: Great Vibes.
   - The wordmark is already **inside the logo** ("Hani / LASH EXTENSIONS"), so drop the separate end-card wordmark.

3. **[MAJOR] Font loading via CSS `@font-face` with data: URLs is fragile.** It may be blocked by the sandbox CSP font-src, `document.fonts.load` can resolve before the face is usable, and the spec has a 4 s timeout race.
   **Fix:** decode base64 → ArrayBuffer and create `new FontFace(family, buffer, {weight})`, then `await face.load()` and `document.fonts.add(face)` before any layout. This is deterministic and needs no network or CSP. The logo is likewise decoded via Blob → `createImageBitmap`.

4. **[BLOCKER] The mp4-muxer global must come from a *classic* script.** The UMD file is `var Mp4Muxer = (() => {…})()`. Inlined into the spec's `<script type="module">`, `Mp4Muxer` would be module-scoped and `window.Mp4Muxer` undefined.
   **Fix:** inline it in its own classic `<script>` *before* the app script. Verified API (from `mp4-muxer.d.ts`):
   - `new Mp4Muxer.Muxer({target: new Mp4Muxer.ArrayBufferTarget(), video:{codec:'avc',width,height,frameRate?:int}, audio?:{codec:'aac'|'opus',numberOfChannels,sampleRate}, fastStart:'in-memory', firstTimestampBehavior?})`
   - `addVideoChunk(chunk, meta)`, `addAudioChunk(chunk, meta)`, `addVideoChunkRaw(data,type,ts,dur,meta)`, `finalize()`, and `target.buffer`.

5. **[BLOCKER] `sample.limits()` is misused.** The spec does `maxImg = limits?.images ?? 0`, but `images` is an **object** `{maxCount, maxInputBytes, mediaTypes}`. As written, `maxImg < 3` is always false, so the code path is wrong either way.
   **Fix:** `maxImg = (await sample.limits().catch(()=>null))?.images?.maxCount ?? 0`.

6. **[MAJOR] The spec's AI timeouts and retries contradict the platform contract.** The platform says: no page-side timeout (it would count the consent dialog), never auto-retry, and `rate_limited` means back off and let the *viewer* retry. The spec has a 45 s timeout and an automatic 4 s retry.
   **Fix:** remove both. Instead, show a **"המשיכי בלי AI"** button after 20 s of AI wait; it aborts via the `AbortController`, which counts as a user action. Every error code falls back immediately, and `not_granted`/`sampling_disabled` disable AI for the session. Also use `cache:false` on the copy call so "עוד גרסה" really produces new copy. Leave the classification call cached, because identical inputs then replay for free.

7. **[MAJOR] Capability detection would stall QA and is wrong in production.**
   - `claude.use()` resolves *later* (never during the first script run) and returns `null` after ~10 s when there is no viewer. Outside Claude, `window.claude` is absent entirely, as in QA.
   **Fix:**
   - At load: `const samplePromise = window.claude?.use ? claude.use('sample') : Promise.resolve(null)`, and likewise for `downloads`.
   - On click: await it with a 10 s cap, which never blocks QA because QA resolves `null` instantly.
   - Declaration: `{sample:{images:true}, downloads:true}`.
   - `downloads.save({filename, data: Blob})` rejects with codes. Handle `declined`, `host_unavailable` ("open in a browser"), `rate_limited` and `too_large`.
   - The allowed extensions include mp4 and webm.

### Encoding pipeline (WebCodecs + mp4-muxer)

8. **[MAJOR] The encoder probe order is wasteful and partly wrong.**
   - `prefer-hardware` is unsupported in headless Chrome, and on Android hardware encoders often ignore VBR/quality hints.
   - `avc1.42e01f` at 1080×1920 is invalid (level 3.1 is too low).
   **Fix:**
   - Probe 1080×1920 with `no-preference` for `avc1.640028 → avc1.4d0028 → avc1.42e028`. Then retry the same three with `prefer-software` (desktop) and finally `prefer-hardware` (some phones only report this one).
   - Then 720×1280 with `avc1.64001f → avc1.42e01f`.
   - Drop `latencyMode` from the probe; it is optional and causes rejections on some UAs. Keep `bitrateMode:'variable'`, and if that is rejected, retry without it.
   - Call `configure()` with *exactly* the config that `isConfigSupported` returned (`r.config`).

9. **[MAJOR] Timestamps, keyframes and muxer options.**
   - Keep µs timestamps `Math.round(f*1e6/30)`, `duration = Math.round(1e6/30)`, and `keyFrame` every 60 frames (frame 0 included). That is correct.
   - Use `frameRate:30` in the muxer so the timescale is 30 and µs rounding jitter disappears.
   - Change `firstTimestampBehavior:'offset'` → `'cross-track-offset'`. `offset` re-zeroes each track independently, so an AAC encoder that emits a non-zero or negative first timestamp would silently desync A/V. With our own zero-based clocks, cross-track equals strict and stays safe.
   - Configure `avc:{format:'avc'}` (required for MP4/avcC). The first chunk's `meta.decoderConfig` is mandatory for the muxer.
   - Add an `error` callback that rejects the render promise, and check `encoder.state !== 'closed'` before every `encode`.

10. **[MAJOR] The silent remux is over-engineered.** It needs raw chunk copies plus a decoder-config bookkeeping bug risk.
    **Fix:** feed **two muxers in parallel** from the same encoder output: `muxMain` (video + audio, if any) and `muxSilent` (video only). Each `addVideoChunk` copies the bytes internally, so there is no raw API and no stored chunks. The memory cost is about the same, ~2×25 MB.

11. **[MAJOR] The audio path is underspecified and AAC is often absent.**
    - Render the mix in `OfflineAudioContext` **at the sample rate the AAC probe accepted** (48000, else 44100). The spec renders at 48 k unconditionally.
    - Encode **audio before video** (it is fast), so an audio failure is known before a 60 s render.
    - `AudioData({format:'f32-planar', sampleRate, numberOfFrames:n, numberOfChannels:2, timestamp: Math.round(i*1e6/sr), data})`, where `data` is **one Float32Array of length 2n laid out [ch0…, ch1…]**. Handle the last partial block, close each AudioData, and `await flush()`.
    - Headless Linux has **no AAC** (measured). Expected production support:
      - Chrome on Android, Windows and macOS: yes.
      - iOS Safari: only 26+ (AudioEncoder shipped in Safari 26), so probe at runtime.
    - **Fix:** when AAC is missing, output a silent MP4 plus the note and the trending-sound tip. Never ship Opus-in-MP4 to users (Instagram/TikTok acceptance is uncertain).
    - Add a **test-only** option `audioCodec:'opus'`, so QA can exercise the AudioData → AudioEncoder → muxer path in headless Chrome (Opus is supported there).

12. **[MAJOR] Defer path B (MediaRecorder real-time).** It is a second, playback-driven renderer with its own sync bugs, and it is roughly 400 lines. All target phones have `VideoEncoder` H.264 (Chrome Android and iOS 16.4+ WebKit, including the Claude iOS app and the Instagram in-app browser).
    **Fix:** move it to nice-to-have. MVP: with no WebCodecs H.264, show error E-ENC with the "open in updated Chrome/Safari" message.

13. **[MAJOR] Frame seeking is inaccurate and slow.**
    - Quantising to `round(t·30)/30` and seeking there hits the previous frame ~33 % of the time (measured).
    **Fix:**
    - Seek to the frame **centre**: `(floor(t·fps)+0.5)/fps`.
    - Remove the unconditional rVFC 80 ms race; it costs ~67 ms/frame, i.e. +40 s per reel, in Chrome. Use `seeked` only on Chromium. On WebKit, register rVFC *before* setting `currentTime` and race it against 50 ms, because Safari 26 fixed several seek-accuracy bugs while older iOS can show stale frames.
    - Skip the seek when the target frame equals the currently presented frame.
    - Make the pool 2 handles (iOS hardware-decoder limits), not 3. A transition between two windows of the *same* item uses both handles.
    - Refresh the background blur only every 2nd frame (it is low-frequency).
    - Expected cost: ≈60–100 ms/frame for 1080p sources, so a 16 s reel takes ~35–60 s on desktop. 4K iPhone sources are ~2× slower; that is acceptable with progress plus preview.

14. **[MINOR] VideoFrame hygiene.** `new VideoFrame(canvas,{timestamp,duration,alpha:'discard'})`; `close()` in `finally`. Keep `encodeQueueSize` ≤ 4 using the `dequeue` event with a 10 ms polling fallback. Close and release the encoders, muxers and `<video>` elements on abort. Set canvas width/height to 0 on dispose, because iOS has a hard total-canvas-memory cap.

15. **[MAJOR] Background/visibility behaviour is not handled for path A.** Chrome reclaims codecs in background tabs, and iOS suspends the page.
    **Fix:**
    - Request a Wake Lock (try/catch) during render.
    - On `visibilitychange→hidden`, keep going. On an encoder `error`, or if the page comes back after a reclaim, show **"הייצוא נעצר כי המסך נסגר"** with a one-tap "נסי שוב" that restarts the render. Restarting is cheap because the storyboard is cached.

### Input formats & ingest

16. **[BLOCKER for real users] The geometry ignores the most common real input: 9:16 portrait phone video.** The layout is tuned to the 1080×960 testdata. For portrait sources:
    - text positions such as `below_card = card.bottom+110` land off-canvas,
    - 3:4 photos (930×1240 card) leave no room above the card for the hook,
    - portrait before/after pairs can't be "stacked".
    **Fix (in v2 §8.4):** three explicit layout modes, chosen by source aspect:
    - `full`: 9:16 cover when crop ≤ 6 % per axis.
    - `card`: everything else.
    - before/after: `ba_stack` (landscape pairs) or `ba_side` (portrait pairs, **before on the right** for RTL reading).
    - Text-zone resolution: above/below the card when there is ≥ 190 px of space; otherwise overlay with a scrim, choosing the zone that overlaps the focus rect least.

17. **[MAJOR] Unsupported files: plan for iPhone HEVC .mov and HEIC.**
    - HEVC: in Chrome for Testing the error is code 4 (measured). Chrome on Android/desktop decodes HEVC only with platform hardware support. iOS Safari decodes it.
    - **Fix:** detect via the `error` event, `videoWidth===0`, or the 8 s metadata timeout, then mark the item unsupported with a specific message: **"הסרטון {name} בפורמט שהדפדפן הזה לא מצליח לפתוח (כנראה HEVC). פתרון מהיר: באייפון – הגדרות › מצלמה › פורמטים › 'הכי תואם', או שלחי את הסרטון לעצמך בוואטסאפ ושמרי מחדש."**
    - Rotation metadata is handled by the browser (measured). Do not rotate manually.
    - Stills: decode with `createImageBitmap(file,{imageOrientation:'from-image', resizeWidth/Height ≤ 2160 long side})` to cap memory (12 MP photos are 48 MB each as RGBA).

18. **[MAJOR] Real uploads often contain one long continuous video** (the whole treatment, 30–120 s) rather than many 3 s clips. The categorisation "first ⌈n/2⌉ items = process" then fails completely.
    **Fix:** categorise **per segment**, not per item. Use the relative position within the item as a prior (first 70 % → process, last 30 % → result), plus `eyeOpen` (an open eye means result, closed with pads means process) and `lashDensity`. For chronology use `file.lastModified` when the values are distinct; otherwise use selection order.

### Analysis thresholds (overfitting)

19. **[MAJOR] The thresholds are fitted to 8 test files.**
    - `skin < 0.35 → drop irrelevant` will drop real process shots. White under-eye pads, tape, gloves and pink/cool ring-light casts cut YCrCb skin coverage, and darker skin tones fall outside Cr 135–180.
    **Fix:**
    - Hard drop only at `skin < 0.22`. The baby clip measures 0.17–0.20, so it is still dropped; lash footage measures 0.67–0.95.
    - Between 0.22 and 0.45: no drop, relevance penalty only.
    - Never drop as irrelevant when the AI says the item is treatment-related.
    - Relative blur: apply only when ≥ 3 videos are kept, and never drop the sharpest remaining result item.
    - Let the user "un-drop" an item from the result screen (mark it and recreate).
    - Document that every threshold is provisional; v2 lists them in one `TUNING` object so they can be tuned from field data.

20. **[MINOR] The catch-light eye-open proxy fails without a ring light.** The spec already makes it neutral when max catch < 5, which is good. In addition, closed-eye windows in *process* items must not be penalised, since the eye is always closed during application.

### AI layer & prompts

21. **[MAJOR] Classification sends 3 images × 24 candidates = 72 images.** That is slow on the "default" tier, the image limit per call is unknown, and the image↔id mapping is fragile.
    **Fix:**
    - Send **one contact-strip JPEG per candidate**: 3 frames side by side, ≤ 1200×400, with the id burned into the top-left corner ("c3").
    - At most 16 candidates; batches of `min(maxCount, 8)`; at most 2 calls.
    - bbox is requested relative to the **middle panel**.
    - Use `sample.json`, and on `invalid_json` try one local extraction from `e.text`.
    - Run the copy call **concurrently** with classification. The platform runs "a couple at once". The recipe is chosen from the heuristic analysis first.

22. **[MAJOR] The copy prompt has no examples of good vs. bad Hebrew and asks for one hook only.**
    **Fix:**
    - Ask for **3 hook options** (the app picks one by variety and validation, so it is more robust).
    - Include 4 good examples of short spoken Israeli Hebrew and 3 anti-examples (translated-English, formal).
    - Hard caps: hook ≤ 7 words total, ideally 3–5.
    - Make the first caption line equal the hook.
    - 5–8 hashtags, not 12–18. Instagram's own current guidance is 3–5, and long hashtag walls look spammy.

### Copy guard

23. **[MAJOR] The forbidden regex is substring-based and breaks valid Hebrew.**
    - `יום` matches `היום` and rejects the bank's own string "היום על הכיסא…".
    - `שנה` matches `משנה`; `בריא` matches `בריאה`.
    **Fix:**
    - Tokenise on whitespace/punctuation, strip up to 2 Hebrew prefix letters (ו ה ב ל מ ש כ), and match **whole tokens** against lemma lists, with a small allow-list (משנה, משנים, …) for prefix-stripping false positives. Keep `\d`, `₪`, `%` as character rules.
    - Time units (שבוע/ות, חודש/ים, שנה/שנים, שעה/שעות/שעתיים, ימים, יומיים, דקות) and number words are forbidden; singular "יום" is fine.
    - Exempt tokens that appear in the facts.

24. **[MAJOR] Bidi: lines that start with Latin ("POV: …") render as ":POV" in an RTL canvas.** The colon resolves RTL.
    **Fix:** at draw time (after validation), replace a leading Latin run plus punctuation with `run + '‎'` (LRM). Never store the LRM in the copy itself. Unit-test that the measured POV run is the right-most glyph run.

25. **[MAJOR] The text safe zone is violated by construction.** Text centred at x = 540 with max width 820 spans 130–950, which exceeds the content box edge at 940; criterion A7 would fail on long lines.
    **Fix:** centre text at **x = 520** with max width **780** (130–910).

26. **[MINOR] The typewriter effect on centred RTL text jitters**, because the growing string re-centres each frame.
    **Fix:** lay out the full line once. Reveal by clipping from the line's right edge, with width equal to `measureText(prefix)`.

### Faithfulness

27. **[MAJOR] Decide the colour correction now: OFF, and removed from MVP.**
    - Even "mild global exposure/WB" changes how the lashes and skin look.
    - It makes before/after comparisons harder to defend, and it complicates the guard.
    - It would make the strongest honest hook in this niche, **"בלי פילטר"**, untrue.
    - It needs a `ctx.filter` probe that behaves differently per UA.
    The blurred, darkened *background* copy stays, because it is not the treatment.
    Also:
    - **grain** and **lightLeak** must never overlap the card on result/after beats. In MVP, lightLeak is allowed only on the end card and on transitions; grain is cut.
    - **The zoom cap is good**, but compute it from the *source pixels actually available*: `zMax = min(1.5, 1.25·srcCropW/cardW)`.

### Marketing quality

28. **[MAJOR] The hooks are soft and some are awkward.**
    - "אמא?" and "שעה אחת" are weak; the latter also implies a duration.
    - Several angles open with a 3 s static *before* still (ba_reveal), which is a scroll-away.
    **Fix:**
    - The first 1.5 s strategy is: the strongest frame first (an open-eye result or a macro with motion), a punch-in or Ken Burns moving from frame 0, the hook text fully visible by frame 8, and **the hook text persisting ≥ 1.8 s across the first cut**.
    - The ba_reveal opening is ≤ 1.5 s, using a fast push-in plus "חכי לסוף".
    - New angles: `stop_scroll` ("רגע, אל תגללי"), `no_filter` ("אפס פילטרים. / רק ריסים."), plus improved POV lines.
    - Add a DM-keyword CTA ("כתבי לי 'ריסים' בהודעה") and a comment-bait variant.
    - The end card is **2.0 s**, not 2.5–3.0 s. It is a retention killer, and reels loop.

29. **[MINOR] Text-on-screen readability.** Each text must stay ≥ max(1.0 s, 0.35 s + 0.06 s × chars). Beat text ≤ 5 words; hook ≤ 7 words.

30. **[MINOR] Synth music will sound "cheap" next to trending audio.** That is honest, and it is mitigated by the silent version plus the sound tip. MVP builds 3 good moods instead of 5 mediocre ones.

### UX (phone-first, 3 steps)

31. **[MAJOR] Screen 1 is too busy for a phone.**
    - A 4-option chip row under *every* tile.
    - Style, music and handle options.
    - A visible "facts" field and AI notes.
    **Fix:**
    - Screen 1 = one big "בחירת סרטונים ותמונות" button, then a clean grid, then a sticky **"צרי ריל ✨"** button.
    - Tapping a tile opens a bottom sheet with לפני / אחרי / להוציא / ביטול. A small badge shows the mark.
    - Everything else (facts, style, music, handle) sits in one collapsed "אפשרויות" section.
    - Screen 3 = video, one big "שמירת הסרטון", "עוד גרסה", and the caption card. Everything else is collapsed.
    - Editor-lite is deferred; "עוד גרסה" plus the options cover variety.

32. **[MINOR] Saving on phones.** In the Claude iOS app, `downloads.save` opens the share sheet. The tip under the button should say **"בחלון שנפתח בחרי 'שמירת וידאו' כדי שיופיע בגלריה"**. On `host_unavailable` (some Android app versions), the message is to open in a browser.

### Test hook / QA

33. **[BLOCKER] The test hook can't be automated as specified.**
    - `getBlob()` returns a Blob, which can't cross Playwright's `evaluate`.
    - `setFiles` needs File objects.
    - `file://` taints the canvas.
    - There is no way to read codec support or to render one frame.
    **Fix:** `window.__haniTest` with:
    - `loadFromUrls`
    - `run`
    - `getResultBase64(which, offset, len)` (chunked)
    - `renderFrame(f)` → PNG dataURL
    - `caps()`
    - `unit()`
    - JSON-serialisable analysis and storyboard (no Maps, Files or typed arrays)
    - QA serves over http://localhost
    Full API in v2 §16.

34. **[MAJOR] The acceptance criteria only cover the 1080×960 testdata.**
    **Fix:** add generated clips: portrait 1080×1920, rotation metadata, HEVC (must yield `unsupported` with the HEVC message), a 4K performance clip, and one long 30 s clip. The ffmpeg commands are given in v2.

### Scope

35. **[BLOCKER for quality] v1 is not buildable at high quality in one pass at ~2500–4000 lines.**
    Rough count:
    - 6 recipes ~900
    - 5 synth moods with 15 instruments ~900
    - user-audio beat tracking ~250
    - MediaRecorder path ~400
    - editor-lite ~250
    - clip-audio ASMR mix ~150
    - colour fix ~80
    - analysis, AI, copy, compositor, encoder, UI and guard ~3000
    Total: ≈ 6000+ lines.

    **Cut for MVP (explicitly deferred):**
    - MediaRecorder path B
    - user audio upload and beat detection
    - ASMR clip-audio mix (testdata has no audio anyway)
    - editor-lite
    - recipes `diary` and `glowup`
    - moods `emotional_piano` and `tiktok_bounce`
    - colour correction (removed entirely)
    - grain, blushWipe, lightLeakCut
    - the MP4-demux/VideoDecoder fast path

    **MVP keeps:**
    - 4 recipes (pov, ba_reveal, countdown, calm_process)
    - 3 moods + silent
    - AI classify + copy with bank fallback
    - the variety engine
    - WebCodecs H.264 (+AAC when available) with the dual silent muxer
    - the guard and the test hook

    Target: ≈ 3500 lines JS.

### Smaller issues

36. **[MINOR]** The seed formula `Date.now() ^ (n·2654435761)` mixes >32-bit values. Use `(Date.now() >>> 0) ^ Math.imul(n+1, 2654435761)) >>> 0`.
37. **[MINOR]** `localStorage` throws in an opaque-origin sandbox. The in-memory fallback is fine; keep it silent (no UI message), and accept that variety history then lasts one session.
38. **[MINOR]** The logo is 520 px; the end card drew it at 560 px (upscaled). Draw it at 480 px.
39. **[MINOR]** `E-FEW` stretched 3 s of footage to 15 s by reuse, which looks bad.
    **Fix:** if usable footage + 2 × stills < 6 s, show "צריך עוד קצת חומר" with "צרי בכל זאת".
40. **[MINOR]** The ba_reveal `before` hook was 3 s; it is now 1.5 s (see 28). The countdown hook digits are app-made; keep that exemption explicit in the guard.
41. **[MINOR]** Draw log: sample every 15 frames plus beat starts plus the **first and last frame of every beat**. A3/A6 need srcTime at boundaries.

---

## C. Open risks after v2
1. **iOS Safari < 26 has no AudioEncoder**, so the reel is silent there; a MediaRecorder audio fallback is deferred. Verify on her actual phone (iOS version) first.
2. **Seek-based decode speed on 4K HEVC iPhone footage**: expect 60–120 s per reel on a phone. The v1.1 fix is an in-page MP4 demux plus `VideoDecoder`.
3. **HEVC on Android Chrome without a hardware decoder**: the user gets a clear message, but there's friction.
4. **Heuristic categorisation without AI** is still weak on arbitrary uploads; the transparency list plus marks are the safety net.
5. **The platform's `sample` image limit and latency are unknown until runtime.** Classification may take 20–60 s; the skip button caps the pain.
6. **Instagram's re-encode** may soften fine lash detail. 10 Mbps High@L4.0 is within spec; nothing more to do client-side.
