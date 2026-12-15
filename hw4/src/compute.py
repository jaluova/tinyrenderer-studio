"""Numerical checks, Delaunay faces and data for the illustrations."""
import numpy as np
from scipy.spatial import Delaunay
from pathlib import Path
import math
P=np.array([[0,0],[1,2],[3,2],[4,0]],float)
for t in [.25,.5,.75]:
    Q=(1-t)*P[:-1]+t*P[1:];R=(1-t)*Q[:-1]+t*Q[1:]
    B=(1-t)*R[0]+t*R[1]
    assert np.allclose(B,[3*t+3*t*t-2*t**3,6*t*(1-t)])
    if t==.5:assert np.allclose(B,[2,1.5]) and np.allclose(3*(R[1]-R[0]),[4.5,0])
E=np.array([3,3,1,1])@np.array([[0,0,0],[2,0,0],[0,2,0],[2,-1,0]])/8
assert np.allclose(E,[1,.125,0])
X=np.c_[np.arange(3),np.ones(3)];y=np.array([1,2,2])
coef,_,rank,_=np.linalg.lstsq(X,y,rcond=None);r=y-X@coef
assert rank==2 and np.allclose(coef,[.5,7/6]) and np.isclose(r@r,1/6)
x,v,h=1.2,.5,.1;omega=math.sqrt(50)
x1=x+h*v;v1=v-50*(x-1)*h;z1=x+h*v1
xe=1+.2*math.cos(omega*h)+.5/omega*math.sin(omega*h)
print('Spring positions',x1,z1,xe,'velocities',v1)
assert np.allclose([x1,z1,v1],[1.25,1.15,-.5])
# A planar polygon and a precisely sampled circular aperture.
rng=np.random.default_rng(1624)
def grid(n,m):
    return np.array([(i*6/n,j*4/m) for i in range(n+1) for j in range(m+1) if i in (0,n) or j in (0,m)])
def cutout(plate):
    r=.74 if not plate else .52
    center=np.array([3.,2.] if not plate else [4.69,1.96])
    th=np.arange(16)*np.pi/8
    ring=center+r*np.c_[np.cos(th),np.sin(th)]
    pts=list(ring)+list(grid(10,7) if not plate else grid(12,8))
    if plate:pts.extend([[3,y] for y in np.arange(.25,4,.25)])
    for _ in range(2000):
        p=rng.uniform([0,0],[6,4])
        d=np.linalg.norm(p-center)
        gap=.508 if not plate else (.244 if abs(p[0]-3)<.51 or d<1 else .52)
        if d>r and np.min(np.linalg.norm(np.array(pts)-p,axis=1))>gap:pts.append(p)
    pts=np.array(pts)
    tr=Delaunay(pts).simplices
    hole=(tr<16).all(axis=1)
    assert sum(hole)==14
    ed={tuple(sorted([a,b])) for tri in tr for a,b in zip(tri,np.roll(tri,-1))}
    assert all(tuple(sorted([i,(i+1)%16])) in ed for i in range(16))
    print('plate' if plate else 'hole',len(pts),len(tr),sum(hole),len(tr)-sum(hole))
    return pts,tr,hole
def point(p):return '(%.4f,%.4f)'%tuple(p)
pts,tr,hole=cutout(False)
# Save the two planar meshes with identical vertex indices, plus the sampling data.
Path('models').mkdir(exist_ok=True)
assert len(tr)==128 and len(pts)==82
np.savetxt('models/points.csv',np.c_[pts,np.arange(len(pts))<16],fmt=['%.12f','%.12f','%d'],delimiter=',',header='x,y,hole_boundary',comments='')
for name,tri in [('unconstrained',tr),('aperture',tr[~hole])]:
    with open('models/'+name+'.obj','w') as obj:
        for x,y in pts:obj.write('v %.12f %.12f 0\n'%(x,y))
        for f in tri:obj.write('f %d %d %d\n'%tuple(f+1))
for stage in range(3):
    with open('fig/hole%d.tex'%stage,'w') as out:
        if stage:
            for f,bad in zip(tr,hole):
                if stage==2 and bad:continue
                paint='amber!19,draw=amber' if bad else 'indigo!4,draw=graph'
                print(r'\filldraw[line width=.29pt,fill='+paint+'] '+'--'.join(map(point,pts[f]))+'--cycle;',file=out)
        if stage==2: print(r'\draw[indigo,line width=1.15pt] '+'--'.join(map(point,pts[:16]))+'--cycle;',file=out)
        for i,p in enumerate(pts):
            print(r'\fill['+('indigo' if i<16 else 'black')+'] '+point(p)+' circle[radius='+('1pt' if i<16 else '.77pt')+'];',file=out)
pts,tr,hole=cutout(True)
def project(p):
    x,y=p;return (x+.4*y,.56*y+min(x,6-x)*.51-.075*x)
with open('fig/fold.tex','w') as out:
    for f,bad in zip(tr,hole):
        if bad:continue
        color='indigo!12' if pts[f].mean(0)[0]<3 else 'indigo!29'
        assert np.ptp(np.sign(pts[f][:,0]-3))<2
        print(r'\filldraw[fill='+color+r',draw=graph,line width=.29pt] '+'--'.join(point(project(p)) for p in pts[f])+'--cycle;',file=out)
    print(r'\draw[amber,line width=1.3pt] '+'--'.join(point(project(p)) for p in pts[:16])+'--cycle;',file=out)
    print(r'\draw[amber,line width=1.4pt] '+point(project((3,0)))+'--'+point(project((3,4)))+';',file=out)
    for i,p in enumerate(pts):
        color='amber' if i<16 or p[0]==3 else 'black'
        print(r'\fill['+color+'] '+point(project(p))+' circle[radius=.75pt];',file=out)
