import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import {themes,layouts,sizes,slots,themeFor} from '../../client-public/album-model.js';
const error=(status,message)=>Object.assign(new Error(message),{status});
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(next);
const text=(v,n)=>String(v??'').trim().slice(0,n);
export function validateAlbum(input,allowed){
 if(!input||!Array.isArray(input.pages)||input.pages.length>60)throw error(400,'Choose up to 60 pages');
 if(!sizes[input.size]||!themes.some(t=>t.id===input.theme))throw error(400,'Choose a valid album style and size');
 const seen=new Set();let total=0;
 const check=id=>{if(typeof id!=='string'||!allowed.has(id))throw error(400,'One or more photographs are no longer available');return id;};
 const pages=input.pages.map(p=>{
  if(!p||!layouts.includes(p.layout)||!Array.isArray(p.photoIds)||p.photoIds.length>9||!p.photoIds.length)throw error(400,'Each photo page needs 1 to 9 photographs');
  if(p.theme&&!themes.some(t=>t.id===p.theme))throw error(400,'Unknown page background');
  if(p.fit&&!['contain','cover'].includes(p.fit))throw error(400,'Unknown photo fit');
  total+=p.photoIds.length;if(total>400)throw error(400,'An album can contain up to 400 photo placements');
  const id=text(p.id,80)||crypto.randomUUID();if(seen.has(id))throw error(400,'Duplicate page identifier');seen.add(id);
  return{id,photoIds:p.photoIds.map(check),layout:p.layout,title:text(p.title,80),body:text(p.body,240),theme:p.theme||'',fit:p.fit||'contain'};
 });
 return{title:text(input.title,100)||'Our favourite moments',subtitle:text(input.subtitle,160),theme:input.theme,size:input.size,coverId:input.coverId?check(input.coverId):'',font:['serif','sans'].includes(input.font)?input.font:'serif',pages};
}
export function registerClientAlbums(app,ctx){
 const {db,root,data,collection,guard,session,cookie,photoOut,audit,rate}=ctx;
 db.exec(`CREATE TABLE IF NOT EXISTS client_albums(id TEXT PRIMARY KEY,collectionId TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,owner TEXT NOT NULL,document TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,status TEXT NOT NULL DEFAULT 'draft',approvedRevision INTEGER,feedback TEXT NOT NULL DEFAULT '',updatedAt INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS client_albums_collection ON client_albums(collectionId);`);
 const isAdmin=req=>!!session(req,'admin');
 const owner=(req,res)=>{let token=req.cookies.mc_album_owner;if(!/^[a-f0-9]{64}$/.test(token||'')){token=crypto.randomBytes(32).toString('hex');cookie(res,'mc_album_owner',token,180*86400000);}return crypto.createHash('sha256').update(token).digest('hex');};
 function access(req){const c=collection(req.params.slug,true);guard(req,c);if(!isAdmin(req)&&!c.settings.albumsEnabled)throw error(403,'Album making is not enabled for this collection');return c;}
 function photos(c){return db.prepare(`SELECT p.* FROM photos p LEFT JOIN sets s ON s.id=p.setId WHERE p.collectionId=? AND p.type='image' AND p.private=0 AND COALESCE(s.private,0)=0 ORDER BY p.position,p.createdAt`).all(c.id);}
 const output=r=>({...r,owner:undefined,document:JSON.parse(r.document)});
 function album(req,res,c){const r=db.prepare('SELECT * FROM client_albums WHERE id=? AND collectionId=?').get(req.params.id,c.id);if(!r||(!isAdmin(req)&&r.owner!==owner(req,res)))throw error(404,'Album not found');return r;}
 function revision(req,r){if(req.body.revision!==r.revision)throw error(409,'This album changed in another window. Reload before saving.');}
 app.get('/album-studio/:slug',wrap((req,res)=>{const c=collection(req.params.slug,true);res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex'});res.sendFile(path.join(root,'client-public/album-studio.html'));}));
 app.get('/api/albums/:slug',wrap((req,res)=>{const c=access(req),o=owner(req,res);res.json({collection:{id:c.id,title:c.title,slug:c.slug,enabled:!!c.settings.albumsEnabled},admin:isAdmin(req),photos:photos(c).map(photoOut),albums:db.prepare(`SELECT * FROM client_albums WHERE collectionId=? ${isAdmin(req)?'':'AND owner=?'} ORDER BY updatedAt DESC`).all(...(isAdmin(req)?[c.id]:[c.id,o])).map(output)});}));
 app.post('/api/albums/:slug/enable',wrap((req,res)=>{const c=access(req);if(!isAdmin(req))throw error(403,'Administrator access required');c.settings.albumsEnabled=!!req.body.enabled;db.prepare('UPDATE collections SET settings=? WHERE id=?').run(JSON.stringify(c.settings),c.id);audit(c.id,'album.enabled','',String(c.settings.albumsEnabled));res.json({ok:true});}));
 app.post('/api/albums/:slug',wrap((req,res)=>{const c=access(req);rate(req,'album.create',30);const o=owner(req,res);if(db.prepare('SELECT COUNT(*) n FROM client_albums WHERE collectionId=? AND owner=?').get(c.id,o).n>=20)throw error(400,'You already have 20 albums in this collection');const doc=validateAlbum(req.body.document,new Set(photos(c).map(p=>p.id))),id=crypto.randomUUID();db.prepare('INSERT INTO client_albums(id,collectionId,owner,document,updatedAt) VALUES(?,?,?,?,?)').run(id,c.id,o,JSON.stringify(doc),Date.now());audit(c.id,'album.created','',id);res.status(201).json(output(db.prepare('SELECT * FROM client_albums WHERE id=?').get(id)));}));
 app.put('/api/albums/:slug/:id',wrap((req,res)=>{const c=access(req),r=album(req,res,c);revision(req,r);const doc=validateAlbum(req.body.document,new Set(photos(c).map(p=>p.id)));db.prepare("UPDATE client_albums SET document=?,revision=revision+1,status='draft',approvedRevision=NULL,feedback='',updatedAt=? WHERE id=?").run(JSON.stringify(doc),Date.now(),r.id);audit(c.id,'album.saved','',r.id);res.json(output(db.prepare('SELECT * FROM client_albums WHERE id=?').get(r.id)));}));
 for(const action of ['submit','approve','changes','revoke'])app.post('/api/albums/:slug/:id/'+action,wrap((req,res)=>{
  const c=access(req),r=album(req,res,c);revision(req,r);const doc=validateAlbum(JSON.parse(r.document),new Set(photos(c).map(p=>p.id)));
  if(!doc.pages.length||!doc.coverId)throw error(400,'Add a cover photo and at least one photo page');
  if(action!=='submit'&&!isAdmin(req))throw error(403,'Only an administrator can review albums');
  if(action==='approve'&&r.status!=='submitted')throw error(409,'Submit this revision for review first');
  const status={submit:'submitted',approve:'approved',changes:'changes',revoke:'draft'}[action];
  db.prepare('UPDATE client_albums SET status=?,approvedRevision=?,feedback=?,updatedAt=? WHERE id=?').run(status,action==='approve'?r.revision:null,action==='changes'?text(req.body.feedback,1000):'',Date.now(),r.id);audit(c.id,'album.'+action,'',r.id+' revision '+r.revision);res.json(output(db.prepare('SELECT * FROM client_albums WHERE id=?').get(r.id)));
 }));
 let rendering=false;
 app.post('/api/albums/:slug/:id/pdf',wrap(async(req,res)=>{
  const c=access(req),r=album(req,res,c);if(r.status!=='approved'||r.approvedRevision!==r.revision)throw error(403,'An administrator must approve this version before download');
  const available=photos(c),doc=validateAlbum(JSON.parse(r.document),new Set(available.map(p=>p.id)));
  const mail=text(req.body.email,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))throw error(400,'Enter your email address for the download record');
  rate(req,'album.pdf',8);if(rendering)throw error(429,'Another album is being prepared. Please try again shortly.');rendering=true;
  try{const buffer=await renderAlbum(doc,available,{root,data});const latest=db.prepare('SELECT * FROM client_albums WHERE id=?').get(r.id);const current=access(req);if(!latest||latest.revision!==r.revision||latest.status!=='approved')throw error(409,'Approval changed while preparing this PDF');validateAlbum(doc,new Set(photos(current).map(p=>p.id)));audit(c.id,'album.download',mail,r.id+' revision '+r.revision);res.set('Cache-Control','no-store');res.attachment('album-'+c.slug+'-v'+r.revision+'.pdf').type('pdf').send(buffer);}finally{rendering=false;}
 }));
}
export async function renderAlbum(album,photos,{root,data}){
 const [W,H]=sizes[album.size],doc=new PDFDocument({autoFirstPage:false,compress:true,info:{Title:album.title,Author:'InMoment'}}),chunks=[];
 const done=new Promise((resolve,reject)=>{doc.on('data',b=>chunks.push(b));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);});
 const byId=new Map(photos.map(p=>[p.id,p]));
 async function photo(id,box,fit='contain'){
  const p=byId.get(id);if(!p)throw error(400,'Photo unavailable');
  const image=await sharp(path.join(data,'originals',p.storage)).rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer();
  const x=box.x*W,y=box.y*H,w=box.w*W,h=box.h*H;
  doc.save().rect(x,y,w,h).clip();doc.image(image,x,y,{[fit==='cover'?'cover':'fit']:[w,h],align:'center',valign:'center'});doc.restore();
 }
 function background(id){const t=themeFor(id);doc.addPage({size:[W,H],margin:0});doc.rect(0,0,W,H).fill(t.paper);const art=t.art&&path.join(root,'client-public/album-art',t.art);if(art&&fs.existsSync(art))doc.image(art,0,0,{width:W,height:H});doc.fillColor(t.ink);return t;}
 function heading(value,y,size){doc.font(album.font==='sans'?'Helvetica':'Times-Roman').fontSize(size).text(value,.055*W,y*H,{width:.89*W,height:.09*H,align:'center',ellipsis:true,lineBreak:false});}
 try{
  background(album.theme);heading(album.title,.075,28);heading(album.subtitle,.14,12);if(album.coverId)await photo(album.coverId,{x:.13,y:.23,w:.74,h:.62});
  for(const [i,p] of album.pages.entries()){const t=background(p.theme||album.theme);heading(p.title,.055,19);const boxes=slots(p.layout,p.photoIds.length,p.photoIds.map(id=>byId.get(id)),album.size);for(let j=0;j<boxes.length;j++)await photo(p.photoIds[j],boxes[j],p.fit);doc.fillColor(t.ink);heading(p.body,.92,10);doc.font('Helvetica').fontSize(8).text(String(i+1),0,.975*H,{width:W,align:'center',lineBreak:false});}
  doc.end();return await done;
 }catch(e){doc.destroy();throw e;}
}
