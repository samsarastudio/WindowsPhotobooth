import os,json,subprocess,hashlib,concurrent.futures
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
import pillow_heif
pillow_heif.register_heif_opener()
ROOT=Path('E:/InMoment-Working/threestar-media'); OUT=ROOT/'review'; OUT.mkdir(exist_ok=True)
items=json.loads((ROOT/'download-report.json').read_text());groups={}
for f in items:
 if 'error' not in f:groups.setdefault(f['sha256'],[]).append(f)
unique=[v[0] for v in groups.values()]
def process(pair):
 index,f=pair; f=dict(f);f['index']=index;f['duplicates']=[x['id'] for x in groups[f['sha256']][1:]]
 try:
  if f['type']=='image/heic':
   im=ImageOps.exif_transpose(Image.open(f['path']));f['width'],f['height']=im.size;f['duration']=0;f['audio']=False
   dest=OUT/f'{index:03d}-0.jpg';ImageOps.contain(im.convert('RGB'),(640,640)).save(dest,quality=90);f['frames']=[str(dest)];return f
  probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',f['path']],stderr=subprocess.DEVNULL)); stream=next(s for s in probe['streams'] if s.get('codec_type')=='video'); f['width']=stream.get('width');f['height']=stream.get('height');f['duration']=float(probe.get('format',{}).get('duration') or 0);f['audio']=any(s.get('codec_type')=='audio' for s in probe['streams']);
  stamps=[0] if f['type'].startswith('image/') else [f['duration']*v for v in [.05,.25,.5,.75,.95]]
  f['frames']=[]
  for k,t in enumerate(stamps):
   dest=OUT/f'{index:03d}-{k}.jpg'
   args=['ffmpeg','-hide_banner','-loglevel','error','-y']+(['-ss',str(t)] if t else [])+['-i',f['path'],'-frames:v','1','-vf','scale=640:640:force_original_aspect_ratio=decrease','-update','1',str(dest)]
   subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE);f['frames'].append(str(dest))
 except Exception as e:f['reviewError']=str(e)
 return f
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: reviewed=list(pool.map(process,enumerate(unique,1)))
(OUT/'media-index.json').write_text(json.dumps(reviewed,indent=2))
images=[f for f in reviewed if f['type'].startswith('image/')];videos=[f for f in reviewed if f['type'].startswith('video/')]
def sheet(entries,name,cols=4,w=350,h=280):
 canvas=Image.new('RGB',(cols*w,((len(entries)+cols-1)//cols)*h),'#f1ede5');d=ImageDraw.Draw(canvas)
 for n,(f,frame,label) in enumerate(entries):
  x=(n%cols)*w;y=(n//cols)*h
  if frame and Path(frame).exists():
   im=ImageOps.contain(Image.open(frame),(w-12,h-42));canvas.paste(im,(x+(w-im.width)//2,y+4+(h-42-im.height)//2))
  d.text((x+8,y+h-34),label,fill='#172824');d.text((x+8,y+h-19),f['name'][:39],fill='#172824')
 canvas.save(OUT/name,quality=90)
for start in range(0,len(images),16):sheet([(f,(f.get('frames')or[None])[0],f"{f['index']:03d} | {f.get('width')}x{f.get('height')}") for f in images[start:start+16]],f'images-{start//16+1}.jpg')
for start in range(0,len(videos),4):sheet([(f,p,f"{f['index']:03d} | frame {k+1} | {f.get('duration',0):.1f}s") for f in videos[start:start+4] for k,p in enumerate(f.get('frames',[]))],f'videos-{start//4+1}.jpg',cols=5,w=280,h=240)
print(json.dumps({'unique':len(unique),'images':len(images),'videos':len(videos),'errors':[{ 'name':f['name'],'error':f['reviewError']} for f in reviewed if 'reviewError' in f]}))
