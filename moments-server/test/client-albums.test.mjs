import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {createClientApp} from '../src/client/server.js';
import {slots,layouts} from '../client-public/album-model.js';
import {validateAlbum} from '../src/client/albums.js';
import {imageGeometry,renderPage,photoBoxes} from '../client-public/album-render.js';

test('Empty story pages reclaim the text column and previews use album typography',()=>{
 const photos=[{id:'a',width:400,height:600},{id:'b',width:600,height:400}],album={size:'landscape',theme:'linen',font:'serif'};
 const page={layout:'story',photoIds:['a','b'],title:' ',body:''};
 assert.deepEqual(photoBoxes(album,page,photos),slots('editorial',2,photos,'landscape'));
 page.title='Little moments';
 assert.deepEqual(photoBoxes(album,page,photos),slots('story',2,photos,'landscape'));
 const html=renderPage(album,page,0,photos);
 assert.match(html,/font-family:AlbumDisplay/);assert.match(html,/text-align:left/);
});

test('Advanced album settings survive validation and reject invalid frame geometry',()=>{
 const input={size:'landscape',theme:'linen',coverId:'a',coverStyle:'split',coverAdjustment:{x:.2,y:.3,zoom:1.2},pages:[{id:'p',layout:'story',photoIds:['a'],fit:'cover',background:'art',frame:'gold',decoration:'star',adjustments:[{x:.2,y:.8,zoom:2}],customBoxes:[{x:.1,y:.2,w:.4,h:.6}]}]};
 const result=validateAlbum(input,new Set(['a']));
 assert.equal(result.coverStyle,'split');assert.deepEqual(result.coverAdjustment,input.coverAdjustment);
 for(const field of ['background','frame','decoration','adjustments','customBoxes'])assert.deepEqual(result.pages[0][field],input.pages[0][field]);
 assert.throws(()=>validateAlbum({...input,size:'__proto__'},new Set(['a'])));
 assert.throws(()=>validateAlbum({...input,pages:[{...input.pages[0],customBoxes:[{x:.9,y:0,w:.5,h:.5}]}]},new Set(['a'])));
});

test('Preview preserves photo proportions and uses shared frame geometry',()=>{
 const photo={id:'a',width:400,height:600,filename:'portrait',url:'/photo.jpg'},box={x:.1,y:.1,w:.8,h:.8};
 const p=imageGeometry(photo,box,'landscape','contain');
 assert.ok(Math.abs((p.w*792)/(p.h*576)-2/3)<1e-9);
 assert.ok(p.x>=box.x&&p.y>=box.y&&p.w<=box.w&&p.h<=box.h);
 const album={size:'landscape',theme:'linen',title:'A <story>',coverId:'a',pages:[]};
 const html=renderPage(album,{photoIds:['a'],layout:'story',fit:'contain',background:'art',title:'Together'},0,[photo]);
 assert.match(html,/linen-v2.jpg/);assert.match(html,/Together/);assert.match(html,/photo-box/);
 assert.match(renderPage(album,{},-1,[photo]),/A &lt;story&gt;/);
});

test('Album revisions, ownership, approval and live photo visibility gate PDF downloads',async t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'album-qa-'));
 const client=createClientApp({dataDir:data,adminPassword:'album-test-password',sessionSecret:'album-test-secret-at-least-32-characters',baseUrl:'http://127.0.0.1',secureCookies:false});
 const server=client.app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));client.close();fs.rmSync(data,{recursive:true,force:true});});
 async function call(url,method='GET',body,cookie=''){const r=await fetch(base+url,{method,headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return{status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],body:r.headers.get('content-type')?.includes('json')?await r.json():Buffer.from(await r.arrayBuffer())};}
 const login=await call('/api/admin/login','POST',{password:'album-test-password'}),admin=login.cookie;
 const c=(await call('/api/admin/collections','POST',{title:'Album QA'},admin)).body;
 await call('/api/admin/collections/'+c.id,'PATCH',{status:'published'},admin);
 const endpoint='/api/albums/'+c.slug;
 assert.equal((await call(endpoint)).status,403);
 assert.equal((await call(endpoint+'/enable','POST',{enabled:true},admin)).status,200);
 async function upload(width,height){const form=new FormData();form.append('files',new Blob([await sharp({create:{width,height,channels:3,background:'#ab6647'}}).jpeg().toBuffer()],{type:'image/jpeg'}),'image.jpg');const r=await fetch(base+'/api/admin/collections/'+c.id+'/photos',{method:'POST',headers:{cookie:admin},body:form});assert.equal(r.status,201);}
 await upload(300,450);await upload(600,400);
 const list=await call(endpoint),owner=list.cookie,ids=list.body.photos.map(p=>p.id);
 const doc={title:'Our memories',subtitle:'A beautiful day',size:'landscape',theme:'botanical',coverId:ids[0],font:'serif',pages:[{id:'p1',layout:'pair',photoIds:ids,title:'Together',body:'The little moments',fit:'contain'}]};
 assert.equal((await call(endpoint,'POST',{document:{...doc,coverId:'outsider'}},owner)).status,400);
 assert.equal((await call(endpoint,'POST',{document:doc},owner)).status,400);
 assert.equal((await call(endpoint+'/contact','POST',{email:'bad'},owner)).status,400);
 assert.equal((await call(endpoint+'/contact','POST',{email:'guest@example.com'},owner)).status,200);
 assert.equal((await call(endpoint,'GET',null,owner)).body.email,'guest@example.com');
 const created=await call(endpoint,'POST',{document:doc},owner);assert.equal(created.status,201,JSON.stringify(created.body));let a=created.body;const url=endpoint+'/'+a.id;
 // Simulate upgrading a database that already has a draft but no collaboration table.
 const savedDraft=client.db.prepare('SELECT * FROM client_albums WHERE id=?').get(a.id);
 client.db.exec('DROP TABLE client_album_notes');
 const upgraded=createClientApp({dataDir:data,adminPassword:'album-test-password',sessionSecret:'album-test-secret-at-least-32-characters',baseUrl:'http://127.0.0.1',secureCookies:false});
 try{assert.deepEqual(upgraded.db.prepare('SELECT * FROM client_albums WHERE id=?').get(a.id),savedDraft);}finally{upgraded.close();}
 // Constructing and saving a new gallery-order album must not rewrite the old draft.
 const {galleryPages}=await import('../client-public/album-model.js');
 const newAlbum=await call(endpoint,'POST',{document:{...doc,pages:galleryPages([...ids].reverse(),{minPages:1,maxPages:24},doc.theme)}},owner);
 assert.equal(newAlbum.status,201);
 assert.deepEqual(client.db.prepare('SELECT * FROM client_albums WHERE id=?').get(a.id),savedDraft);
 assert.equal((await call(url+'/pdf','POST',{email:'test@example.com'},owner)).status,403);
 const adminDrafts=(await call(endpoint,'GET',null,admin)).body.albums;
 assert.equal(adminDrafts.find(d=>d.id===a.id).clientEmail,'guest@example.com');assert.equal(adminDrafts.find(d=>d.id===a.id).status,'draft');
 assert.equal((await call(url,'GET',null,owner)).body.clientEmail,undefined);
 assert.equal((await call(url+'/notes','POST',{message:'Please help with the cover'},owner)).status,201);
 assert.equal((await call(url+'/notes','POST',{message:'Happy to help'},admin)).body.author,'Studio');
 assert.deepEqual(client.db.prepare('SELECT * FROM client_albums WHERE id=?').get(a.id),savedDraft);
 const notes=(await call(url+'/notes','GET',null,owner)).body;
 assert.equal(notes.length,2);assert.equal(notes[0].revision,1);
 const other=await call(endpoint);assert.equal(other.body.albums.length,0);
 assert.equal((await call(url,'PUT',{revision:1,document:doc},other.cookie)).status,404);
 assert.equal((await call(url,'GET',null,other.cookie)).status,404);
 assert.equal((await call(url+'/notes','GET',null,other.cookie)).status,404);
 assert.equal((await call(url+'/notes','POST',{message:'Intruder'},other.cookie)).status,404);
 assert.equal((await call(url+'/approve','POST',{revision:1},owner)).status,403);
 assert.equal((await call(url+'/approve','POST',{revision:1},admin)).status,409);
 assert.equal((await call(url+'/submit','POST',{revision:1},owner)).status,200);
 assert.equal((await call(url+'/approve','POST',{revision:1},admin)).status,200);
 const ready=async cookie=>(await call('/api/gallery/'+c.slug,'GET',null,cookie)).body.readyAlbums;
 assert.deepEqual(await ready(owner),[{id:a.id,revision:1,title:doc.title}]);
 assert.deepEqual(await ready(other.cookie),[]);
 assert.deepEqual(await ready(admin),[]);
 assert.equal((await call(url+'/pdf','POST',{email:'test@example.com',approvedRevision:2},owner)).status,409);
 const approvedBefore=client.db.prepare('SELECT * FROM client_albums WHERE id=?').get(a.id);
 await call(url,'GET',null,admin);await call(url+'/notes','POST',{message:'Reviewed without editing'},admin);
 assert.deepEqual(client.db.prepare('SELECT * FROM client_albums WHERE id=?').get(a.id),approvedBefore);
 const pdf=await call(url+'/pdf','POST',{email:'test@example.com',approvedRevision:1},owner);assert.equal(pdf.status,200,JSON.stringify(pdf.body));assert.equal(pdf.body.subarray(0,5).toString(),'%PDF-');
 a=(await call(url,'PUT',{revision:1,document:{...doc,title:'Edited'}},owner)).body;assert.equal(a.status,'draft');assert.equal(a.revision,2);assert.deepEqual(await ready(owner),[]);
 assert.equal((await call(url+'/pdf','POST',{email:'test@example.com'},owner)).status,403);
 assert.equal((await call(url,'PUT',{revision:1,document:doc},owner)).status,409);
 await call(url+'/submit','POST',{revision:2},owner);await call(url+'/approve','POST',{revision:2},admin);
 await call('/api/admin/photos/'+ids[0],'PATCH',{private:true},admin);
 assert.equal((await call(url+'/pdf','POST',{email:'test@example.com'},owner)).status,400);
 await call('/api/admin/photos/'+ids[0],'PATCH',{private:false},admin);
 assert.equal((await ready(owner))[0].revision,2);
 await call(url+'/revoke','POST',{revision:2},admin);
 assert.deepEqual(await ready(owner),[]);
 assert.equal((await call(url+'/pdf','POST',{email:'test@example.com'},owner)).status,403);
 const edited=await call(url,'PUT',{revision:2,document:{...doc,title:'Studio collaboration'}},admin);
 assert.equal(edited.status,200);assert.equal(edited.body.revision,3);
 assert.equal((await call(url,'GET',null,owner)).body.document.title,'Studio collaboration');
 assert.equal((await call(url,'PUT',{revision:2,document:doc},owner)).status,409);
 assert.equal((await call(url+'/notes','GET',null,owner)).body.length,3);
 await call(endpoint+'/enable','POST',{enabled:false},admin);assert.equal((await call(endpoint,'GET',null,owner)).status,403);
});
test('Album layouts remain inside the page without overlaps across all formats and counts',()=>{
 for(const size of ['landscape','portrait','square'])for(const layout of layouts)for(let count=1;count<=9;count++){
  const boxes=slots(layout,count,Array.from({length:count},(_,i)=>({width:i%2?600:400,height:i%2?400:600})),size);
  assert.equal(boxes.length,count);for(const b of boxes){assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=1&&b.y+b.h<=1);assert.ok(b.w>0&&b.h>0);}
  for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert.ok(a.x+a.w<=b.x+1e-9||b.x+b.w<=a.x+1e-9||a.y+a.h<=b.y+1e-9||b.y+b.h<=a.y+1e-9);}
 }
});
import {frameGeometry,pageAppearance} from '../client-public/album-render.js';
import {themes,autoPages,sizes} from '../client-public/album-model.js';
test('Maternity and framed templates retain shared inner photo and frame geometry',()=>{
 assert.equal(themes.filter(t=>t.category==='Maternity').length,2);assert.equal(themes.filter(t=>t.category==='Framed').length,2);
 for(const size of Object.keys(sizes))for(const style of ['heritage','mat']){const box={x:.08,y:.1,w:.4,h:.7},g=frameGeometry(box,size,style,'#a88');assert.ok(g.imageBox.x>box.x&&g.imageBox.y>box.y);assert.ok(g.imageBox.x+g.imageBox.w<box.x+box.w);assert.ok(g.imageBox.y+g.imageBox.h<box.y+box.h);assert.ok(g.layers.length>=2);}
 for(const t of themes){const pages=autoPages(['a','b','c','d'],2,'template',t.id);assert.equal(pages[0].title,'');assert.equal(pageAppearance({theme:t.id},pages[0]).art,t.id+'-v2.jpg');if(t.frame)assert.equal(pages[0].frame,t.frame);}
});
test('Every template has generated artwork and portrait covers preserve the complete photo',async()=>{
 const {coverScene}=await import('../client-public/album-model.js');
 for(const t of themes){assert.ok(fs.existsSync(new URL('../client-public/album-art/'+t.art,import.meta.url)),t.id+' artwork missing');const album={theme:t.id,coverStyle:t.cover,size:'landscape',subtitle:''},photo={width:600,height:900},scene=coverScene(album,photo);assert.equal(scene.fit,'contain');const pos=imageGeometry(photo,scene.photo,'landscape',scene.fit);assert.ok(pos.x>=scene.photo.x-1e-8&&pos.y>=scene.photo.y-1e-8);assert.ok(pos.x+pos.w<=scene.photo.x+scene.photo.w+1e-8);}
});


test('Gallery-order starting albums preserve sequence and respect studio limits',async()=>{
 const {galleryPages}=await import('../client-public/album-model.js');
 const ids=Array.from({length:450},(_,i)=>'gallery-'+i);
 for(const [minPages,maxPages,total] of [[1,24,40],[12,12,48],[1,24,450],[1,60,450],[10,24,4]]){
  const pages=galleryPages(ids.slice(0,total),{minPages,maxPages},'linen');
  assert.deepEqual(pages.flatMap(p=>p.photoIds),ids.slice(0,Math.min(total,400,maxPages*9)));
  assert.ok(pages.length<=maxPages);assert.ok(pages.length>=Math.min(minPages,total));
  assert.ok(pages.every(p=>p.photoIds.length>=1&&p.photoIds.length<=9));
 }
 assert.deepEqual(galleryPages([],{minPages:1,maxPages:24}),[]);
});
