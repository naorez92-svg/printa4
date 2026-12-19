#!/usr/bin/env python3
"""Build dist/index.html: inline vendor fonts, logo, mp4-muxer (classic script) and app JS. Stdlib only."""
import base64, os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
VENDOR = os.path.join(ROOT, 'vendor')
DIST = os.path.join(ROOT, 'public')


def b64(name):
    with open(os.path.join(VENDOR, name), 'rb') as f:
        return base64.b64encode(f.read()).decode('ascii')


def main():
    html = open(os.path.join(SRC, 'index.src.html'), encoding='utf-8').read()
    js_dir = os.path.join(SRC, 'js')
    parts = []
    for fn in sorted(os.listdir(js_dir)):
        if fn.endswith('.js'):
            parts.append(open(os.path.join(js_dir, fn), encoding='utf-8').read())
    app = '\n'.join(parts)
    if '</script' in app.lower():
        sys.exit('app JS contains </script')

    muxer = open(os.path.join(VENDOR, 'mp4-muxer.js'), encoding='utf-8').read()
    lines = muxer.split('\n')
    kept = [l for l in lines if not (l.strip().startswith('//') and re.search(r'https?://', l))]
    removed = len(lines) - len(kept)
    if removed != 2:
        print(f'warning: expected to remove 2 URL comment lines from the muxer, removed {removed}')
    muxer = '\n'.join(kept)
    if '</script' in muxer.lower():
        sys.exit('muxer contains </script')

    assets = {
        '"__FONT_HEEBO_400__"': b64('heebo-400.woff2'),
        '"__FONT_HEEBO_700__"': b64('heebo-700.woff2'),
        '"__FONT_HEEBO_900__"': b64('heebo-900.woff2'),
        '"__FONT_FRANK_900__"': b64('frank-ruhl-libre-900.woff2'),
        '"__FONT_SUEZ_400__"': b64('suez-one-400.woff2'),
        '"__FONT_GREATVIBES_400__"': b64('great-vibes-400.woff2'),
        '"__LOGO_WEBP__"': b64('logo_circle.webp'),
    }
    for k, v in assets.items():
        if k not in app:
            sys.exit(f'placeholder {k} missing from app JS')
        app = app.replace(k, '"' + v + '"')

    out = html.replace('/*__MP4MUXER_JS__*/', muxer).replace('/*__APP_JS__*/', app)

    # assertions
    for ph in ['__MP4MUXER_JS__', '__APP_JS__', '__FONT_', '__LOGO_WEBP__']:
        if ph in out:
            sys.exit(f'placeholder left: {ph}')
    urls = re.findall(r'https?://[^\s"\'<>)]*', out)
    bad = [u for u in urls if not (u.startswith('http://www.w3.org/2000/svg') or u.startswith('https://www.beshvili.com/hani/') or u.startswith('https://hani.beshvili.com/hani/') or u.startswith('https://gywpdzkvkdisonuzhsib.supabase.co/functions/v1/') or u.startswith('https://calendar.google.com/calendar/render') or u.startswith('https://wa.me/'))]
    if bad:
        sys.exit(f'external URLs left in output: {bad[:5]}')
    for pat in ['ctx.filter', '.filter =', 'getContext(\'webgl', 'getContext("webgl', 'Math.random(', 'ctx.rotate(', 'putImageData']:
        if pat in app:
            sys.exit(f'forbidden pattern in app code: {pat}')
    # Mp4Muxer must be in a classic script that precedes the module
    i_mux = out.find('var Mp4Muxer')
    i_mod = out.find('<script type="module">')
    if not (0 < i_mux < i_mod) or out.rfind('<script>', 0, i_mux) < 0:
        sys.exit('Mp4Muxer is not in a classic script before the app module')

    os.makedirs(DIST, exist_ok=True)
    data = out.encode('utf-8')
    if len(data) >= 1.5 * 1024 * 1024:
        sys.exit(f'output too large: {len(data)} bytes')
    with open(os.path.join(DIST, 'index.html'), 'wb') as f:
        f.write(data)
    print(f'dist/index.html: {len(data):,} bytes ({len(data)/1024:.1f} KB)')


if __name__ == '__main__':
    main()

# also publish to the live Bishvili site: https://www.beshvili.com/hani/
import shutil as _sh
_live = os.path.join(ROOT, '..', 'beshvili', 'public', 'hani')
os.makedirs(_live, exist_ok=True)
_sh.copy(os.path.join(DIST, 'index.html'), os.path.join(_live, 'index.html'))
