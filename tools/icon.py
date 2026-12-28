"""Draws windows/ur.ico from the page's own icon. Needs playwright (with chromium) and Pillow."""
import io, re, sys, urllib.parse
from PIL import Image
from playwright.sync_api import sync_playwright
svg = urllib.parse.unquote(re.search(r'rel="icon" href="data:image/svg\+xml,([^"]+)"', open('build.js', encoding='utf8').read()).group(1))
out = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for n in (16, 20, 24, 32, 40, 48, 64, 128, 256):
        pg = b.new_page(viewport={'width': n, 'height': n})
        pg.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{n}px;height:{n}px}}</style>{svg}')
        out.append(Image.open(io.BytesIO(pg.screenshot(omit_background=True)))); pg.close()
    b.close()
out[-1].save('windows/ur.ico', sizes=[i.size for i in out], append_images=out[:-1])
