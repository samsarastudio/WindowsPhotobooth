import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createClientApp} from '../src/client/server.js';
import {storageUsage} from '../src/client/storage-usage.js';
test('Storage counts physical media, shared galleries, derivatives and recoverable trash; API is admin-only',async t=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'storage-test-'));
 const client=createClientApp({dataDir:data,adminPassword:'storage-test-pass',sessionSecret:'test-storage-secret-at-least-32-characters',baseUrl:'http://127.0.0.1',secureCookies:false});
 const server=client.app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));client.close();fs.rmSync(data,{recursive:true,force:true});});
 assert.equal((await fetch(base+'/api/admin/storage')).status,401);
 const login=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'storage-test-pass'})});const cookie=login.headers.get('set-cookie').split(';')[0];
 async function collection(title){return (await fetch(base+'/api/admin/collections',{method:'POST',headers:{cookie,'Content-Type':'application/json'},body:JSON.stringify({title})})).json();}
 const a=await collection('First gallery'),b=await collection('Copied gallery');
 const insert=client.db.prepare('INSERT INTO photos(id,collectionId,filename,storage,type,createdAt) VALUES(?,?,?,?,?,?)');
 insert.run('photo-a',a.id,'a.jpg','a.jpg','image',1);insert.run('photo-b',b.id,'a.jpg','a.jpg','image',1);insert.run('embed',a.id,'video','https://example.com/video','embed',1);
 for(const [folder,name,n] of [['originals','a.jpg',100],['originals','a.jpg.source',200],['previews','a.jpg',30],['previews','a.jpg.display-3840.jpg',40],['originals','trash.jpg',50],['originals','orphan.jpg',10]])fs.writeFileSync(path.join(data,folder,name),Buffer.alloc(n));
 client.db.prepare("INSERT INTO objects(id,kind,value) VALUES(?,?,?)").run('trash','photo-trash',JSON.stringify({photo:{collectionId:a.id,storage:'trash.jpg',type:'image'}}));
 const usage=await storageUsage(client.db,data);
 assert.equal(usage.totalBytes,430);assert.equal(usage.sharedBytes,370);assert.equal(usage.unassignedBytes,10);
 assert.equal(usage.galleries.find(g=>g.id===a.id).bytes,420);assert.equal(usage.galleries.find(g=>g.id===a.id).trashCount,1);assert.equal(usage.galleries.find(g=>g.id===b.id).bytes,370);
 const response=await fetch(base+'/api/admin/storage',{headers:{cookie}});assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.equal((await response.json()).totalBytes,430);
});
