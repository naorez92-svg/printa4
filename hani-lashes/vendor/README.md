Local assets to INLINE into index.html as base64 data URIs (no CDN needed; CDNs are also unreachable from this sandbox):
- heebo-400/700/900.woff2, frank-ruhl-libre-900.woff2, suez-one-400.woff2 : Hebrew+Latin merged fonts (family names to use in @font-face: Heebo, Frank Ruhl Libre, Suez One)
- great-vibes-400.woff2 : Latin script font (Great Vibes) for wordmark accents
- mp4-muxer.js : mp4-muxer v5.1.3 UMD build (global `Mp4Muxer`), inline in a <script>
- logo_circle.webp : 520px circular Hani logo with transparent corners
Use a build script (e.g. build.py) that takes src/index.src.html with placeholders and writes dist/index.html with everything inlined.
