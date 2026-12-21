import sys; sys.path.insert(0,'/home/claude/ink'); from look import *; from wdload import call
bad=0
def T(n,c,x=''):
    global bad; print('PASS' if c else 'FAIL',n,'' if c else x); bad+=not c
def up(t,f): return json.load(u.build_opener(u.ProxyHandler({})).open(u.Request('http://localhost:5000/api/music?title='+t,open(f,'rb').read(),{'Authorization':'Bearer '+tk['admin'],'Content-Type':'application/octet-stream'},method='POST')))
now=lambda:json.load(u.build_opener(u.ProxyHandler({})).open('http://localhost:5000/api/music/now'))
up('One','/tmp/one.mp3'); up('Two','/tmp/Second_Song.mp3')
T('starts quiet',now()['max']==.2,now()); 
for r in('client','professional'): T(r+' refused',call('PUT','/music/level',{'max':1},r)[0]==403)
for v in(2,-1,'1',None): T(f'bad {v}',call('PUT','/music/level',{'max':v})[0]==400)
SPY="(()=>{const A=window.Audio;window.Audio=function(){const a=new A();window.__a=a;return a};const g=BaseAudioContext.prototype.createGain;BaseAudioContext.prototype.createGain=function(){const x=g.call(this);(window.__g=window.__g||[]).push(x);window.__ctx=this;return x}})();"
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page(role,**k):
        c=b.new_context(**k); c.add_init_script(SPY+(f"localStorage.setItem('fm_token','{tk[role]}');localStorage.setItem('fm_tour','1');localStorage.setItem('fm_style','classic');" if role else '')); g=c.new_page(); g.on('pageerror',lambda e:T('page error',0,e)); return g
    a=page('admin',viewport=dict(width=1280,height=850)); a.goto('http://localhost:5173/admin/music'); a.wait_for_timeout(1800); a.mouse.click(1250,700); a.wait_for_timeout(800)
    vol=lambda g:round(g.evaluate('window.__a?.volume??-1'),3); T('plays at the limit',vol(a)==.2 and a.evaluate('!__a.paused'),vol(a))
    s=page('client',viewport=dict(width=1280,height=850)); s.goto('http://localhost:5173/client'); s.wait_for_timeout(1500); s.mouse.click(1250,700); s.wait_for_timeout(700); T('client at the limit',vol(s)==.2,vol(s))
    m=a.get_by_label('Master volume',exact=True); m.fill('60'); a.wait_for_timeout(200); T('heard while moving',vol(a)==.6,vol(a)); T('not saved yet',now()['max']==.2); a.screenshot(path='/tmp/v1.png'); a.locator('.master .edit-cancel').click(); a.wait_for_timeout(600); T('cancel goes back',vol(a)==.2 and m.input_value()=='20',vol(a))
    m.fill('10'); a.locator('.master .edit-save').click(); a.wait_for_timeout(900); T('saved',now()['max']==.1 and vol(a)==.1,(now(),vol(a)))
    s.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); s.wait_for_timeout(700); T('open page follows',vol(s)==.1,vol(s))
    s.locator('.music-top button').first.click(); s.get_by_label('Your music volume').fill('50'); s.wait_for_timeout(200); T('own slider is half of the limit',vol(s)==.05,vol(s)); s.get_by_label('Your music volume').fill('100'); s.wait_for_timeout(200); T('own full is the limit',vol(s)==.1,vol(s))
    l=page(None,viewport=dict(width=1280,height=850)); l.goto('http://localhost:5173/login'); l.wait_for_timeout(1500); l.mouse.click(640,5); l.wait_for_timeout(700); T('sign-in page too',vol(l)==.1,vol(l))
    m.fill('0'); a.locator('.master .edit-save').click(); a.wait_for_timeout(700); T('zero is silent',vol(a)==0 and now()['max']==0); call('PUT','/music/level',{'max':.2})
    p=page('admin',viewport=dict(width=390,height=800),is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'); p.goto('http://localhost:5173/admin/music'); p.wait_for_timeout(1800); p.touchscreen.tap(380,140); p.wait_for_timeout(900)
    x=p.evaluate('()=>[__g?.at(-1)?.gain.value,__ctx?.state,__a?.paused]'); T('iPhone goes through the mixer',abs((x[0] or 0)-.2)<.01 and x[1]=='running' and x[2] is False,x); T('no sideways',p.evaluate('document.documentElement.scrollWidth<=innerWidth')); p.screenshot(path='/tmp/v2.png')
    e=p.evaluate("""async()=>{const an=__ctx.createAnalyser();__g.find(g=>Math.abs(g.gain.value-.2)<.01).connect(an);await new Promise(r=>setTimeout(r,400));const d=new Float32Array(an.fftSize);an.getFloatTimeDomainData(d);return Math.max(...d.map(Math.abs))}"""); T('sound really comes through the mixer',0<e<.21,e)
print('FAILED',bad)
