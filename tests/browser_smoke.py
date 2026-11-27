"""Optional: pip install playwright, install Chromium or set CHROMIUM_PATH."""
import json, os, pathlib, shutil
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1400,'height':1000})
    page.on('pageerror',lambda e: errors.append(str(e)))
    try:
        page.goto((root/'lab/ALPHA2059_mechanical_lab_V04.html').as_uri(),wait_until='load')
        load_mode='file URI'
    except Exception as e:
        if 'ERR_BLOCKED_BY_ADMINISTRATOR' not in str(e): raise
        page=browser.new_page(viewport={'width':1400,'height':1000})
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_content((root/'lab/ALPHA2059_mechanical_lab_V04.html').read_text(),wait_until='load')
        load_mode='inline HTML; file URI blocked by browser policy'
    page.wait_for_function('window.lab && window.lab.frames()>0',timeout=20000)
    result=page.evaluate('''() => { const l=window.lab; const before=l.state.phase; document.getElementById('step').click(); const stepped=l.state.phase; for(const m of ['cut','drive','joints','stock'])document.querySelector('[data-mode="'+m+'"]').click(); const select=document.getElementById('inspectMode'); select.value='solo';select.dispatchEvent(new Event('change')); const parts=document.getElementById('partSelect');parts.value='rod-1';parts.dispatchEvent(new Event('change')); const solo=l.visible('rod-1','inspect')&&!l.visible('motor','inspect');select.value='assembly';select.dispatchEvent(new Event('change'));const exp=document.getElementById('explode');exp.value='60';exp.dispatchEvent(new Event('input'));const mod=document.getElementById('variant');mod.value='stock';mod.dispatchEvent(new Event('change'));return {before,stepped,solo,explode:l.state.explode,mod:l.state.mod,mode:l.state.mode,panes:Object.fromEntries(Object.entries(l.panes).map(([k,v])=>[k,v.gl?'webgl':v.ctx?'cpu':'none']))}; }''')
    page.wait_for_timeout(350)
    result['errors']=errors
    result['load_mode']=load_mode
    result['pass']=result['stepped']==5 and result['solo'] and result['explode']==60 and result['mod']=='stock' and not errors and all(v!='none' for v in result['panes'].values())
    result['scope']='Smoke checks only; no pixel-level or mechanical collision validation.'
    (root/'tests/browser_results.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))
    browser.close()
    assert result['pass']
