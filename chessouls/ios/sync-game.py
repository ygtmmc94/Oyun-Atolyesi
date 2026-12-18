from pathlib import Path
import re

ios = Path(__file__).resolve().parent
page = (ios.parent / 'ChesSouls.html').read_text()
page = re.sub(r"@import url\('https://fonts\.googleapis\.com/[^\n]+\n", '', page)
mobile_css = """
.site { padding:0 8px; }
.mast { height:49px; }
.prelude { padding:8px 0 6px; }
.arena { height:max(350px,calc(100svh - 162px)); }
.controls,main footer,#battleRules,#roomRules { display:none; }
.touch { gap:4px; margin-top:5px; flex-direction:column; }
.touch>div { gap:4px; }
.touch button { min-height:44px; font-size:12px; touch-action:none; }
body { -webkit-user-select:none; user-select:none; }
"""
page = page.replace('</style>', mobile_css + '\n</style>', 1)
page = page.replace("""$('touch').addEventListener('pointerdown'""", """const touchDirections={up:'ArrowUp',right:'ArrowRight',down:'ArrowDown',left:'ArrowLeft'};
$('touch').addEventListener('pointerdown'""", 1)
page = page.replace('event.preventDefault();button.setPointerCapture(event.pointerId);act(button.dataset.act);', """event.preventDefault();
  button.setPointerCapture(event.pointerId);
  const key=touchDirections[button.dataset.act];
  if(key&&mode!=='turn') keys.add(key);
  act(button.dataset.act);""", 1)
page = page.replace("  if(event.target.dataset.act==='guard') act('guard',true);", """  keys.delete(touchDirections[event.target.dataset.act]);
  if(event.target.dataset.act==='guard') act('guard',true);""", 1)
assert 'const touchDirections=' in page
(ios / 'ChesSouls' / 'Game.html').write_text(page)
