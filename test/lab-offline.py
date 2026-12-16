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
 assert '環蝕　／　超大型機 ORRERY と交戦' in p.locator('#start figure:visible').inner_text()
 for i in range(1,8):
  p.tap(f'label[for=cut{i}]')
  assert p.locator('#start figure:visible img').evaluate('img=>img.naturalWidth===640&&img.naturalHeight===360')
  assert p.locator('#start figure:visible').count()==1
 assert '撃破　／　主環が砕け、墜落の衝撃が甲板を走る' in p.locator('#start figure:visible').inner_text()
 p.goto(Path('replay.html').resolve().as_uri())
 assert 'AT–12 S　一騎打ち' in p.locator('#start figure:visible').inner_text()
 p.tap('label[for=cut7]')
 assert '溜め斬りで撃破、甲板を走る衝撃波' in p.locator('#start figure:visible').inner_text()
 p.goto(Path('fitting.html').resolve().as_uri())
 assert 'AT–12 S　飛行装備' in p.locator('#start figure:visible').inner_text()
 p.tap('label[for=cut7]')
 assert '六枚のフィンから誘導レーザーを放つ' in p.locator('#start figure:visible').inner_text()
 print('Mission + duel + equipment offline galleries OK')
 b.close()
