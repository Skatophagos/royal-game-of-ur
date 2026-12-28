#!/usr/bin/env python3
"""The 1200 x 630 link-preview image, made from the page itself (needs playwright). Run after node build.js."""
import asyncio, base64, os
from playwright.async_api import async_playwright
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
font = lambda f: base64.b64encode(open(f'{here}/fonts/{f}.woff2', 'rb').read()).decode()
GAME = """(() => { const s = Engine.start('ur', 0); s.p = [[8, 4, 2, 11, 13, 0, 0], [6, 9, 3, 14, 15, 0, 0]]; s.t = 0;
  localStorage.setItem('ur-twenty-squares', JSON.stringify({ lang: 'en', mode: 'ai', g: 'ur', route: false, games: { aiur: { n: 1, s, h: [{ n: 1, ev: { k: 'start', t: 0 } }] } } })); })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 1240, 'height': 900}, device_scale_factor=2); pg = await c.new_page()
        await pg.goto('file://' + here + '/index.html'); await pg.evaluate(GAME); await pg.reload(); await pg.wait_for_timeout(600)
        await pg.add_style_tag(content='#path{display:none}.pc.can .ring{opacity:0!important}'); 
        svg = await pg.evaluate("(() => { const s = document.querySelector('#board').cloneNode(true); s.removeAttribute('id'); s.querySelectorAll('#path,#tgts,#ghost,.ring').forEach(e => e.remove()); return s.outerHTML })()")
        q = await b.new_page(viewport={'width': 1200, 'height': 630})
        await q.set_content(f'''<style>@font-face{{font-family:A;font-weight:800;src:url(data:font/woff2;base64,{font('alegreya-sans-latin-800-normal')})}}@font-face{{font-family:A;font-weight:400;src:url(data:font/woff2;base64,{font('alegreya-sans-latin-400-normal')})}}
          body{{margin:0;width:1200px;height:630px;background:#1a3a8a;color:#f7ecd2;font-family:A;position:relative;overflow:hidden}}h1{{position:absolute;left:52px;top:128px;margin:0;font:800 74px/.96 A;color:#f7ecd2;width:360px}}
          p{{position:absolute;margin:0;font:400 27px/1.28 A}}#t{{left:54px;top:300px;width:350px;text-wrap:balance;color:#dfe5f7}}#u{{right:52px;bottom:28px;font-size:23px;color:#f0dfba}}
          svg{{position:absolute;left:424px;top:46px;width:744px;height:490px}}.pc{{transition:none!important}}</style><h1>The Royal Game of Ur</h1>
          <p id="t">Play it, learn it step by step, read the clay tablet with its rules, and change what the rules leave open.</p>{svg}<p id="u">koprophagos.neocities.org/royal-game-of-ur</p>''')
        await q.evaluate('document.fonts.ready'); await q.wait_for_timeout(300); await q.screenshot(path=here + '/royal-game-of-ur-card.png'); await b.close()
asyncio.run(main())
