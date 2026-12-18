"""Convert a browser-exported Hockey Blast save to the native Unity JSON schema."""
import json,sys
from pathlib import Path
if len(sys.argv)!=3:raise SystemExit('python3 import_web_save.py browser-save.json unity-save.json')
s=json.loads(Path(sys.argv[1]).read_text());s=s.get('privateContent',s);room=s.get('room',{})
names=['rug','bed','posters','boombox','beanbag','shelf','tv','pc','arcade']
slots={'f1':(.24,.56),'f2':(.49,.56),'f3':(.74,.56),'f4':(.26,.72),'f5':(.5,.72),'f6':(.74,.72),'f7':(.43,.88),'f8':(.59,.88),'w1':(.66,.29),'w2':(.84,.39),'w3':(.45,.34)}
out={'version':1,'coins':max(0,int(room.get('coins',0))),'stars':[0]*40,'owned':[name in room.get('owned',[])for name in names],'placements':[],'blocksLevel':0,'shotsLevel':0,'snap':s.get('decorOptions',{}).get('snap',True)}
for m,mode in enumerate(['blocks','shots']):
 for i,stars in s.get('progress',{}).get(mode,{}).get('stars',{}).items():
  if str(i).isdigit()and 0<=int(i)<20:out['stars'][m*20+int(i)]=max(0,min(3,int(stars)))
 out['blocksLevel' if mode=='blocks' else 'shotsLevel']=max(0,min(19,int(s.get('indices',{}).get(mode,0))))
for name,p in room.get('placements',{}).items():
 if name not in names or not out['owned'][names.index(name)]:continue
 if isinstance(p,str):
  if p not in slots:continue
  x,y=slots[p];p={'x':x,'y':y}
 out['placements'].append({'item':names.index(name),'x':float(p['x']),'y':float(p['y']),'flip':bool(p.get('flip',False)),'scale':p.get('scale',1)if p.get('scale',1)in(.85,1,1.15)else 1})
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,indent=2));print('Unity kaydı oluşturuldu:',sys.argv[2])
