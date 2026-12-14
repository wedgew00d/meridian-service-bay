"""Ensure the motion attachment shows its own seven WebGL stills without JS or network."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(java_script_enabled=False,viewport={'width':390,'height':844},has_touch=True)
 p.route('https://**',lambda r:r.abort())
 p.goto(Path('motion.html').resolve().as_uri())
 assert 'FLIGHT DECK' in p.title()
 assert '空中ステップから斜めに降下しながら照射' in p.locator('#start figure:visible').inner_text()
 for i in range(1,8):
  p.tap(f'label[for=cut{i}]')
  assert p.locator('#start figure:visible img').evaluate('img=>img.naturalWidth===640&&img.naturalHeight===360')
  assert p.locator('#start figure:visible').count()==1
 assert '高い位置から降下照射' in p.locator('#start figure:visible').inner_text()
 print('Seven offline poses OK')
 b.close()
