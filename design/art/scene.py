import bpy,sys,math,random
from mathutils import Vector
from math import sin,cos,pi
a=sys.argv[sys.argv.index('--')+1:]; names=a[0].split(','); RES=int(a[1]); SMP=int(a[2])
random.seed(4)
def lin(h): h=h.lstrip('#'); return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in (int(h[i:i+2],16)/255 for i in (0,2,4)))+(1,)
def mat(hexc,rough=.28,metal=0,trans=0,coat=.6,sss=0,ior=1.45):
    m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=lin(hexc); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Transmission Weight'].default_value=trans; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; b.inputs['IOR'].default_value=ior
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.2,.12,.08)
    return m
def fin(o,m,bevel=0,sub=0,smooth=True):
    o.data.materials.append(m)
    if bevel: d=o.modifiers.new('b','BEVEL'); d.width=bevel; d.segments=8
    if sub: d=o.modifiers.new('s','SUBSURF'); d.levels=d.render_levels=sub
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
    return o
O=lambda: bpy.context.object
def sph(r,loc,m,s=(1,1,1)): bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=loc,segments=64,ring_count=32); o=O(); o.scale=s; return fin(o,m)
def cyl(r,h,loc,m,rot=(0,0,0),bevel=.05,v=96): bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=loc,rotation=rot,vertices=v); o=O(); fin(o,m,bevel); o.data.use_auto_smooth=True; o.data.auto_smooth_angle=.7; return o
def box(s,loc,m,rot=(0,0,0),bevel=.08): bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=O(); o.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,m,bevel)
def mesh(v,f,m,smooth=True,solid=0,sub=0):
    me=bpy.data.meshes.new('x'); me.from_pydata(v,[],f); o=bpy.data.objects.new('x',me); bpy.context.collection.objects.link(o)
    if solid: d=o.modifiers.new('t','SOLIDIFY'); d.thickness=solid; d.offset=0
    return fin(o,m,0,sub,smooth)
def lathe(pts,m,n=96,wob=None,solid=0,sub=1):
    v=[];f=[]
    for j in range(n):
        t=2*pi*j/n
        for i,(r,z) in enumerate(pts): k=wob(t,r,z) if wob else (0,0); v.append(((r+k[0])*cos(t),(r+k[0])*sin(t),z+k[1]))
    L=len(pts)
    for j in range(n):
        for i in range(L-1): q=(j+1)%n; f.append((j*L+i,q*L+i,q*L+i+1,j*L+i+1))
    return mesh(v,f,m,solid=solid,sub=sub)
TEAL,DEEP,LIME,PINK,CREAM='#0F6A73','#073B41','#D4E800','#FF3DAF','#FFF6E6'
def burger():
    bun=mat('#E79A3C',.3,sss=.15); inner=mat('#FBE3B4',.5)
    lathe([(0,-1.02),(1.15,-1.02),(1.36,-.92),(1.42,-.72),(1.36,-.55),(0,-.52)],bun)
    lathe([(0,-.5),(1.3,-.5),(1.46,-.4),(1.46,-.18),(1.3,-.08),(0,-.08)],mat('#5A2A17',.55),wob=lambda t,r,z:(.03*sin(13*t+z*9),.015*sin(21*t)))
    c=mat('#FFC928',.22)
    v=[];n=28
    for i in range(n+1):
        for j in range(n+1):
            x=(i/n-.5)*2.75; y=(j/n-.5)*2.75; d=max(0,math.hypot(x,y)-1.4); v.append((x*cos(.5)-y*sin(.5),x*sin(.5)+y*cos(.5),.0-d*.85))
    mesh(v,[(i*(n+1)+j,(i+1)*(n+1)+j,(i+1)*(n+1)+j+1,i*(n+1)+j+1) for i in range(n) for j in range(n)],c,solid=.07,sub=1)
    for x,y in ((.62,.5),(-.6,.55),(-.5,-.62),(.66,-.55)): cyl(.74,.15,(x,y,.12),mat('#E5342B',.15))
    lathe([(0,.24),(.9,.25),(1.3,.27),(1.62,.27)],mat('#7FC62C',.35),n=220,wob=lambda t,r,z:(0,.11*sin(17*t)*(r/1.62)**4+.04*sin(31*t)*(r/1.62)**4),solid=.05)
    lathe([(0,.36),(1.34,.36),(1.45,.46),(1.43,.7),(1.25,1.02),(.9,1.27),(.45,1.4),(0,1.43)],bun)
    for i in range(46):
        u=random.random()**.6*1.02; t=i*2.4; r=sin(u)*1.32; z=.36+1.08*cos(u)**.8
        o=sph(.062,(r*cos(t),r*sin(t),z),inner,(1.5,.85,.55)); o.rotation_euler=(0,u*.9,t)
def donut():
    bpy.ops.mesh.primitive_torus_add(major_radius=1,minor_radius=.5,major_segments=96,minor_segments=40); fin(O(),mat('#E2A052',.4,sss=.15)); 
    v=[];f=[];N=160;M=24
    for j in range(N):
        t=2*pi*j/N; lo=-.35+.28*sin(7*t)+.14*sin(11*t+1)
        for i in range(M+1): p=lo+(pi-2*lo)*i/M if False else -.12+lo*.6+(pi+.24-lo*1.1)*i/M; v.append(((1+.535*cos(p))*cos(t),(1+.535*cos(p))*sin(t),.535*sin(p)+.01))
    for j in range(N):
        for i in range(M): q=(j+1)%N; f.append((j*(M+1)+i,q*(M+1)+i,q*(M+1)+i+1,j*(M+1)+i+1))
    mesh(v,f,mat('#FF5CB8',.12,coat=1),solid=.05,sub=1)
    cs=[mat(c,.25) for c in (LIME,'#FFFFFF',TEAL,'#FFC928')]
    for i in range(70):
        t=random.random()*2*pi; p=.45+random.random()*2.2; r=1+.57*cos(p); o=cyl(.034,.19,(r*cos(t),r*sin(t),.57*sin(p)),cs[i%4],bevel=.03,v=16); n=Vector((cos(p)*cos(t),cos(p)*sin(t),sin(p))); o.rotation_mode='QUATERNION'; o.rotation_quaternion=n.to_track_quat('X','Z')@__import__('mathutils').Quaternion((1,0,0),random.random()*6)
    for x in bpy.context.scene.objects: pass
def taco():
    v=[];f=[];N=48;M=24
    for i in range(N+1):
        t=pi*i/N
        for j in range(M+1):
            s=(j/M-.5)*2; r=1.5; 
            # folded disc: s across the fold
            x=cos(t)*r; h=sin(t)*r; 
            v.append((0,0,0))
    v=[];R=1.5
    for i in range(N+1):
        x=-R+2*R*i/N; H=math.sqrt(max(0,R*R-x*x))
        for j in range(-M,M+1):
            q=j/M; d=abs(q)*H; y=(.36*(1-math.exp(-d*4)) +.13*d)*(1 if q>=0 else -1); v.append((x,y,d-.75+.02*sin(x*9)))
    W=2*M+1; f=[(i*W+j,(i+1)*W+j,(i+1)*W+j+1,i*W+j+1) for i in range(N) for j in range(W-1)]
    mesh(v,f,mat('#F2B13A',.4),solid=.08,sub=1)
    cols=[('#7FC62C',.2),('#E5342B',.17),('#6B3219',.2),('#FFD84A',.13),('#7FC62C',.17),('#FFFFFF',.11),(PINK,.11)]; ms=[mat(c,.28) for c,_ in cols]
    for i in range(150):
        x=random.uniform(-1.3,1.3); H=math.sqrt(R*R-x*x); k=i%7; z=-.75+H*random.uniform(.62,1.0); o=sph(cols[k][1]*random.uniform(.8,1.25),(x,random.uniform(-.28,.28),z),ms[k],(1.3,.9,.8)); o.rotation_euler=(random.random()*3,random.random()*3,0)
def tooth():
    m=mat('#FFFFFF',.1,coat=1,sss=.25); objs=[]
    for x,y in ((.45,.38),(-.45,.38),(.45,-.38),(-.45,-.38)): objs.append(sph(.72,(x,y,.45),m,(1,1,.85)))
    objs.append(sph(1.0,(0,0,.1),m,(1.02,.85,.8)))
    for x,y in ((.52,.3),(-.52,.3),(.52,-.3),(-.52,-.3)):
        for k in range(9): s=k/8; objs.append(sph(.46*(1-s)+.16*s,(x*(1+.15*s),y,-.2-1.15*s),m))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); o=O(); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.05; r.use_smooth_shade=True; s=o.modifiers.new('s','SMOOTH'); s.factor=.6; s.iterations=22
    for p,s in (((1.35,-.5,1.15),.2),((1.05,-.8,1.6),.11)): star(p,s,mat(LIME,.2))
    bpy.ops.mesh.primitive_torus_add(major_radius=1.62,minor_radius=.07,rotation=(1.2,.25,0),major_segments=128,minor_segments=24); fin(O(),mat('#19B6C4',.1,coat=1))
def star(p,s,m):
    v=[(0,0,0)]
    pts=[(cos(i*pi/4)*(1 if i%2==0 else .3),sin(i*pi/4)*(1 if i%2==0 else .3)) for i in range(8)]
    me=[(p[0]+x*s*1.6,p[1],p[2]+y*s*1.6) for x,y in pts]+[(p[0],p[1]-s*.4,p[2]),(p[0],p[1]+s*.4,p[2])]
    mesh(me,[(i,(i+1)%8,8) for i in range(8)]+[((i+1)%8,i,9) for i in range(8)],m,smooth=False)
def home():
    w=mat('#F7FBFB',.35); g=mat('#FFC72C',.2,coat=1); n=mat('#0A2A5C',.25); gl=mat('#6BD1FF',.08,coat=1)
    box((1.9,1.5,1.35),(0,0,-.35),w,bevel=.12)
    for s in (1,-1): box((1.62,1.95,.17),(s*.56,0,.76),g,rot=(0,s*.72,0),bevel=.07)
    v=[(-.85,y,.3) for y in (-.72,.72)]+[(.85,y,.3) for y in (-.72,.72)]+[(0,y,1.1) for y in (-.72,.72)]
    mesh(v,[(0,2,4),(1,5,3),(0,4,5,1),(2,3,5,4)],w,smooth=False)
    box((.5,.12,.82),(.38,-.76,-.6),n,bevel=.05); sph(.05,(.53,-.85,-.6),g); box((.56,.1,.5),(-.45,-.76,-.28),gl,bevel=.05); box((.07,.14,.5),(-.45,-.78,-.28),w,bevel=.02); box((.56,.14,.07),(-.45,-.78,-.28),w,bevel=.02)
    box((.3,.3,.7),(.62,.3,1.1),n,bevel=.05); cyl(1.75,.14,(0,0,-1.1),mat('#19B6C4',.2),bevel=.06)
def knot():
    c=bpy.data.curves.new('k','CURVE'); c.dimensions='3D'; c.bevel_depth=.27; c.bevel_resolution=12; s=c.splines.new('POLY'); N=360; s.points.add(N-1); s.use_cyclic_u=True
    for i in range(N): t=2*pi*i/N; r=1.0+.42*cos(3*t); s.points[i].co=(r*cos(2*t),.62*sin(3*t),r*sin(2*t),1)
    o=bpy.data.objects.new('k',c); bpy.context.collection.objects.link(o); c.materials.append(mat('#8FD9DC',.06,metal=1,coat=1)); c.splines[0].use_smooth=True
    sph(.36,(0,0,0),mat(LIME,.18,coat=1)); sph(.1,(1.55,-.4,1.2),mat(PINK,.15)); sph(.07,(-1.5,-.6,-1.1),mat(LIME,.15)); o.rotation_euler=(.35,.2,0)
def spin():
    c=bpy.data.curves.new('k','CURVE'); c.dimensions='3D'; c.bevel_depth=.27; c.bevel_resolution=12; s=c.splines.new('POLY'); N=360; s.points.add(N-1); s.use_cyclic_u=True
    for i in range(N): t=2*pi*i/N; r=1.0+.42*cos(3*t); s.points[i].co=(r*cos(2*t),.62*sin(3*t),r*sin(2*t),1)
    o=bpy.data.objects.new('k',c); bpy.context.collection.objects.link(o); c.materials.append(mat('#8FD9DC',.06,metal=1,coat=1)); sph(.36,(0,0,0),mat(LIME,.18,coat=1)); o.name='K'
def play():
    box((2.5,.5,1.75),(0,.1,0),mat(TEAL,.16,coat=1),bevel=.22)
    s=.52; v=[(-.36,y,z) for y in (-.5,-.18) for z in (-s,s)]+[(.6,y,0) for y in (-.5,-.18)]
    o=mesh(v,[(0,4,1),(2,3,5),(0,1,3,2),(1,4,5,3),(0,2,5,4)],mat(LIME,.18,coat=1),smooth=False); d=o.modifiers.new('b','BEVEL'); d.width=.09; d.segments=8
    cr=mat(CREAM,.3); dk=mat('#052226',.25)
    for i in range(5): box((.36,.54,.3),(-1.0+i*.5,.1,1.24+.1),cr if i%2 else dk,rot=(0,-.0,0),bevel=.05)
    sph(.2,(1.5,-.5,-.85),mat(PINK,.15)); sph(.11,(-1.6,-.4,.95),mat(LIME,.15))
def plane():
    m=mat('#FFFFFF',.25); k=mat(LIME,.2)
    P=dict(n=(1.75,0,.15),l=(-1.35,1.25,.35),r=(-1.35,-1.25,.35),ci=(-1.05,.2,.28),cj=(-1.05,-.2,.28),b=(-1.15,0,-.55))
    mesh([P['n'],P['l'],P['ci']],[(0,1,2)],m,False,.035); mesh([P['n'],P['r'],P['cj']],[(0,2,1)],m,False,.035); mesh([P['n'],P['ci'],P['b']],[(0,1,2)],k,False,.035); mesh([P['n'],P['cj'],P['b']],[(0,2,1)],mat('#B8CB00',.2),False,.035)
    for i in range(9): t=i/8; sph(.075*(1-t*.55),(-1.5-1.2*t,.1+.6*sin(t*4),-.4-.75*t),mat(PINK if i%3==0 else '#19B6C4',.2))
def coins():
    g=mat(LIME,.15,coat=1); t=mat('#19B6C4',.15,coat=1); p=mat('#F7FBFB',.2)
    for x,y,n,m in ((-.95,.1,3,t),(.05,.35,6,g),(1.0,-.15,4,p)):
        for i in range(n): cyl(.55,.2,(x+.03*sin(i*2.3),y+.03*cos(i*1.7),-1+i*.225),m,bevel=.05)
    cyl(.58,.2,(.15,-.75,-.45),g,rot=(1.25,.25,.2),bevel=.05); cyl(.36,.24,(.15,-.77,-.45),mat('#B8CB00',.2),rot=(1.25,.25,.2),bevel=.03)
F=dict(spin=(spin,(.35,.2,0),.0),burger=(burger,(0,0,0),.36),donut=(donut,(.95,-.2,.2),.1),taco=(taco,(0,0,-.35),.3),tooth=(tooth,(0,0,.35),.1),home=(home,(0,0,-.5),.36),knot=(knot,(0,0,0),.0),play=(play,(0,-.1,-.35),.14),plane=(plane,(0,-.25,-.35),.3),coins=(coins,(0,0,.1),.3))
for nm in names:
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
    fn,rot,el=F[nm]; fn()
    root=bpy.data.objects.new('root',None); sc.collection.objects.link(root)
    for o in list(sc.objects):
        if o is not root: o.parent=root
    root.rotation_euler=rot
    def area(loc,size,power,col):
        l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=power; l.color=lin(col)[:3]; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
    area((-4,-4,5.5),4,620,'#FFFFFF'); area((5,-2.5,1.5),3,260,'#BFF3F5'); area((2,5,4),3,480,'#F3FFB8'); area((-5,2,-2),3,170,'#FF9AD6')
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.9,.92,1); w.node_tree.nodes['Background'].inputs[1].default_value=.42
    cam=bpy.data.cameras.new('c'); cam.lens=70; co=bpy.data.objects.new('c',cam); d=9.2; co.location=(0,-d*cos(el),d*sin(el)+.1); co.rotation_euler=(Vector((0,0,.1))-co.location).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(co); sc.camera=co
    sc.render.engine='CYCLES'; sc.cycles.samples=SMP; sc.cycles.use_denoising=False; sc.cycles.use_adaptive_sampling=True; sc.cycles.adaptive_threshold=.02; sc.cycles.max_bounces=6; sc.cycles.sample_clamp_indirect=3
    sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.film_transparent=True; sc.view_settings.view_transform='Filmic'; sc.view_settings.look='High Contrast'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=f'//out/{nm}.png'
    if nm=='spin':
        for f in range(40):
            bpy.data.objects['K'].rotation_euler=(0,2*pi/3*f/40,0); sc.render.filepath=f'//out/spin_{f:02d}.png'; bpy.ops.render.render(write_still=True)
    else: bpy.ops.render.render(write_still=True)
    print('DONE',nm,flush=True)
