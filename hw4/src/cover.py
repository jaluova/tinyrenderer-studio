"""Plate for the cover. Render with blender -b -P cover.py [-- proof]."""
import bpy as b, sys, math, random
from mathutils import Vector as V, Matrix
from math import pi,cos,sin
from pathlib import Path
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root))
import studio as s
proof='proof' in sys.argv
s.setup(4.5,(0,0,0),(2,-8,6.6),True)
sc=s.sc
sc.camera.rotation_euler.rotate_axis('Z',-0.36)
sc.camera.data.ortho_scale=3.89
sc.render.resolution_x=1080 if proof else 2800
sc.render.resolution_y=round(sc.render.resolution_x*.754)
sc.cycles.samples=5 if proof else 20
sc.world.color=(.43,.48,.65)
sc.view_settings.look='AgX - High Contrast'
sc.cycles.max_bounces=5
for ob in list(sc.objects):
    if ob.type=='LIGHT':b.data.objects.remove(ob,do_unlink=True)
def light(loc,pow,sz,c,sy):
    b.ops.object.light_add(type='AREA',location=loc)
    l=b.context.object;l.data.energy=pow;l.data.shape='RECTANGLE';l.data.size=sz;l.data.size_y=sy;l.data.color=c;s.aim(l,(0,0,0))
light((-4,-1,4.5),465,5,(.91,.96,1),1.5)
light((2,3,3.5),560,5,(.63,.73,1),.8)
light((3.8,-1.6,2.5),340,1.25,(1,.84,.6),4)
light((-2.4,2.6,1.2),740,4,(.56,.63,1),.66)
light((.4,-3.1,-.8),146,2,(.46,.50,1),.86)
ins=(root/'models/loop_1280.obj').read_text().splitlines()
verts=[V(tuple(map(float,x.split()[1:]))) for x in ins if x.startswith('v ')]
faces=[tuple(int(v)-1 for v in x.split()[1:]) for x in ins if x.startswith('f ')]
# Centre in the image plane, orient the topology change along the ring.
camera=sc.camera.rotation_euler.to_matrix()
local=[camera.transposed()@v for v in verts]
xmin,xmax=min(v.x for v in local),max(v.x for v in local)
ymin,ymax=min(v.y for v in local),max(v.y for v in local)
center=camera@V(((xmin+xmax)/2,(ymin+ymax)/2,0))
verts=[v-center for v in verts]
sc.camera.data.ortho_scale=max(xmax-xmin,(ymax-ymin)/.754)*1.076
print('bounds',xmin,xmax,ymin,ymax, sc.camera.data.ortho_scale)
blue=s.mat('Ultramarine',(.018,.029,.30),.245,.67)
mid=s.mat('Lapis',(.045,.08,.52),.34,.49)
tint=s.mat('Periwinkle',(.172,.22,.72),.26,.54)
gold=s.mat('Gold',(.69,.269,.028),.275,.84)
glint=s.mat('Amber',(.92,.46,.11),.29,.76)
indigo=s.mat('Violet',(.048,.069,.41),.26,.6)
silver=s.mat('Ice',(.46,.54,.88),.25,.61)
rng=random.Random(42)
triangles=[];numbers=[]
edges=set()
def score(v):return v.x+.30*v.y-.22*v.z
def avg(f):return sum((verts[i] for i in f),V())/len(f)
for f in faces:
    center=avg(f);x=score(center)+rng.uniform(-.138,.138)
    edges.update(tuple(sorted([a,c])) for a,c in zip(f,(*f[1:],f[0])))
    if x>.53 or (x>.24 and rng.random()<.68):continue
    triangles.append(f)
    if x<-.42:numbers.append(0)
    elif x<.015:numbers.append(rng.choices([0,1,2],[66,29,5])[0])
    elif x<.24:numbers.append(rng.choices([0,1,2,3],[36,30,30,4])[0])
    else:numbers.append(rng.choice([1,2,3,4]))
o=s.mesh(verts,triangles,blue)
for m in [mid,tint,gold,silver]:o.data.materials.append(m)
for poly,num in zip(o.data.polygons,numbers):
    poly.material_index=num;poly.use_smooth=False
g=o.modifiers.new('Inner face','SOLIDIFY');g.thickness=.009
g=o.modifiers.new('Seams','BEVEL');g.width=.0015;g.segments=2
# Build the rods and joint spheres in batches.
groups=[[],[],[],[]]
for a,c in sorted(edges):
    v=avg((a,c));q=score(v)
    if q<-.60:continue
    r=.003+.0032*min(1,max(0,(q+.30)*1.9))
    material=0 if q<.018 else (1 if q<.23 else 2)
    if material==2 and rng.random()<.15:material=3
    groups[material].append((a,c))
for i,pairs in enumerate(groups):
    c=b.data.curves.new('Seam','CURVE');c.dimensions='3D';c.resolution_u=1
    c.bevel_depth=[.0021,.0034,.006,.0059][i];c.bevel_resolution=2;c.use_fill_caps=True
    for a,z in pairs:
        ln=c.splines.new('POLY');ln.points.add(1)
        ln.points[0].co=(*verts[a],1);ln.points[1].co=(*verts[z],1)
    o=b.data.objects.new('Seam',c);b.context.collection.objects.link(o);o.data.materials.append([indigo,silver,gold,glint][i])
b.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1)
u=b.context.object;nodes=[];tris=[]
for v in verts:
    x=score(v)
    if x<.1:continue
    size=.0125 if x<.3 else .0154
    n=len(nodes);nodes.extend([v+w.co*size for w in u.data.vertices]);tris.extend([tuple(i+n for i in poly.vertices) for poly in u.data.polygons])
b.data.objects.remove(u,do_unlink=True)
o=s.mesh(nodes,tris,gold)
for p in o.data.polygons:p.use_smooth=True
s.save('cover_proof' if proof else 'cover')
