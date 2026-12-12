import {albumAllowances} from './album-allowance.js';
import {albumPolicy,validatePolicy,enforceAlbumPolicy} from './album-policy.js';
import {registerAlbumInvitations} from './album-invitations.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import sharp from 'sharp';
import {themes,layouts,sizes,covers,coverScene,pageText,typography} from '../../client-public/album-model.js';
import {pageAppearance,imageGeometry,photoBoxes,frameGeometry} from '../../client-public/album-render.js';
const error=(status,message)=>Object.assign(new Error(message),{status});
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(next);
const text=(v,n)=>String(v??'').trim().slice(0,n);
function adjustment(a={}){if(!a||typeof a!=='object')a={};const clamp=(v,lo,hi,fallback)=>Number.isFinite(+v)?Math.max(lo,Math.min(hi,+v)):fallback;return{x:clamp(a.x,0,1,.5),y:clamp(a.y,0,1,.5),zoom:clamp(a.zoom,1,3,1)};}
export function validateAlbum(input,allowed){
 if(!input||!Array.isArray(input.pages)||input.pages.length>60)throw error(400,'Choose up to 60 pages');
 if(!Object.hasOwn(sizes,input.size)||!themes.some(t=>t.id===input.theme))throw error(400,'Choose a valid album style and size');
 const seen=new Set();let total=0;
 const check=id=>{if(typeof id!=='string'||!allowed.has(id))throw error(400,'One or more photographs are no longer available');return id;};
 const pages=input.pages.map(p=>{
  if(!p||!layouts.includes(p.layout)||!Array.isArray(p.photoIds)||p.photoIds.length>9||!p.photoIds.length)throw error(400,'Each photo page needs 1 to 9 photographs');
  if(p.theme&&!themes.some(t=>t.id===p.theme))throw error(400,'Unknown page background');
  if(p.fit&&!['contain','cover'].includes(p.fit))throw error(400,'Unknown photo fit');
  total+=p.photoIds.length;if(total>400)throw error(400,'An album can contain up to 400 photo placements');
  const id=text(p.id,80)||crypto.randomUUID();if(seen.has(id))throw error(400,'Duplicate page identifier');seen.add(id);
  let customBoxes;
  if(p.customBoxes){if(!Array.isArray(p.customBoxes)||p.customBoxes.length!==p.photoIds.length)throw error(400,'Custom layout must match its photographs');customBoxes=p.customBoxes.map(b=>{if(!b||!['x','y','w','h'].every(k=>Number.isFinite(b[k]))||b.x<0||b.y<0||b.w<.03||b.h<.03||b.x+b.w>1.00001||b.y+b.h>1.00001)throw error(400,'Keep photo frames inside the page');return{x:b.x,y:b.y,w:b.w,h:b.h};});}
  return{id,photoIds:p.photoIds.map(check),layout:p.layout,title:text(p.title,80),body:text(p.body,240),theme:p.theme||'',fit:p.fit||'contain',background:['paper','accent','art'].includes(p.background)?p.background:'paper',frame:['none','white','gold','heritage','mat'].includes(p.frame)?p.frame:'none',decoration:['none','star','heart','line','dots'].includes(p.decoration)?p.decoration:'none',adjustments:p.photoIds.map((_,i)=>adjustment(p.adjustments?.[i])),...(customBoxes?{customBoxes}:{})};
 });
 return{title:text(input.title,100)||'Our favourite moments',subtitle:text(input.subtitle,160),theme:input.theme,size:input.size,coverId:input.coverId?check(input.coverId):'',coverStyle:covers.includes(input.coverStyle)?input.coverStyle:undefined,coverAdjustment:adjustment(input.coverAdjustment),font:['serif','sans'].includes(input.font)?input.font:'serif',pages};
}
export function registerClientAlbums(app,ctx){
 const {db,root,data,collection,guard,session,cookie,photoOut,audit,rate}=ctx;
 db.exec(`CREATE TABLE IF NOT EXISTS client_albums(id TEXT PRIMARY KEY,collectionId TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,owner TEXT NOT NULL,document TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 1,status TEXT NOT NULL DEFAULT 'draft',approvedRevision INTEGER,feedback TEXT NOT NULL DEFAULT '',updatedAt INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS client_albums_collection ON client_albums(collectionId);`);
 db.exec('CREATE TABLE IF NOT EXISTS client_album_contacts(collectionId TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,owner TEXT NOT NULL,email TEXT NOT NULL,updatedAt INTEGER NOT NULL,PRIMARY KEY(collectionId,owner))');
 db.exec("CREATE TABLE IF NOT EXISTS client_album_notes(id TEXT PRIMARY KEY,albumId TEXT NOT NULL REFERENCES client_albums(id) ON DELETE CASCADE,author TEXT NOT NULL,message TEXT NOT NULL,revision INTEGER NOT NULL,createdAt INTEGER NOT NULL)");
 const allowances=albumAllowances(db);
 registerAlbumInvitations(app,ctx);
 const isAdmin=req=>!!session(req,'admin');
 app.put('/api/admin/album-settings/:slug',wrap((req,res)=>{if(!isAdmin(req))throw error(401,'Administrator access required');const c=collection(req.params.slug,true),policy=validatePolicy({...req.body,...(c.settings.albumProduct==='mini'?{sizes:['mini']}:{})});c.settings.albumPolicy=policy;c.settings.albumsEnabled=req.body.enabled===true;db.prepare('UPDATE collections SET settings=? WHERE id=?').run(JSON.stringify(c.settings),c.id);audit(c.id,'album.settings','',JSON.stringify(policy));res.json(albumPolicy(c.settings));}));
 const owner=(req,res,c)=>{if(c?.settings.albumStandalone)return crypto.createHash('sha256').update('album-invitation:'+c.id).digest('hex');let token=req.cookies.mc_album_owner;if(!/^[a-f0-9]{64}$/.test(token||'')){token=crypto.randomBytes(32).toString('hex');cookie(res,'mc_album_owner',token,180*86400000);}return crypto.createHash('sha256').update(token).digest('hex');};
 function access(req){const c=collection(req.params.slug,true);guard(req,c);if(!isAdmin(req)&&!c.settings.albumsEnabled)throw error(403,'Album making is not enabled for this collection');return c;}
 function photos(c){return db.prepare(`SELECT p.* FROM photos p LEFT JOIN sets s ON s.id=p.setId WHERE p.collectionId=? AND p.type='image' AND p.private=0 AND COALESCE(s.private,0)=0 ORDER BY p.position,p.createdAt`).all(c.id);}
 const contactEmail=(req,res,c)=>db.prepare('SELECT email FROM client_album_contacts WHERE collectionId=? AND owner=?').get(c.id,owner(req,res,c))?.email||'';
 const allowanceInfo=(req,res,c)=>({allowance:allowances.get(c.id,contactEmail(req,res,c)),requests:isAdmin(req)?allowances.pending(c.id):undefined});
 app.post('/api/albums/:slug/download-allowance/request',wrap((req,res)=>{const c=access(req);rate(req,'album.more',10);if(!albumPolicy(c.settings).automaticDownloads||!albumPolicy(c.settings).downloadsEnabled)throw error(403,'Automatic downloads are not enabled');const mail=contactEmail(req,res,c);if(!mail)throw error(400,'Enter your email first');const result=allowances.request(c.id,mail);audit(c.id,'album.more-requested',mail,'');res.json(result);}));
 app.post('/api/albums/:slug/download-allowance/review',wrap((req,res)=>{if(!isAdmin(req))throw error(403,'Administrator access required');const c=access(req);if(!['grant','decline'].includes(req.body.action))throw error(400,'Choose grant or decline');const mail=text(req.body.email,254).toLowerCase();allowances.review(c.id,mail,req.body.action==='grant');audit(c.id,'album.more-'+req.body.action,mail,'');res.json({ok:true});}));
 const output=r=>({...r,owner:undefined,document:JSON.parse(r.document)});
 const adminOutput=r=>({...output(r),clientEmail:db.prepare('SELECT email FROM client_album_contacts WHERE collectionId=? AND owner=?').get(r.collectionId,r.owner)?.email||''});
 function album(req,res,c){const r=db.prepare('SELECT * FROM client_albums WHERE id=? AND collectionId=?').get(req.params.id,c.id);if(!r||(!isAdmin(req)&&r.owner!==owner(req,res,c)))throw error(404,'Album not found');return r;}
 function revision(req,r){if(req.body.revision!==r.revision)throw error(409,'This album changed in another window. Reload before saving.');}
 app.get('/album-studio/:slug',wrap((req,res)=>{const c=access(req);res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex'});res.sendFile(path.join(root,'client-public/album-studio.html'));}));
 app.post('/api/albums/:slug/popup-activity',wrap((req,res)=>{
  const c=access(req);if(!c.settings.albumsEnabled)throw error(403,'Album making is not enabled');rate(req,'album.popup',120);
  const {id,action}=req.body;
  if(!/^[a-f0-9-]{36}$/i.test(id||'')||!['opened','closed','browse','create'].includes(action))throw error(400,'Invalid popup activity');
  const choose=(v,allowed,fallback)=>allowed.includes(v)?v:fallback;
  const meta={source:choose(req.body.source,['automatic','preview'],'automatic'),device:choose(req.body.device,['Mobile','Tablet','Desktop'],'Unknown'),browser:choose(req.body.browser,['Chrome','Safari','Edge','Firefox','Other'],'Other'),platform:choose(req.body.platform,['iOS / iPadOS','Android','Windows','macOS','Linux','Other'],'Other'),seconds:Math.max(0,Math.min(3600,Number(req.body.seconds)||0)),viewer:isAdmin(req)?'Studio':'Guest'};
  const token=req.cookies.mc_album_owner,hash=/^[a-f0-9]{64}$/.test(token||'')?crypto.createHash('sha256').update(token).digest('hex'):'';
  const email=hash?db.prepare('SELECT email FROM client_album_contacts WHERE collectionId=? AND owner=?').get(c.id,hash)?.email||'':'';
  const types=action==='opened'?['album.popup.opened']:['album.popup.closed','album.popup.browse','album.popup.create'];
  db.transaction(()=>{const exists=db.prepare('SELECT 1 FROM activity WHERE collectionId=? AND detail=? AND type IN ('+types.map(()=>'?').join(',')+')').get(c.id,id,...types);if(!exists)audit(c.id,'album.popup.'+action,email,id,meta);})();
  res.json({ok:true});
 }));
 app.post('/api/albums/:slug/contact',wrap((req,res)=>{const c=access(req);rate(req,'album.contact',20);const email=text(req.body.email,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw error(400,'Enter a valid email address');const o=owner(req,res,c);db.prepare('INSERT INTO client_album_contacts(collectionId,owner,email,updatedAt) VALUES(?,?,?,?) ON CONFLICT(collectionId,owner) DO UPDATE SET email=excluded.email,updatedAt=excluded.updatedAt').run(c.id,o,email,Date.now());audit(c.id,'album.email',email,'');res.json({email});}));
 app.get('/api/albums/:slug',wrap((req,res)=>{const c=access(req),o=owner(req,res,c);res.json({...allowanceInfo(req,res,c),email:db.prepare('SELECT email FROM client_album_contacts WHERE collectionId=? AND owner=?').get(c.id,o)?.email||'',collection:{id:c.id,title:c.title,slug:c.slug,enabled:!!c.settings.albumsEnabled,standalone:!!c.settings.albumStandalone,product:c.settings.albumProduct||'custom',policy:albumPolicy(c.settings)},admin:isAdmin(req),photos:photos(c).map(photoOut),albums:db.prepare(`SELECT * FROM client_albums WHERE collectionId=? ${isAdmin(req)?'':'AND owner=?'} ORDER BY updatedAt DESC`).all(...(isAdmin(req)?[c.id]:[c.id,o])).map(isAdmin(req)?adminOutput:output)});}));
 app.get('/api/albums/:slug/:id',wrap((req,res)=>{const c=access(req),r=album(req,res,c);res.set('Cache-Control','no-store').json(isAdmin(req)?adminOutput(r):output(r));}));
 app.get('/api/albums/:slug/:id/notes',wrap((req,res)=>{const c=access(req),r=album(req,res,c);res.set('Cache-Control','no-store').json(db.prepare('SELECT id,author,message,revision,createdAt FROM client_album_notes WHERE albumId=? ORDER BY createdAt,id').all(r.id));}));
 app.post('/api/albums/:slug/:id/notes',wrap((req,res)=>{const c=access(req),r=album(req,res,c);rate(req,'album.note',60);const message=text(req.body.message,2000);if(!message)throw error(400,'Write a message first');const note={id:crypto.randomUUID(),author:isAdmin(req)?'Studio':'Client',message,revision:r.revision,createdAt:Date.now()};db.prepare('INSERT INTO client_album_notes(id,albumId,author,message,revision,createdAt) VALUES(?,?,?,?,?,?)').run(note.id,r.id,note.author,note.message,note.revision,note.createdAt);audit(c.id,'album.note','',r.id,{author:note.author,revision:r.revision});res.status(201).json(note);}));
 app.post('/api/albums/:slug/enable',wrap((req,res)=>{const c=access(req);if(!isAdmin(req))throw error(403,'Administrator access required');c.settings.albumsEnabled=!!req.body.enabled;db.prepare('UPDATE collections SET settings=? WHERE id=?').run(JSON.stringify(c.settings),c.id);audit(c.id,'album.enabled','',String(c.settings.albumsEnabled));res.json({ok:true});}));
 app.post('/api/albums/:slug',wrap((req,res)=>{const c=access(req);rate(req,'album.create',30);const o=owner(req,res,c);const contact=db.prepare('SELECT email FROM client_album_contacts WHERE collectionId=? AND owner=?').get(c.id,o);if(!isAdmin(req)&&!contact)throw error(400,'Enter your email before creating an album');if(db.prepare('SELECT COUNT(*) n FROM client_albums WHERE collectionId=? AND owner=?').get(c.id,o).n>=20)throw error(400,'You already have 20 albums in this collection');const doc=enforceAlbumPolicy(validateAlbum(req.body.document,new Set(photos(c).map(p=>p.id))),c.settings),id=crypto.randomUUID();db.prepare('INSERT INTO client_albums(id,collectionId,owner,document,updatedAt) VALUES(?,?,?,?,?)').run(id,c.id,o,JSON.stringify(doc),Date.now());audit(c.id,'album.created',contact?.email||'',id);res.status(201).json(output(db.prepare('SELECT * FROM client_albums WHERE id=?').get(id)));}));
 app.put('/api/albums/:slug/:id',wrap((req,res)=>{const c=access(req),r=album(req,res,c);revision(req,r);const doc=enforceAlbumPolicy(validateAlbum(req.body.document,new Set(photos(c).map(p=>p.id))),c.settings);db.prepare("UPDATE client_albums SET document=?,revision=revision+1,status='draft',approvedRevision=NULL,feedback='',updatedAt=? WHERE id=?").run(JSON.stringify(doc),Date.now(),r.id);audit(c.id,'album.saved','',r.id);res.json(output(db.prepare('SELECT * FROM client_albums WHERE id=?').get(r.id)));}));
 for(const action of ['submit','approve','changes','revoke'])app.post('/api/albums/:slug/:id/'+action,wrap((req,res)=>{
  const c=access(req),r=album(req,res,c);revision(req,r);const doc=enforceAlbumPolicy(validateAlbum(JSON.parse(r.document),new Set(photos(c).map(p=>p.id))),c.settings,true);
  if(!doc.pages.length||!doc.coverId)throw error(400,'Add a cover photo and at least one photo page');
  if(action!=='submit'&&!isAdmin(req))throw error(403,'Only an administrator can review albums');
  if(action==='approve'&&r.status!=='submitted')throw error(409,'Submit this revision for review first');
  const status={submit:'submitted',approve:'approved',changes:'changes',revoke:'draft'}[action];
  db.prepare('UPDATE client_albums SET status=?,approvedRevision=?,feedback=?,updatedAt=? WHERE id=?').run(status,action==='approve'?r.revision:null,action==='changes'?text(req.body.feedback,1000):'',Date.now(),r.id);audit(c.id,'album.'+action,'',r.id+' revision '+r.revision);res.json(output(db.prepare('SELECT * FROM client_albums WHERE id=?').get(r.id)));
 }));
 let rendering=false;
 app.post('/api/albums/:slug/:id/pdf',wrap(async(req,res)=>{
  const c=access(req),r=album(req,res,c);if(req.body.approvedRevision!==undefined&&(req.body.approvedRevision!==r.revision||r.approvedRevision!==r.revision||r.status!=='approved'))throw error(409,'This approved version is no longer available. Please reopen your gallery.');
  if(!albumPolicy(c.settings).automaticDownloads&&(r.status!=='approved'||r.approvedRevision!==r.revision))throw error(403,'An administrator must approve this version before download');
  const available=photos(c),doc=enforceAlbumPolicy(validateAlbum(JSON.parse(r.document),new Set(available.map(p=>p.id))),c.settings,true);
  if(!albumPolicy(c.settings).downloadsEnabled)throw error(403,'PDF downloads are disabled by the studio');
  const automatic=albumPolicy(c.settings).automaticDownloads;
  const mail=automatic&&!isAdmin(req)?contactEmail(req,res,c):text(req.body.email,254).toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail))throw error(400,'Enter your email address for the download record');
  if(!doc.coverId||!doc.pages.length)throw error(400,'Add a cover photo and at least one photo page');
  if(automatic&&!isAdmin(req)&&allowances.get(c.id,mail).remaining===0)throw error(403,'Your included downloads have been used. Request more from the studio.');
  rate(req,'album.pdf',8);if(rendering)throw error(429,'Another album is being prepared. Please try again shortly.');rendering=true;
  try{const buffer=await renderAlbum(doc,available,{root,data});const latest=db.prepare('SELECT * FROM client_albums WHERE id=?').get(r.id);const current=access(req);if(!latest||latest.revision!==r.revision||((req.body.approvedRevision!==undefined||!albumPolicy(current.settings).automaticDownloads)&&(latest.status!=='approved'||latest.approvedRevision!==latest.revision)))throw error(409,'Approval changed while preparing this PDF');enforceAlbumPolicy(validateAlbum(doc,new Set(photos(current).map(p=>p.id))),current.settings,true);if(!albumPolicy(current.settings).downloadsEnabled)throw error(403,'PDF downloads are disabled');if(!isAdmin(req)&&albumPolicy(current.settings).automaticDownloads){if(contactEmail(req,res,current)!==mail)throw error(409,'Your email changed. Please try again.');if(req.aborted||res.destroyed)throw error(409,'Download cancelled');allowances.consume(c.id,mail);}res.once('finish',()=>{if(res.statusCode<400)audit(c.id,'album.download',mail,'',{title:doc.title,revision:r.revision,kind:'album-pdf'});});res.set('Cache-Control','no-store');res.attachment('album-'+c.slug+'-v'+r.revision+'.pdf').type('pdf').send(buffer);}finally{rendering=false;}
 }));
 // Gallery notices belong only to the browser that created the album.
 return function readyAlbums(req,c){
  if(!c.settings.albumsEnabled||c.settings.albumStandalone||!albumPolicy(c.settings).downloadsEnabled||
     !/^[a-f0-9]{64}$/.test(req.cookies.mc_album_owner||''))return [];
  const rows=db.prepare("SELECT id,revision,document FROM client_albums WHERE collectionId=? AND owner=? AND status='approved' AND approvedRevision=revision ORDER BY updatedAt DESC").all(c.id,owner(req,null,c));
  if(!rows.length)return [];
  if(albumPolicy(c.settings).automaticDownloads&&!isAdmin(req)&&allowances.get(c.id,contactEmail(req,null,c)).remaining===0)return [];
  const allowed=new Set(photos(c).map(p=>p.id));
  const ready=[];
  for(const row of rows){
   try{
    const doc=enforceAlbumPolicy(validateAlbum(JSON.parse(row.document),allowed),c.settings,true);
    if(doc.coverId&&doc.pages.length)ready.push({id:row.id,revision:row.revision,title:doc.title});
   }catch(e){if(e.status!==400)throw e;}
  }
  return ready;
 };
}
export async function renderAlbum(album,photos,{root,data}){
 const [W,H]=sizes[album.size],doc=new PDFDocument({autoFirstPage:false,compress:true,info:{Title:album.title,Author:'InMoment'}}),chunks=[];
 doc.registerFont('AlbumDisplay',path.join(root,'client-public/album-fonts/CormorantGaramond-Medium.ttf'));
 doc.registerFont('AlbumSans',path.join(root,'client-public/album-fonts/Outfit-Regular.ttf'));
 const done=new Promise((resolve,reject)=>{doc.on('data',b=>chunks.push(b));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);});
 const byId=new Map(photos.map(p=>[p.id,p]));
 async function photo(id,box,fit='contain',adjust,frame='none',accent='#b99a61'){
  const p=byId.get(id);if(!p)throw error(400,'Photo unavailable');
  const image=await sharp(path.join(data,'originals',p.storage)).rotate().resize({width:1800,height:1800,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer();
  const x=box.x*W,y=box.y*H,w=box.w*W,h=box.h*H;
  const treatment=frameGeometry(box,album.size,frame,accent);for(const r of treatment.layers){doc.save().lineWidth(r.width).rect(r.x*W,r.y*H,r.w*W,r.h*H);if(r.fill)doc.fillAndStroke(r.fill,r.stroke);else doc.stroke(r.stroke);doc.restore();}const pos=imageGeometry(p,treatment.imageBox,album.size,fit,adjust);doc.save().rect(treatment.imageBox.x*W,treatment.imageBox.y*H,treatment.imageBox.w*W,treatment.imageBox.h*H).clip();doc.image(image,pos.x*W,pos.y*H,{width:pos.w*W,height:pos.h*H});doc.restore();
  if(['white','gold'].includes(frame))doc.save().lineWidth((frame==='white'?5:1.5)*Math.min(1,W/792)).rect(x,y,w,h).stroke(frame==='white'?'#ffffff':accent).restore();
 }
 function background(page,cover=false){const t=pageAppearance(album,page,cover);doc.addPage({size:[W,H],margin:0});doc.rect(0,0,W,H).fill(t.paper);const art=t.art&&path.join(root,'client-public/album-art',t.art);if(art&&fs.existsSync(art))doc.image(art,0,0,{width:W,height:H});doc.fillColor(t.ink);return t;}
 function heading(value,b,size,align='left',font=typography(album).titleFont){doc.font(font).fontSize(size).text(value,b.x*W,b.y*H,{width:b.w*W,height:b.h*H,align,ellipsis:true,lineGap:1});}
 try{
  const ct=background(null,true),cs=coverScene(album,byId.get(album.coverId));if(album.coverId)await photo(album.coverId,cs.photo,cs.fit,album.coverAdjustment,ct.frame||'none',ct.accent);if(cs.overlay){doc.save().fillOpacity(.48).rect(0,H*.65,W,H*.35).fill('#000000').restore();}doc.fillColor(cs.overlay?'#ffffff':ct.ink);heading(album.title,cs.title,typography(album,null,true).title,cs.align);heading(album.subtitle,cs.subtitle,typography(album,null,true).caption,cs.align,'AlbumSans');
  for(const [i,p] of album.pages.entries()){const t=background(p),tx=pageText(p);const boxes=photoBoxes(album,p,p.photoIds.map(id=>byId.get(id)));for(let j=0;j<boxes.length;j++)await photo(p.photoIds[j],boxes[j],p.fit,p.adjustments?.[j],p.frame,t.accent);doc.fillColor(t.ink);heading(p.title,tx.title,typography(album,p).title,tx.align);heading(p.body,tx.body,typography(album,p).caption,tx.align,'AlbumSans');doc.font('AlbumSans').fontSize(typography(album,p).caption*2/3).text(String(i+1),0,.975*H,{width:W,align:'center',lineBreak:false});if(p.decoration&&p.decoration!=='none'){doc.save().strokeColor(t.accent).fillColor(t.accent);const x=W*.93,y=H*.045;if(p.decoration==='line')doc.moveTo(x-22,y).lineTo(x,y).lineWidth(1).stroke();else if(p.decoration==='dots'){for(let j=0;j<3;j++)doc.circle(x-j*6,y,1.3).fill();}else if(p.decoration==='heart'){doc.moveTo(x,y+6).bezierCurveTo(x-14,y-2,x-6,y-12,x,y-5).bezierCurveTo(x+6,y-12,x+14,y-2,x,y+6).fill();}else{doc.moveTo(x,y-7).lineTo(x+2,y-2).lineTo(x+7,y).lineTo(x+2,y+2).lineTo(x,y+7).lineTo(x-2,y+2).lineTo(x-7,y).lineTo(x-2,y-2).closePath().fill();}doc.restore();}}
  doc.end();return await done;
 }catch(e){doc.destroy(e);await done.catch(()=>{});throw e;}
}
