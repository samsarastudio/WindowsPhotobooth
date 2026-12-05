const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=__dirname,data=path.join(root,'data');fs.mkdirSync(data,{recursive:true});
const read=name=>JSON.parse(fs.readFileSync(path.join(data,name),'utf8'));
function save(name,value){const file=path.join(data,name),tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2));fs.renameSync(tmp,file)}
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))};
async function body(req){let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>70*1024*1024)throw Error('Upload is too large');chunks.push(chunk)}return JSON.parse(Buffer.concat(chunks).toString())}
function publicEvents(){const library=read('library.json');return read('events.json').filter(e=>e.status==='published').map(e=>({...e,media:e.media.map(id=>library.find(m=>m.id===id)).filter(Boolean).map(({id,src,thumb,type,alt,width,height})=>({id,src,thumb,type,alt,width,height}))}))}
const types={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.mp4':'video/mp4','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');let p=decodeURIComponent(url.pathname);
 // Local authoring preview only. Do not place this server behind the production tunnel.
 if(!/^127\.0\.0\.1(?::\d+)?$|^localhost(?::\d+)?$/.test(req.headers.host||'')){res.writeHead(403).end();return}
 if(p==='/api/events'&&req.method==='GET')return json(res,200,publicEvents());
 if(p.startsWith('/api/studio/')){
  if(req.method!=='GET'&&(req.headers['x-threestar-studio']!=='1'||(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`)))return json(res,403,{error:'Use the local Event Studio'});
  if(p==='/api/studio/state'&&req.method==='GET')return json(res,200,{library:read('library.json'),events:read('events.json')});
  if(p==='/api/studio/event'&&req.method==='POST'){
   const e=await body(req),library=read('library.json'),known=new Set(library.map(m=>m.id));
   if(typeof e.title!=='string'||!e.title.trim()||e.title.length>120||!Array.isArray(e.media)||!e.media.length||e.media.length>300||e.media.some(id=>!known.has(id)))return json(res,400,{error:'Add a title and 1–300 valid media items.'});
   const clean={id:typeof e.id==='string'&&/^[a-z0-9-]{1,80}$/.test(e.id)?e.id:crypto.randomUUID(),title:e.title.trim(),description:String(e.description||'').slice(0,3000),category:e.category==='details'?'details':'celebrations',location:String(e.location||'').slice(0,150),date:String(e.date||'').slice(0,20),status:e.status==='published'?'published':'draft',media:[...new Set(e.media)],cover:e.media.includes(e.cover)?e.cover:e.media[0]};
   const events=read('events.json'),at=events.findIndex(x=>x.id===clean.id);if(at>=0)events[at]=clean;else events.push(clean);save('events.json',events);return json(res,200,clean)
  }
  if(p==='/api/studio/upload'&&req.method==='POST'){
   const input=await body(req);if(typeof input.base64!=='string')throw Error('Missing image');const bytes=Buffer.from(input.base64,'base64');
   let ext,type;if(bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'){ext='webp';type='image'}else if(bytes[0]===255&&bytes[1]===216&&bytes[2]===255){ext='jpg';type='image'}else if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){ext='png';type='image'}else if(bytes.subarray(4,8).toString()==='ftyp'){ext='mp4';type='video'}else return json(res,400,{error:'Use JPEG, PNG, WebP or MP4 media.'});
   if(bytes.length>(type==='video'?50:8)*1024*1024)return json(res,400,{error:'Image limit: 8 MB. Video limit: 50 MB.'});
   const id=crypto.createHash('sha256').update(bytes).digest('hex').slice(0,24),library=read('library.json');let media=library.find(m=>m.id===id);if(!media){const src=`media/${id}.${ext}`;fs.writeFileSync(path.join(root,src),bytes);media={id,name:String(input.name||'Uploaded media').slice(0,200),type,src,thumb:type==='image'?src:'assets/film-poster-v2.jpg',alt:String(input.alt||'Event photograph').slice(0,300),width:Math.max(1,Math.min(12000,Number(input.width)||1200)),height:Math.max(1,Math.min(12000,Number(input.height)||800)),review:'New upload; review before publishing'};library.push(media);save('library.json',library)}return json(res,201,media)
  }
  return json(res,404,{error:'Not found'});
 }
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
 if(p==='/')p='/index.html';if(p==='/studio')p='/studio.html';
 if(!/^\/(?:index\.html|studio\.html|style\.css|studio\.css|app\.js|studio\.js|assets\/[^/]+|media\/[^/]+)$/.test(p)){res.writeHead(404).end();return}
 const file=path.resolve(root,'.'+p);if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
 const stat=fs.statSync(file);if(!stat.isFile()){res.writeHead(404).end();return}
 let headers={'Content-Type':types[path.extname(file)]||'application/octet-stream','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin'};
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const start=+range[1],end=range[2]?Math.min(+range[2],stat.size-1):stat.size-1;if(start>end){res.writeHead(416).end();return}res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${stat.size}`,'Content-Length':end-start+1});fs.createReadStream(file,{start,end}).pipe(res)}else{res.writeHead(200,{...headers,'Content-Length':stat.size});if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res)}
 }catch(e){if(!res.headersSent)json(res,e.code==='ENOENT'?404:400,{error:e.code==='ENOENT'?'Not found':e.message});else res.end()}});
server.listen(Number(process.env.PORT)||3045,'127.0.0.1',()=>console.log(`Threestar preview: http://127.0.0.1:${server.address().port} · Studio: /studio`));
