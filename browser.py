import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
 for w,h in [(320,568),(390,844),(430,932),(1280,800)]:
  p=b.new_page(viewport=dict(width=w,height=h),has_touch=True)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(3500)
  p.on('dialog',lambda d:d.accept())
  p.goto('http://localhost:8080')
  def tap(s):p.locator(s).first.tap()
  def check():
   assert not errors,errors
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  check()
  tap('#settings');tap('#fast')
  if w==430:tap('#jack')
  tap('#reset')
  tap('#coach');tap('text="Pick"')
  check();assert p.locator('#actions').bounding_box()['y']+46<=h;p.screenshot(path=f'/tmp/{w}.png',full_page=True)
  tap('#hand button');p.reload()
  assert p.locator('.chosen').count()==1
  tap('#hand button:not(.chosen)');tap('#actions button')
  for i in range(30):
   check()
   p.wait_for_selector('#actions button:enabled,#hand button:enabled')
   if p.locator('text="Hand analysis"').count():break
   if i==3:p.screenshot(path=f'/tmp/trick{w}.png',full_page=True)
   tap('#actions button:enabled,#hand button:enabled')
  tap('text="Hand analysis"')
  assert p.locator('details').count()==6
  tap('summary');check();tap('#close')
  tap('#daily');tap('#daily')
  tap('#stats');check();tap('#close');p.reload()
  assert p.locator('text="Hand analysis"').count()
  print(w,'passed',flush=True);p.close()
