import sys; sys.path.insert(0,'/home/claude/ink'); from look import *; from wdload import call,C
ok=bad=0
def T(n,c,x=''):
    global ok,bad
    if c: ok+=1
    else: bad+=1; print('FAIL',n,x)
def raw(m,p,b=None,h={},r='admin'):
    q=u.Request('http://localhost:5000/api'+p,b,{**({'Authorization':'Bearer '+tk[r]} if r else {}),**h},method=m)
    try: x=u.build_opener(u.ProxyHandler({})).open(q); return x.status,x.read(),dict(x.headers)
    except u.HTTPError as e: return e.code,e.read(),dict(e.headers)
W=get(f'/work/{C}'); t0=W['topics'][0]; hid=next(t for t in W['topics'] if not t['shown']); hf=next(f for t in W['topics'] if t['shown'] for f in t['files'] if not f['shown'])
# privacy
mine=get('/work/mine','client'); s=json.dumps(mine)
T('client gets shown only',all(t['shown'] for t in mine['topics']) and all(f['shown'] for t in mine['topics'] for f in t['files']))
T('no hidden title',hid['title'] not in [t['title'] for t in mine['topics']]); T('no folder id','"folder"' not in s); T('hidden file absent',hf['drive_id'] not in s)
other=[c['id'] for c in get('/clients') if c['id']!=C][0]
for r in('client','pro' if 'pro' in tk else [k for k in tk if k not in('admin','client')][0]):
    for m,p,b in(('GET',f'/work/{C}',None),('PUT',f'/work/{C}',b'{"on":false}'),('POST',f'/work/{C}/list',b'{"topics":[]}'),('PUT',f'/work/{C}/topic/{t0["id"]}',b'{"shown":true}'),('POST',f'/work/{C}/refresh',b'{}'),('GET','/music/all',None),('POST','/music?title=x',open('/tmp/one.mp3','rb').read())):
        T(f'{r} {m} {p[:22]} refused',raw(m,p,b,{'Content-Type':'application/json'} if 'music' not in p else {'Content-Type':'application/octet-stream'},r)[0]==403)
    T(f'{r} mine',raw('GET','/work/mine',None,{},r)[0]==(200 if r=='client' else 403))
txt=next((f for t in W['topics'] for f in t['files'] if f['kind']=='text' and not f['shown']),None)
T('client cannot read hidden note',raw('GET',f'/work/file/{txt["id"]}/text',None,{},'client')[0]==404)
T('file in other client',call('PUT',f'/work/{other}/file/{hf["id"]}',{'shown':True})[0]==404); T('topic in other client',call('PUT',f'/work/{other}/topic/{t0["id"]}',{'shown':False})[0]==404)
T('bad list',call('POST',f'/work/{C}/list',{'topics':[{'a':1}]})[0]==400); T('bad id',raw('GET','/work/xyz')[0]==404); T('bad link',call('POST',f'/work/{C}/folder',{'link':'http://evil.com/x'})[0]==400); T('no sign in',raw('GET','/work/mine',None,{},None)[0]==401)
call('PUT',f'/work/{C}',{'on':False}); T('off hides all',get('/work/mine','client')=={'client':None,'topics':[]}); call('PUT',f'/work/{C}',{'on':True})
call('PUT',f'/work/{C}/topic/{t0["id"]}',{'title':'My own name'}); L=json.load(open('/home/claude/private/work-list.json')); call('POST',f'/work/{C}/list',{'topics':L['topics']}); T('edit survives',next(t for t in get(f'/work/{C}')['topics'] if t['id']==t0['id'])['title']=='My own name'); call('PUT',f'/work/{C}/topic/{t0["id"]}',{'title':t0['title']})
# music
for t in json.loads(raw('GET','/music/all')[1])['tracks']: raw('DELETE','/music/'+t['id'])
T('not a song',raw('POST','/music?title=x',b'<html>'*900,{'Content-Type':'application/octet-stream'})[0]==400); T('too big',raw('POST','/music?title=x',b'ID3'+b'0'*(16*1024*1024),{'Content-Type':'application/octet-stream'})[0] in(400,413))
A=open('/tmp/one.mp3','rb').read(); r=raw('POST','/music?title=First%20song',A,{'Content-Type':'application/octet-stream'}); T('upload',r[0]==201,r[:2]); ml=json.loads(raw('GET','/music',None,{},None)[1]); T('public list',len(ml)==1 and set(ml[0])=={'id','title'})
i=ml[0]['id']; f=raw('GET',f'/music/{i}/file',None,{},None); T('whole file',f[0]==200 and f[1]==A); p=raw('GET',f'/music/{i}/file',None,{'Range':'bytes=100-199'},None); T('part',p[0]==206 and p[1]==A[100:200] and p[2]['Content-Range']==f'bytes 100-199/{len(A)}'); p=raw('GET',f'/music/{i}/file',None,{'Range':'bytes=-50'},None); T('tail',p[0]==206 and p[1]==A[-50:]); T('past end',raw('GET',f'/music/{i}/file',None,{'Range':'bytes=99999999-'},None)[0]==416)
T('bad avatar',raw('PUT','/auth/avatar',b'{"skin":99}',{'Content-Type':'application/json'})[0]==400)
# screens
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--autoplay-policy=document-user-activation-required'])
    def page(role,ph=False,style='classic'):
        c=b.new_context(viewport=dict(width=390,height=800) if ph else dict(width=1280,height=850),is_mobile=ph,has_touch=ph); c.add_init_script(f"if(location.protocol=='http:'){{if(!localStorage.getItem('fm_token'))localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_style','{style}');localStorage.setItem('fm_tour','1')}}"); c.route('**://drive.google.com/**',fake); g=c.new_page(); g.on('pageerror',lambda e:T('page error',0,str(e)[:200])); return g
    g=page('admin'); g.goto('http://localhost:5173/admin/music'); g.wait_for_timeout(1500); g.locator('.music-drop input').set_input_files(['/tmp/Second_Song.mp3']); g.wait_for_timeout(1800); T('second listed',g.locator('.song').count()==2); T('title from file',g.locator('.song input').nth(1).input_value()=='Second Song')
    g.mouse.click(1200,600); g.wait_for_timeout(700); T('plays after a tap',g.evaluate("()=>!!document.querySelector('.topbar .music-bars')")); g.locator('.music-top button').first.click(); g.wait_for_timeout(200); T('pop open',g.locator('.music-pop').count()==1); g.locator('.music-pop [aria-label="Turn music off"]').click(); g.wait_for_timeout(300); T('stopped',g.locator('.topbar .music-bars').count()==0); g.locator('.music-pop [aria-label="Turn music on"]').click(); g.wait_for_timeout(500); a=g.locator('.music-pop .music-now').inner_text(); g.locator('.music-pop [aria-label="Next song"]').click(); g.wait_for_timeout(400); T('next changes',g.locator('.music-pop .music-now').inner_text()!=a)
    g.locator('.music-pop input[type=range]').fill('70'); T('volume kept',g.evaluate("localStorage.getItem('fm_music_level')")=='0.7'); g.screenshot(path='/tmp/mu.png')
    g=page('client',True); g.goto('http://localhost:5173/client/work-done'); g.wait_for_timeout(1800); T('no sideways',g.evaluate('document.documentElement.scrollWidth<=innerWidth')); g.get_by_role('button',name='Videos').first.click(); g.wait_for_timeout(500); T('video filter',g.locator('.wd-cell').count()>10); g.locator('.wd-file').first.click(); g.wait_for_timeout(700); T('opens in page',g.locator('.wd-frame.video').count()==1); g.locator('[aria-label="Next file"]').first.click() if g.locator('[aria-label="Next file"]').count() else None; g.locator('.wd-links button').first.click() if g.locator('.wd-links button').count() else None; g.wait_for_timeout(400); g.locator('.wd-sheet .modal-close').click(); g.wait_for_timeout(300); T('closed',g.locator('.wd-sheet').count()==0); g.locator('.wd-find input').fill('villa'); g.wait_for_timeout(400); T('find',0<g.locator('.wd-cell').count()<12); T('no admin tools',g.locator('.wd-desk').count()==0)
    g=page('client'); g.goto('http://localhost:5173/admin/work-done/'+C); g.wait_for_timeout(900); T('client kept out','/client' in g.url,g.url)
    # last task of a project wins it
    P=call('POST','/projects',{'title':'Battle test','client_id':C}); ids=[call('POST','/tasks',{'title':f'Piece {n}','project_id':P['id']})['id'] for n in(1,2)]
    g=page('admin'); g.goto('http://localhost:5173/admin/tasks'); g.wait_for_timeout(2500); call('PUT','/tasks/'+ids[0],{'status':'done'}); g.reload(); g.wait_for_timeout(2200)
    T('no battle yet',g.locator('.battle').count()==0); g.evaluate(f"async()=>{{const {{finished}}=await import('/src/lib/payday.js');const {{api}}=await import('/src/utils/api.js');finished(await api.put('/tasks/{ids[1]}',{{status:'done'}}),{{id:'x'}})}}"); g.wait_for_timeout(2600); T('battle starts',g.locator('.battle').count()==1); g.mouse.click(600,400); g.wait_for_timeout(700); T('tap skips to win',g.locator('.battle.bt-won').count()==1); T('names the project','Battle test' in g.locator('.bt-say').inner_text()); g.locator('.bt-say button').click(); g.wait_for_timeout(700); T('gone',g.locator('.battle').count()==0)
    g=page('admin',True,'feed'); g.goto('http://localhost:5173/admin/character'); g.wait_for_timeout(1500); g.get_by_role('button',name='Surprise me').click(); g.wait_for_timeout(300); T('save offered',g.locator('.maker-save').count()==1); g.locator('.edit-save').click(); g.wait_for_timeout(900); T('saved',g.locator('.maker-save').count()==0 and raw('GET','/auth/me')[1].find(b'"avatar":{')>0); T('no sideways 2',g.evaluate('document.documentElement.scrollWidth<=innerWidth'))
print(ok,'ok',bad,'failed')
