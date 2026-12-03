import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import sharp from 'sharp';
import QRCode from 'qrcode';
import {albumPolicy,validatePolicy} from './album-policy.js';
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const fail=(status,message)=>Object.assign(new Error(message),{status});
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res)).catch(next);
export function invitationAccess(db,req,c){
 if(!c.settings.albumStandalone||c.deletedAt||!c.settings.albumsEnabled)return false;
 const token=req.cookies['mc_album_invite_'+c.id];
 return typeof token==='string'&&/^[a-f0-9]{64}$/.test(token)&&!!db.prepare('SELECT 1 FROM client_album_invitations WHERE collectionId=? AND tokenHash=? AND revoked=0 AND expiresAt>?').get(c.id,hash(token),Date.now());
}
export function registerAlbumInvitations(app,ctx){
 const {db,root,data,collection,session,cookie,audit,rate,base,photoOut}=ctx;
 db.exec('CREATE TABLE IF NOT EXISTS client_album_invitations(id TEXT PRIMARY KEY,collectionId TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,tokenHash TEXT NOT NULL,expiresAt INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0,createdAt INTEGER NOT NULL)');
 const requireAdmin=req=>{if(!session(req,'admin'))throw fail(401,'Admin sign-in required');};
 const issue=async(c,id,expiresAt)=>{const token=crypto.randomBytes(32).toString('hex');db.prepare('UPDATE client_album_invitations SET tokenHash=?,expiresAt=?,revoked=0 WHERE id=?').run(hash(token),expiresAt,id);const url=base+'/album-invite/'+token;return {id,url,qr:await QRCode.toDataURL(url),expiresAt,slug:c.slug};};
 app.get('/admin/albums',wrap((req,res)=>{requireAdmin(req);res.set('Cache-Control','no-store').sendFile(path.join(root,'client-public/album-admin.html'));}));
 app.get('/api/admin/album-invitations',wrap((req,res)=>{requireAdmin(req);res.json(db.prepare('SELECT i.id,i.collectionId,i.expiresAt,i.revoked,c.title,c.slug FROM client_album_invitations i JOIN collections c ON c.id=i.collectionId WHERE c.deletedAt IS NULL ORDER BY i.createdAt DESC').all());}));
 app.post('/api/admin/album-invitations',wrap(async(req,res)=>{
  requireAdmin(req);const product=req.body.product||'custom';if(!['mini','custom'].includes(product))throw fail(400,'Choose a valid album type');const policy=validatePolicy({...req.body.policy,...(product==='mini'?{sizes:['mini']}:{})}),title=String(req.body.title||'').trim().slice(0,120),days=Number(req.body.days||30);if(!title||!Number.isInteger(days)||days<1||days>365)throw fail(400,'Enter a client/project name and expiry of 1–365 days.');
  const id=crypto.randomUUID(),cid=crypto.randomUUID(),slug='album-'+crypto.randomBytes(16).toString('hex'),now=Date.now(),expiresAt=now+days*86400000;
  db.transaction(()=>{db.prepare('INSERT INTO collections(id,slug,title,date,description,status,settings,design,createdAt) VALUES(?,?,?,?,?,?,?,?,?)').run(cid,slug,title,'','','draft',JSON.stringify({albumStandalone:true,albumProduct:product,albumsEnabled:req.body.policy?.enabled!==false,homepageVisible:false,albumPolicy:policy}),'{}',now);db.prepare('INSERT INTO client_album_invitations(id,collectionId,tokenHash,expiresAt,createdAt) VALUES(?,?,?,?,?)').run(id,cid,'',expiresAt,now);})();
  audit(cid,'album.invitation.created','',id);res.status(201).json(await issue(collection(cid),id,expiresAt));
 }));
 app.post('/api/admin/album-invitations/:id/:action',wrap(async(req,res)=>{
  requireAdmin(req);const i=db.prepare('SELECT * FROM client_album_invitations WHERE id=?').get(req.params.id);if(!i)throw fail(404,'Invitation not found');
  if(req.params.action==='revoke'){db.prepare('UPDATE client_album_invitations SET revoked=1 WHERE id=?').run(i.id);audit(i.collectionId,'album.invitation.revoked','',i.id);return res.json({ok:true});}
  if(req.params.action!=='renew')throw fail(404,'Unknown action');audit(i.collectionId,'album.invitation.renewed','',i.id);res.json(await issue(collection(i.collectionId),i.id,Date.now()+30*86400000));
 }));
 app.get('/album-invite/:token',wrap((req,res)=>{
  res.set({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'});const token=req.params.token;if(!/^[a-f0-9]{64}$/.test(token))throw fail(404,'Invitation unavailable');
  const i=db.prepare('SELECT * FROM client_album_invitations WHERE tokenHash=? AND revoked=0 AND expiresAt>?').get(hash(token),Date.now());if(!i)throw fail(404,'This invitation has expired or been revoked');const c=collection(i.collectionId);if(c.deletedAt||!c.settings.albumsEnabled)throw fail(404,'This album is unavailable');cookie(res,'mc_album_invite_'+c.id,token,i.expiresAt-Date.now());res.redirect('/album-studio/'+c.slug);
 }));
 const upload=multer({dest:path.join(data,'tmp'),limits:{fileSize:20*1024*1024,files:20,fields:0}}).array('files',20),locks=new Set();
 function uploadAccess(req){const c=collection(req.params.slug,true);if(!invitationAccess(db,req,c))throw fail(403,'An active album invitation is required');if(!albumPolicy(c.settings).uploadsEnabled)throw fail(403,'Uploads are disabled for this album');return c;}
 app.post('/api/albums/:slug/uploads',(req,res,next)=>{try{uploadAccess(req);rate(req,'album.upload',30);upload(req,res,next);}catch(e){next(e);}},wrap(async(req,res)=>{
  const made=[];let cid;
  try{const c=uploadAccess(req);cid=c.id;if(locks.has(cid))throw fail(409,'An upload is already running. Try again shortly.');locks.add(cid);req.albumUploadLock=true;
   const files=req.files||[];if(!files.length)throw fail(400,'Choose photographs to upload');if(db.prepare('SELECT COUNT(*) n FROM photos WHERE collectionId=?').get(cid).n+files.length>200)throw fail(400,'Maximum 200 uploaded photographs per invitation');
   for(const file of files){const id=crypto.randomUUID(),storage=id+'.jpg',original=path.join(data,'originals',storage),preview=path.join(data,'previews',storage);made.push({id,storage,original,preview,filename:path.basename(file.originalname).slice(0,250)});await sharp(file.path,{limitInputPixels:80000000}).rotate().flatten({background:'#fff'}).jpeg({quality:94}).toFile(original);await sharp(original).resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).jpeg({quality:86}).toFile(preview);Object.assign(made.at(-1),await sharp(original).metadata());}
   uploadAccess(req);db.transaction(()=>{for(const [n,p]of made.entries())db.prepare('INSERT INTO photos(id,collectionId,filename,storage,width,height,position,createdAt) VALUES(?,?,?,?,?,?,?,?)').run(p.id,cid,p.filename,p.storage,p.width,p.height,Date.now()+n,Date.now());})();
   audit(cid,'album.photos.uploaded','',String(made.length));res.status(201).json({photos:made.map(p=>photoOut(db.prepare('SELECT * FROM photos WHERE id=?').get(p.id)))});made.length=0;
  }finally{for(const p of made)for(const f of [p.original,p.preview])fs.rmSync(f,{force:true});for(const f of req.files||[])fs.rmSync(f.path,{force:true});if(req.albumUploadLock)locks.delete(cid);}
 }));
}
