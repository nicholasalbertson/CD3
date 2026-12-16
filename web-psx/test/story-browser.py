"""Private fixture, exercises production touch handlers plus true page reload.
Run a static server from web-psx on 8767; Playwright and WebKit (or ENGINE=chromium) required.
"""
import os, re
from playwright.sync_api import sync_playwright
from pathlib import Path
fixture = '''
window.__storyTest = {
  boss() {
    S.enterFloor(g,3);
    Object.assign(g.hero,{x:15,y:8,face:[0,-1]});
    g.lumi.down=true;
    Object.assign(g.enemies[0],{hp:30,aware:true});
    buildLevel();
  },
  prepFinalAttack() { g.hero.atk=200; g.rng=()=>0.5; },
  orrin() {
    S.enterTown(g); S.enterInterior(g,'elder'); buildLevel();
    const n = g.map.npcs.find(n=>n.id==='elder');
    if(n) Object.assign(g.hero,{x:n.x,y:n.y+1,face:[0,-1]});
    talk('elder');
  },
  top: () => topUi()?.title ?? topUi()?.pages?.[topUi()?.page]?.text ?? null,
  glyph: () => strikeGlyph.visible,
};
'''
with sync_playwright() as p:
    engine=os.getenv('ENGINE','webkit')
    b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),
        args=['--no-sandbox','--enable-webgl','--ignore-gpu-blocklist','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=1)
    page=ctx.new_page()
    errs=[]
    page.on('pageerror',lambda e:errs.append(str(e)))
    page.add_init_script("""if (!localStorage.getItem('ashlantern_psx_save')) localStorage.setItem('ashlantern_psx_save', JSON.stringify({seen:{intro:true}}));
    localStorage.setItem('ashlantern_psx_settings', JSON.stringify({tips:false,music:false,sfx:false,bloom:false,shadows:false}));""")
    raw=(Path(__file__).resolve().parents[1]/'src/game.js').read_text()
    page.route(re.compile(r'/src/game\.js(?:\?.*)?$'), lambda r:r.fulfill(content_type='text/javascript', body=raw+fixture))
    base='http://127.0.0.1:8767'
    page.goto(base,wait_until='load')
    page.wait_for_function('window.__storyTest')
    page.tap('#title')
    page.evaluate('window.__storyTest.boss()')
    page.tap('#bWait')
    page.wait_for_function('window.__storyTest.glyph()')
    assert page.evaluate('window.__ashlantern.g.enemies[0].strikeTile.y')==8
    page.screenshot(path='warden-windup.png',timeout=12000)
    page.wait_for_timeout(450)
    page.evaluate('window.__storyTest.prepFinalAttack()')
    page.tap('#bAtk')
    page.wait_for_function('window.__storyTest.top()?.includes("Lantern Hollow is clear")')
    page.reload(wait_until='load')
    page.wait_for_function('window.__ashlantern.g.save.story?.warden')
    page.tap('#title')
    page.evaluate('window.__storyTest.orrin()')
    for _ in range(12):
        if page.evaluate('window.__storyTest.top()')=='Remember the watch': break
        page.tap('#bOk')
    assert page.evaluate('window.__storyTest.top()')=='Remember the watch'
    page.screenshot(path='orrin-story-choice.png',timeout=12000)
    page.tap('#bOk')
    page.wait_for_function('window.__ashlantern.g.save.story?.choice === "archive"')
    page.reload(wait_until='load')
    page.wait_for_function('window.__ashlantern.g.save.story?.choice === "archive"')
    assert not errs, errs
    print('PASS: browser touch viewport 390×844; real canvas windup, attack interruption, Orrin choice and save/reload. No page errors.')
    b.close()
