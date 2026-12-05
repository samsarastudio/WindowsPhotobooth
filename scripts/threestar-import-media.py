import json,subprocess,concurrent.futures
from pathlib import Path
from PIL import Image,ImageOps
import pillow_heif
pillow_heif.register_heif_opener()
root=Path('threestar-events');out=root/'media';out.mkdir(exist_ok=True);(root/'data').mkdir(exist_ok=True)
items=json.loads(Path('E:/InMoment-Working/threestar-media/review/media-index.json').read_text())
def make(f):
 n=f['index'];stem=f'{n:03d}';video=f['type'].startswith('video');target=out/(stem+('.mp4' if video else '.webp'));thumb=out/(stem+'-thumb.webp')
 if not thumb.exists():ImageOps.contain(Image.open(f['frames'][0]).convert('RGB'),(480,480)).save(thumb,quality=82)
 if not target.exists():
  if video:
   subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',f['path'],'-an','-vf',"scale=960:720:force_original_aspect_ratio=decrease:force_divisible_by=2",'-c:v','libx264','-threads','2','-preset','veryfast','-crf','26','-movflags','+faststart',str(target)],check=True)
  else:ImageOps.contain(ImageOps.exif_transpose(Image.open(f['path'])).convert('RGB'),(1800,1800)).save(target,quality=86,method=4)
 return {'id':stem,'name':f['name'],'type':'video' if video else 'image','src':'media/'+target.name,'thumb':'media/'+thumb.name,'width':f['width'],'height':f['height'],'alt':'Event photograph' if not video else 'Event video','sourceIndex':n,'review':('Contains app interface; review before use' if 'ScreenRecording' in f['name'] else 'Review before publishing'),'duplicates':len(f['duplicates'])}
with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:media=list(pool.map(make,items))
(root/'data/library.json').write_text(json.dumps(media,indent=2));print('Imported',len(media),'unique media items')
# A stronger wide venue scene: opening room reveal, then a floral stage detail.
clips=[]
for number,start,length in [(72,1,7),(64,1,6)]:
 f=next(x for x in items if x['index']==number);dest=out/f'film-part-{number}.mp4';subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss',str(start),'-i',f['path'],'-t',str(length),'-an','-vf','scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=30,setsar=1','-c:v','libx264','-threads','2','-crf','23',str(dest)],check=True);clips.append(dest)
listing=out/'film-list.txt';listing.write_text(''.join("file '"+x.name+"'\n" for x in clips));subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(listing),'-c','copy','-movflags','+faststart',str(root/'assets/event-film-v2.mp4')],check=True)
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-ss','1','-i',str(root/'assets/event-film-v2.mp4'),'-frames:v','1',str(root/'assets/film-poster-v2.jpg')],check=True)
