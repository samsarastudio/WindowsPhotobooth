import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import {createClientApp} from '../src/client/server.js';

test('Automatic PDF limits follow normalized email, require admin grants and preserve manual approval',async t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'album-auto-'));
 const client=createClientApp({dataDir:data,adminPassword:'album-test-password',sessionSecret:'album-test-secret-at-least-32-characters',baseUrl:'http://127.0.0.1',secureCookies:false});
 const server=client.app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));client.close();fs.rmSync(data,{recursive:true,force:true});});
 async function call(url,method='GET',body,cookie=''){const r=await fetch(base+url,{method,headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return{status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],body:r.headers.get('content-type')?.includes('json')?await r.json():Buffer.from(await r.arrayBuffer())};}
 const admin=(await call('/api/admin/login','POST',{password:'album-test-password'})).cookie;
 const c=(await call('/api/admin/collections','POST',{title:'Automatic QA'},admin)).body;
 await call('/api/admin/collections/'+c.id,'PATCH',{status:'published'},admin);
 const endpoint='/api/albums/'+c.slug,policyUrl='/api/admin/album-settings/'+c.slug;
 const policy={enabled:true,automaticDownloads:true,downloadsEnabled:true,minPages:1,maxPages:3,templates:['linen'],sizes:['mini']};
 assert.equal((await call(policyUrl,'PUT',policy,admin)).body.automaticDownloads,true);
 const form=new FormData();form.append('files',new Blob([await sharp({create:{width:200,height:300,channels:3,background:'#ab6647'}}).jpeg().toBuffer()],{type:'image/jpeg'}),'image.jpg');
 await fetch(base+'/api/admin/collections/'+c.id+'/photos',{method:'POST',headers:{cookie:admin},body:form});
 const list=await call(endpoint),owner=list.cookie,id=list.body.photos[0].id;
 await call(endpoint+'/contact','POST',{email:' Person@Example.com '},owner);
 const doc={title:'Our memories',size:'mini',theme:'linen',coverId:id,pages:[{id:'p1',layout:'hero',photoIds:[id]}]};
 // Use a supported layout, independent of template defaults.
 doc.pages[0].layout='pair';
 const a=await call(endpoint,'POST',{document:doc},owner);assert.equal(a.status,201,JSON.stringify(a.body));const pdfUrl=endpoint+'/'+a.body.id+'/pdf';
 assert.equal((await call(endpoint+'/download-allowance/request','POST',{},owner)).status,400);
 await call('/api/admin/photos/'+id,'PATCH',{private:true},admin);
 assert.equal((await call(pdfUrl,'POST',{email:'different@example.com'},owner)).status,400);
 assert.equal((await call(endpoint,'GET',null,owner)).body.allowance.used,0);
 await call('/api/admin/photos/'+id,'PATCH',{private:false},admin);
 for(let i=0;i<3;i++){const r=await call(pdfUrl,'POST',{email:'different@example.com'},owner);assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.subarray(0,5).toString(),'%PDF-');}
 assert.equal((await call(pdfUrl,'POST',{email:'bypass@example.com'},owner)).status,403);
 const other=(await call(endpoint)).cookie;await call(endpoint+'/contact','POST',{email:'PERSON@example.com'},other);
 assert.equal((await call(endpoint,'GET',null,other)).body.allowance.remaining,0);
 assert.equal((await call(pdfUrl,'POST',{},other)).status,404);
 assert.equal((await call(endpoint+'/download-allowance/request','POST',{},owner)).body.request,'pending');
 assert.equal((await call(endpoint+'/download-allowance/request','POST',{},owner)).status,200);
 const requests=(await call(endpoint,'GET',null,admin)).body.requests;assert.equal(requests.length,1);assert.equal(requests[0].email,'person@example.com');
 const review=endpoint+'/download-allowance/review',body={email:'person@example.com',action:'grant'};
 assert.equal((await call(review,'POST',body,owner)).status,403);
 assert.equal((await call(review,'POST',body,admin)).status,200);
 assert.equal((await call(review,'POST',body,admin)).status,409);
 assert.equal((await call(endpoint,'GET',null,other)).body.allowance.remaining,3);
 assert.equal((await call(pdfUrl,'POST',{},owner)).status,200);
 await call(policyUrl,'PUT',{...policy,downloadsEnabled:false},admin);
 assert.equal((await call(pdfUrl,'POST',{},owner)).status,403);
 await call(policyUrl,'PUT',{...policy,automaticDownloads:false},admin);
 assert.equal((await call(pdfUrl,'POST',{email:'person@example.com'},owner)).status,403);
 await call(policyUrl,'PUT',policy,admin);
 assert.equal((await call(endpoint,'GET',null,owner)).body.allowance.remaining,2,'Policy toggles must not reset quota');
 // Decline is idempotently guarded too.
 client.db.prepare("UPDATE client_album_allowances SET used=6,request='pending' WHERE collectionId=?").run(c.id);
 assert.equal((await call(review,'POST',{...body,action:'decline'},admin)).status,200);
 assert.equal((await call(endpoint,'GET',null,owner)).body.allowance.request,'declined');
 assert.equal((await call(endpoint,'GET',null,owner)).body.allowance.remaining,0);
});
