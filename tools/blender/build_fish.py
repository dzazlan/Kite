"""Makes world/data/fish.glb: fish out of scans of real ones, light enough for a phone.

    python3 tools/blender/build_fish.py <folder with the unpacked scans> world/data/fish.glb        (needs bpy, numpy, scipy and Pillow)

Sources, all CC0, by ffish.asia / floraZia.com on Sketchfab: "Hound Needlefish, T. crocodilus", "Japanese Jack Mackerel, T. japonicus", "Pennant Coralfish, H. acuminatus", "Rosy Dwarf Monocle Bream".
Changed: a few hundred triangles instead of half a million, one colour per point. The jack is made deeper and gets the colours of a bluefin trevally, and for the young ones silver with yellow fins.
x to the left, y up, z to the nose. Needle, Trevally and Trevlet: half their length is .6, as the shark's, whose movement they share; world/sealife.js makes them as small as they are. Coralfish and Bream: metres.
"""
import sys,os,json,base64,io,glob
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb import write
import bpy
Image.MAX_IMAGE_PIXELS=None
def quat(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def scan(word):
    f=glob.glob(os.path.join(sys.argv[1],'*'+word+'*','source','*.gltf'))[0];j=json.load(open(f));b=base64.b64decode(j['buffers'][0]['uri'].split(',')[1]);T={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'};N={'SCALAR':1,'VEC2':2,'VEC3':3}
    def acc(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];n=N[a['type']];return np.frombuffer(b,T[a['componentType']],a['count']*n,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
    P,C,I,o=[],[],[],0
    for nd in j['nodes']:
        if 'mesh' not in nd or nd['name'].startswith('Cube'):continue
        for p in j['meshes'][nd['mesh']]['primitives']:
            q=acc(p['attributes']['POSITION']).astype(float)*nd.get('scale',[1]*3)@quat(nd.get('rotation',[0,0,0,1])).T;uv=acc(p['attributes']['TEXCOORD_0']);im=j['images'][j['textures'][j['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']];v=j['bufferViews'][im['bufferView']];a=v.get('byteOffset',0)
            m=Image.open(io.BytesIO(b[a:a+v['byteLength']]));m.draft('RGB',(2048,2048));m=np.asarray(m.convert('RGB').resize((2048,2048)),float)/255;m=np.where(m<.04045,m/12.92,((m+.055)/1.055)**2.4)
            P.append(q);C.append(m[np.clip((uv[:,1]*2048).astype(int),0,2047),np.clip((uv[:,0]*2048).astype(int),0,2047)]);I.append(acc(p['indices']).reshape(-1,3).astype(int)+o);o+=len(q)
    P,C,I=map(np.concatenate,(P,C,I));c=P.mean(0);w,V=np.linalg.eigh(np.cov((P-c)[::20].T));V=V[:,::-1]      # longest, high, thin: nose ahead and back up in all four
    V=np.stack([np.cross(V[:,1],V[:,0]),V[:,1],V[:,0]],1);P=(P-c)@V;P-=(P.max(0)+P.min(0))/2*[1,0,1];return P,C,I
def light(P,C,I,want,k=10):
    me=bpy.data.meshes.new('m');me.from_pydata(P.tolist(),[],I.tolist());o=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=float(np.ptp(P[:,2]))*2e-5);bpy.ops.mesh.delete_loose();bpy.ops.object.mode_set(mode='OBJECT')
    m=o.modifiers.new('d','DECIMATE');m.ratio=want/len(me.polygons);m.use_collapse_triangulate=True;e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());r=e.to_mesh();r.calc_loop_triangles()
    p=np.array([v.co[:] for v in r.vertices]);i=np.array([t.vertices[:] for t in r.loop_triangles]);bpy.data.objects.remove(o);return p,C[cKDTree(P).query(p,k=k)[1]].mean(1),i
step=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,t:np.asarray(a)+(np.asarray(b)-np.asarray(a))*np.asarray(t)[...,None]
def outline(P):
    """of the body without its fins: top, bottom and half its width, along z"""
    z=np.linspace(P[:,2].min(),P[:,2].max(),41);T,B,W=[],[],[]
    for a,b in zip(z[:-1],z[1:]):
        q=P[(P[:,2]>=a)&(P[:,2]<b)];mid=np.median(q[:,1]);h=np.percentile(abs(q[abs(q[:,1]-mid)<np.ptp(q[:,1])*.2][:,0]),60) if len(q)>20 else 0;k=q[abs(q[:,0])>h*.42];k=k if len(k)>5 else q;T.append(np.percentile(k[:,1],98));B.append(np.percentile(k[:,1],2));W.append(h)
    c=(z[:-1]+z[1:])/2;s=lambda v:np.convolve(np.pad(v,2,'edge'),np.ones(5)/5,'valid');T,B,W=map(s,(T,B,W));return lambda q:(np.interp(q,c,T),np.interp(q,c,B),np.interp(q,c,W))
def trevally(P,C,I,young):
    L=np.ptp(P[:,2])/2;P=P/L;top,low,wide=outline(P)(P[:,2]);y,z=P[:,1],P[:,2];mid=(top+low)/2;u=(y-low)/np.maximum(top-low,1e-3);fin=np.clip(np.maximum(step(1.02,1.16,u),step(-.02,-.16,u))+step(-.66,-.76,z)+step(1.25,1.7,abs(P[:,0])/np.maximum(wide,.01))*(z<.55),0,1)
    lum=C.mean(1);tone=np.clip(lum/np.median(lum),.72,1.25)**.5
    if young:body=mix([.52,.55,.55],[.13,.17,.15],step(.60,.95,u));c=mix(body,[.50,.40,.05],fin)
    else:
        body=mix([.46,.50,.49],[.045,.135,.155],step(.42,.92,u));r=np.random.default_rng(4);seeds=P[r.choice(len(P),420,False)];d=cKDTree(seeds).query(P)[0];body=mix(body,[.015,.06,.14],(1-step(.010,.019,d))*step(.35,.6,u)*(z<.55)*.9);c=mix(body,[.015,.13,.42],fin)
    c=c*tone[:,None]
    # deeper than a mackerel, above all behind the head
    f=1+(.24 if young else .40)*step(-.72,-.25,z)*(1-.75*step(.45,1.0,z));P=P.copy();P[:,1]=mid*.6+(y-mid)*f;P[:,0]*=.92
    keep=(abs(np.hypot(P[:,2]-EYE[0],P[:,1]-EYE[1]))<.034)&(abs(P[:,0])>.05);ring=(np.hypot(P[:,2]-EYE[0],P[:,1]-EYE[1])<.052)&(abs(P[:,0])>.05);c[ring]=[.55,.50,.30];c[keep]=[.006,.006,.008];return P,c,I
EYE=(.79,.035)
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True);out={};half=lambda q:(q[0],q[1],np.full(len(q[0]),.5),q[2])
    P,C,I=scan('needlefish');P=P/(np.ptp(P[:,2])/2);C=np.clip(C*1.35,0,.8);P[:,1]-=np.median(P[:,1]);out['Needle']=half(light(P*.6,C,I,620))
    jack=scan('jack-mackerel')
    for n,y,k in(('Trevally',False,2400),('Trevlet',True,900)):P,c,I=trevally(*jack,y);out[n]=half(light(P*.6,c,I,k,3))
    P,C,I=scan('coralfish');C=np.clip(C*1.25,0,.85);out['Coralfish']=half(light(P,C,I,2000,3))
    P,C,I=scan('bream');out['Bream']=half(light(P*.8,C,I,1100,5))
    write(sys.argv[2],out,'Fish',copyright='CC0, scans by ffish.asia / floraZia.com')
