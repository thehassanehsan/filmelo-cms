import sys,json; sys.path.insert(0,'/home/claude/ink'); from look import *
from PIL import Image
role,style,ph,theme,lv=sys.argv[1],sys.argv[2],sys.argv[3]=='p',sys.argv[4],int(sys.argv[5]); ims=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(); c=b.new_context(viewport=dict(width=390,height=800) if ph else dict(width=1280,height=800),is_mobile=ph,has_touch=ph); c.add_init_script(f"localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_style','{style}');localStorage.setItem('fm_look','{theme}');localStorage.setItem('fm_tour','1')"); g=c.new_page(); g.goto('http://localhost:5173/'+role); g.wait_for_timeout(2000); g.locator('[data-tour=tour]:visible').first.click(); g.wait_for_timeout(700); g.screenshot(path='/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB')); g.locator('.tour-level').nth(lv).click()
    for i in range(20):
        g.wait_for_timeout(2600)
        if g.locator('.tour-start').count(): break
        g.screenshot(path='/tmp/x.png'); ims.append(Image.open('/tmp/x.png').convert('RGB')); t=g.locator('.tour-next').inner_text(); g.locator('.tour-next').click()
        if 'type' in t.lower() or 'paste' in t.lower(): g.wait_for_timeout(300); g.locator('.tour-next').click()
w,h=ims[0].size; cols=6 if ph else 4; o=Image.new('RGB',((w+8)*cols,(h+8)*-(-len(ims)//cols)),'#888')
for i,m in enumerate(ims): o.paste(m,((w+8)*(i%cols),(h+8)*(i//cols)))
o.thumbnail((2000,2000)); o.save(sys.argv[6],quality=86)
