import json,sys,os
from playwright.sync_api import sync_playwright
import urllib.request as u
tk=json.load(open('/tmp/toks.json')); os.makedirs('/home/claude/shots/ink',exist_ok=True)
get=lambda p,r='admin':json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api'+p,headers={'Authorization':'Bearer '+tk[r]})))
import io,hashlib
def fake(r):
    from PIL import Image,ImageDraw
    if 'thumbnail' in r.request.url:
        h=hashlib.md5(r.request.url.encode()).digest(); im=Image.new('RGB',(480,360),(h[0]//2+100,h[1]//2+100,h[2]//2+100)); d=ImageDraw.Draw(im); [d.rectangle((40,40+i*40,40+h[i]*1.5,60+i*40),fill='white') for i in range(7)]; b=io.BytesIO(); im.save(b,'JPEG'); r.fulfill(body=b.getvalue(),content_type='image/jpeg')
    else: r.fulfill(body='<body style="background:#333;color:#fff;font:30px sans-serif;display:grid;place-items:center;height:90vh">Drive file',content_type='text/html')
def shots(jobs,phone,theme='dark',sheet=None,cols=4):
    from PIL import Image
    ims=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(); vp=dict(width=390,height=844) if phone else dict(width=1440,height=900)
        for role,path,*do in jobs:
            c=b.new_context(viewport=vp,device_scale_factor=1.5 if phone else 1,is_mobile=phone,has_touch=phone); c.add_init_script(f"localStorage.setItem('fm_style',localStorage.getItem('fm_style')||'classic');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_look','{theme}')"); g=c.new_page(); c.route('**://drive.google.com/**',fake)
            g.on('pageerror',lambda e:print('ERR',path,e)); g.on('console',lambda m:m.type=='error' and 'WebSocket' not in m.text and print('CON',path,m.text[:200]))
            g.goto('http://localhost:5173'+path); g.wait_for_timeout(2200)
            for d in do: d(g); g.wait_for_timeout(700)
            f=f'/tmp/s{len(ims)}.png'; g.screenshot(path=f); ims.append(Image.open(f).convert('RGB')); c.close()
    w,h=ims[0].size; cols=min(cols,len(ims)); o=Image.new('RGB',(w*cols+10*(cols-1),(h+10)*-(-len(ims)//cols)),'#888')
    for i,m in enumerate(ims): o.paste(m,((w+10)*(i%cols),(h+10)*(i//cols)))
    o.thumbnail((2000,2000)); o.save(sheet,quality=88)
