"""Blender 5.x. Original geometry for exercises 2 and 4."""
import bpy as b, math, sys, os, random
from math import pi, sin, cos, sqrt
from mathutils import Vector as V, Matrix
from pathlib import Path
root=Path(__file__).resolve().parent/'render'
root.mkdir(exist_ok=True)
random.seed(154)
def mat(name,c,rough=.39,metal=0,glow=0):
    m=b.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',(*c,1)),('Metallic',metal),('Roughness',rough),('Emission Color',(*c,1)),('Emission Strength',glow)]:bs.inputs[k].default_value=v
    return m
def finish(o,m,bev=0,smooth=False):
    o.data.materials.append(m)
    if bev:
        mod=o.modifiers.new('Round','BEVEL');mod.width=bev;mod.segments=4
        o.modifiers.new('Normals','WEIGHTED_NORMAL')
    if smooth:
        for p in o.data.polygons:p.use_smooth=True
    return o
def box(loc,d,m,bev=.015,R=None):
    b.ops.mesh.primitive_cube_add(size=1,location=loc);o=b.context.object
    o.dimensions=d;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if R is not None:o.rotation_euler=R.to_euler()
    return finish(o,m,bev)
def orb(loc,d,m,R=None):
    b.ops.mesh.primitive_uv_sphere_add(segments=36,ring_count=20,radius=1,location=loc)
    o=b.context.object;o.scale=d if type(d)==tuple else [d]*3
    if R is not None:o.rotation_euler=R.to_euler()
    return finish(o,m,0,True)
def rod(a,c,r,m,r2=None):
    v=V(c)-V(a)
    b.ops.mesh.primitive_cone_add(vertices=36, radius1=r,radius2=r if r2 is None else r2,depth=v.length,location=(V(a)+V(c))*.5)
    o=b.context.object;o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return finish(o,m,r*.21,True)
def line(pts,r,m,width=None):
    c=b.data.curves.new('Stroke','CURVE');c.dimensions='3D';c.resolution_u=1;c.bevel_depth=r;c.bevel_resolution=2
    s=c.splines.new('POLY');s.points.add(len(pts)-1)
    for i,p in enumerate(pts):
        s.points[i].co=(*p,1)
        if width is not None:s.points[i].radius=width[i]
    o=b.data.objects.new('Stroke',c);b.context.collection.objects.link(o);o.data.materials.append(m);return o
def mesh(v,f,m):
    g=b.data.meshes.new('Surface');g.from_pydata(v,[],f);g.update()
    o=b.data.objects.new('Surface',g);b.context.collection.objects.link(o)
    return finish(o,m)
def aim(o,t):o.rotation_euler=(V(t)-o.location).to_track_quat('-Z','Y').to_euler()
def setup(span,target,angle=(0,-11,2.3),paper=False):
    global sc,dark,ink,cer,indigo,gold,metal
    b.ops.wm.read_factory_settings(use_empty=True)
    sc=b.context.scene
    sc.render.engine='CYCLES';sc.cycles.samples=14 if paper else 12;sc.cycles.max_bounces=4
    sc.cycles.use_denoising=True;sc.render.threads_mode='FIXED';sc.render.threads=5
    sc.render.resolution_percentage=100
    sc.render.resolution_x=1320;sc.render.resolution_y=850 if paper else 800
    sc.render.image_settings.file_format='PNG';sc.render.film_transparent=paper
    sc.world=b.data.worlds.new('World');sc.world.color=(.56,.61,.68) if paper else (.022,.034,.055)
    sc.view_settings.view_transform='AgX';sc.view_settings.look='AgX - Medium High Contrast'
    b.ops.object.camera_add(location=V(target)+V(angle));sc.camera=b.context.object;aim(sc.camera,target);sc.camera.data.type='ORTHO';sc.camera.data.ortho_scale=span
    dark=mat('Slate',(.014,.017,.068),.59);ink=mat('Ink',(.008,.010,.041),.38,.5);cer=mat('Porcelain',(.84,.79,.65),.29,.15)
    indigo=mat('Indigo',(.048,.069,.438),.29,.31);gold=mat('Copper',(.94,.45,.047),.29,.45);metal=mat('Aluminium',(.4,.46,.5),.25,.85)
    def light(a,p,size,c):
        b.ops.object.light_add(type='AREA',location=V(a)+V(target));l=b.context.object;l.data.energy=p;l.data.shape='DISK';l.data.size=size;l.data.color=c;aim(l,target)
    light((-3,-4,5),560,4,(1,.89,.76));light((2,2,3),680,3,(.55,.61,1));light((4,-3,1),220,3,(.70,.735,1))
    if not paper:
        box((0,0,-.17),(60,80,.32),dark,0)
        box((0,4,1),(60,.2,15),dark,0)
def save(name):
    sc.render.filepath=str(root/(name+'.png'));b.ops.render.render(write_still=True)
def wave():
    setup(6.58,(.237,0,1.51),(0,-13,3))
    for i,x in enumerate((-2.02,0,2.02)):
        x-=.25
        def P(a,z,y=0):return V((a+x,y,z))
        orb(P(0,.49),(.36,.25,.41),indigo)
        rod(P(0,.54),P(0,.92),.23,ink)
        orb(P(0,1.16),(.48,.29,.55),cer)
        rod(P(0,1.55),P(0,1.9),.15,ink)
        orb(P(0,2.07),(.31,.289,.4),cer)
        orb(P(.035,2.1,-.235),(.249,.08,.102),ink)
        for a in [-.053,.119]:orb(P(a,2.11,-.31),(.026,.013,.026),gold)
        for j in (-1,1):
            A=P(j*.45,1.45);E=P(-.6,.86) if j==-1 else P(.84,1.89)
            ang=[-.61,0,.61][i] if j==1 else 3.02;d=V((sin(ang),-.095,cos(ang)));W=E+d*.64
            orb(A,.151,indigo);orb(E,.113,ink);orb(W,.077,ink)
            rod(A.lerp(E,.13),A.lerp(E,.85),.141,cer,.112);rod(E.lerp(W,.135),E.lerp(W,.91),.124,indigo,.088)
            R=Matrix.Rotation(ang,3,'Y')
            orb(W+d*.158,(.13,.074,.17),gold if j==1 else cer,R)
            if j==1:
                for n in range(4):
                    q=V((cos(ang),0,-sin(ang)))*(n-1.5)*.056
                    p=W+d*.24+q;u=p+d*(.155-.014*abs(n-1.4))+q*.21
                    rod(p,u,.0255,gold);orb(u,.025,gold)
                rod(W+d*.11+R@V((-.065,0,0)),W+d*.222+R@V((-.176,0,0)),.041,gold)
        for side in [-1,1]:
            rod(P(side*.18,.4),P(side*.235,-.24),.156,cer,.114)
    save('wave')
def flag():
    setup(6.21,(.02,0,1.68),(2,-10,3.3))
    rod((-1.95,0,0),(-1.95,0,3.36),.043,metal);orb((-1.95,0,3.4),.093,gold)
    rod((-1.95,0,0),(-1.95,0,.16),.32,ink,.24)
    cloth=mat('Silk',(.053,.068,.40),.45,.16);sand=mat('Hem',(.95,.55,.12),.38,.24)
    def p(u,v):return (-1.90+3.98*u,.44*(1-math.exp(-10*u))*sin(u*9-v*1.8)+.10*u*sin(19*u+4*v)+.17*u*v,1.22+1.93*v+.29*u*sin(u*8+1-v)+.10*u*sin(16*u+v*4)-.22*u)
    N=648;M=324
    o=mesh([p(i/N,j/M) for i in range(N+1) for j in range(M+1)],[(k,k+M+1,k+M+2,k+1) for i in range(N) for j in range(M) for k in [i*(M+1)+j]],cloth)
    o.data.materials.append(sand);o.data.materials.append(cer)
    for t in o.data.polygons:
        i,j=divmod(t.index,M);t.use_smooth=True
        r=abs(((i/N-.39)*2)**2+(j/M-.5)**2)**.5
        if .29<r<.33 or 27<=j<=35 or 288<=j<=296:t.material_index=1
        if (r<.218 and abs((i/N-.39)*2)<(.22-abs(j/M-.5))*.68) or j in (15,16,17,306,307,308):t.material_index=2
    for i in range(0,N+1,27):line([p(i/N,j/M) for j in range(M+1)],.005,ink)
    for j in range(0,M+1,27):line([p(i/N,j/M) for i in range(N+1)],.005,ink)
    for v in (0,.5,1):rod((-2.015,0,p(0,v)[2]),(-1.82,0,p(0,v)[2]),.048,gold)
    save('flag')
def sparks():
    setup(6.8,(0,0,1.66),(0,-12,2.1))
    for o in sc.objects:
        if o.type=='LIGHT':o.data.energy*=.035
    colors=[mat('Radiance',rgb,glow=g) for rgb,g in [((1,.30,.013),8),((1,.61,.072),22),((1,.065,.002),5),((1,.29,.015),2)]]
    b.ops.object.light_add(type='POINT',location=(0,0,.28));b.context.object.data.energy=88;b.context.object.data.color=(1,.21,.015)
    for n in range(640):
        phi=random.uniform(0,2*pi);v=random.uniform(1,5);vz=random.uniform(2,7.7)
        t=random.uniform(.02,min(vz/4.9,1.45));h=random.uniform(.025,.109)
        if n%13==0:h=t*.95
        pts=[]
        for i in range(16):
            u=max(t-h*(1-i/15),.002);pts.append((v*cos(phi)*u,v*sin(phi)*u,.1+vz*u-4.9*u*u))
        m=random.choice(colors);r=random.uniform(.003,.011)
        line(pts,r,m,[(.02+i/15)**1.45 for i in range(16)]);orb(pts[-1],r*1.3,m)
    save('sparks')
def crates():
    setup(7.05,(0,0,1.1),(2,-12,5.8))
    woods=[]
    for col in [(.48,.19,.058),(.57,.26,.075),(.68,.34,.102),(.77,.4,.14)]:
        m=mat('Oak',col,.47);woods.append(m)
        nd=m.node_tree.nodes;lk=m.node_tree.links;noise=nd.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=6;noise.inputs['Detail'].default_value=5
        tc=nd.new('ShaderNodeTexCoord');scale=nd.new('ShaderNodeVectorMath');scale.operation='MULTIPLY';scale.inputs[1].default_value=(.6,7,7);lk.new(tc.outputs['Generated'],scale.inputs[0]);lk.new(scale.outputs[0],noise.inputs[0])
        ramp=nd.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.23;ramp.color_ramp.elements[0].color=(*(i*.49 for i in col),1);ramp.color_ramp.elements[1].position=.76;ramp.color_ramp.elements[1].color=(*col,1)
        lk.new(noise.outputs[0],ramp.inputs[0]);lk.new(ramp.outputs[0],nd.get('Principled BSDF').inputs[0])
    rot=lambda t,a:Matrix.Rotation(t,3,a)
    for i,x in enumerate([-2.27,0,2.27]):
        a=i*pi/4;R=rot(a,'Y');org=V((x,0,.714*(sin(a)+cos(a))))
        for S in [rot(i*pi/2,'Z') for i in range(4)]+[rot(pi/2,'X'),rot(-pi/2,'X')]:
            def panel(x,z,d,w,h,t,m,r=0):
                box(org+R@S@V((x,-d,z)),(w,t,h),m,.012,R@S@rot(r,'Y'))
            for j in range(5):panel(0,(j-2)*.248,.599,1.22,.244,.061,random.choice(woods[:3]))
            for j in [-1,1]:
                panel(0,j*.626,.665,1.395,.144,.07,woods[3])
                panel(j*.626,0,.666,1.09,.144,.071,woods[2],pi/2)
                for k in [-1,1]:orb(org+R@S@V((j*.615,-.707,k*.62)),.028,ink)
            panel(0,0,.658,1.397,.148,.055,woods[3],-pi/4)
            panel(-.255,.28,.638,.237,.08,.009,indigo)
    save('crates')
def loop():
    verts=[];faces=[]
    for i in range(8):
        u=2*pi*i/8
        for j in range(5):
            v=2*pi*j/5;rad=.532+.075*cos(2*u)
            verts.append(V(((1.31+rad*cos(v))*cos(u),(1.31+rad*cos(v))*sin(u),rad*sin(v)+.30*sin(2*u+.28))))
            a,b1,c,d=(i*5+j,((i+1)%8)*5+j,((i+1)%8)*5+(j+1)%5,i*5+(j+1)%5)
            faces+= [(a,b1,c),(a,c,d)]
    for level in range(3):
        setup(4.14,(0,0,0),(2.4,-8,6.6),True)
        sc.render.resolution_y=1040
        shade=mat('Iris',(.217,.258,.71),.41,.18)
        o=mesh(verts,faces,shade)
        opposite={};neighbors=[set() for _ in verts]
        for f in faces:
            for j in range(3):
                a,c,d=f[j],f[(j+1)%3],f[(j+2)%3]
                neighbors[a].add(c);opposite.setdefault(tuple(sorted([a,c])),[]).append(d)
        assert len(faces)==80*4**level and all(len(q)==2 for q in opposite.values())
        out=root.parent/'models'
        out.mkdir(exist_ok=True)
        with (out/('loop_%04d.obj'%len(faces))).open('w') as obj:
            obj.write('# Loop subdivision, level %d\n'%level)
            for v in verts:obj.write('v %.9g %.9g %.9g\n'%tuple(v))
            for f in faces:obj.write('f %d %d %d\n'%tuple(i+1 for i in f))
        if 'mesh_only' not in sys.argv:
            for a,c in opposite:line([verts[a],verts[c]],[.012,.009,.0068][level],ink)
            save('loop'+str(level))
        new=[];ids={}
        for a,s in enumerate(neighbors):
            n=len(s);beta=(.625-(.375+.25*cos(2*pi/n))**2)/n
            new.append((1-n*beta)*verts[a]+beta*sum((verts[k] for k in s),V()))
        for (a,c),(d,e) in opposite.items():
            ids[a,c]=ids[c,a]=len(new)
            new.append(.375*(verts[a]+verts[c])+.125*(verts[d]+verts[e]))
        nf=[]
        for a,c,d in faces:
            u,v,w=ids[a,c],ids[c,d],ids[d,a]
            nf.extend([(a,u,w),(u,c,v),(v,d,w),(u,v,w)])
        verts,faces=new,nf
if __name__=='__main__':
    for f in (wave,flag,sparks,crates,loop):
        if '--' not in sys.argv or f.__name__ in sys.argv[sys.argv.index('--')+1:]:f()
