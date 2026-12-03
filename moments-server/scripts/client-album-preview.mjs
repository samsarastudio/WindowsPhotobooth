// Local-only validation server. Not imported by production.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';import sharp from 'sharp';
import {createClientApp} from '../src/client/server.js';import {renderAlbum} from '../src/client/albums.js';import {autoPages,themes,suggestedText} from '../client-public/album-model.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),data=fs.mkdtempSync(path.join(os.tmpdir(),'album-preview-')),out=path.resolve(root,'../deliverables/client-album-studio');fs.mkdirSync(out,{recursive:true});
const client=createClientApp({dataDir:data,adminPassword:'album-preview-password',sessionSecret:'local-album-preview-secret-32-characters',baseUrl:'http://127.0.0.1:3039',secureCookies:false});
const server=client.app.listen(3039,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const base='http://127.0.0.1:3039',login=await fetch(base+'/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'album-preview-password'})}),cookie=login.headers.get('set-cookie').split(';')[0];
const call=async(u,method='GET',body)=>{const r=await fetch(base+u,{method,headers:{cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const j=await r.json();if(!r.ok)throw Error(JSON.stringify(j));return j;};
const c=await call('/api/admin/collections','POST',{title:'A season together',slug:'album-preview'});
const source=process.argv[2],files=source?fs.readdirSync(source).filter(f=>/\.jpe?g$/i.test(f)).slice(0,12):[];
const form=new FormData();for(let i=0;i<12;i++){const buffer=files.length?await sharp(path.join(source,files[i%files.length])).resize({width:1400,height:1400,fit:'inside'}).jpeg().toBuffer():await sharp({create:{width:i%2?900:600,height:i%2?600:900,channels:3,background:['#718775','#ba8e74','#a9bfc0'][i%3]}}).jpeg().toBuffer();form.append('files',new Blob([buffer],{type:'image/jpeg'}),'photo-'+(i+1)+'.jpg');}
const u=await fetch(base+'/api/admin/collections/'+c.id+'/photos',{method:'POST',headers:{cookie},body:form});if(!u.ok)throw Error(await u.text());
await call('/api/admin/collections/'+c.id,'PATCH',{status:'published'});await call('/api/albums/album-preview/enable','POST',{enabled:true});
const photos=client.db.prepare('SELECT * FROM photos WHERE collectionId=? ORDER BY position').all(c.id),ids=photos.map(p=>p.id);
for(const theme of themes.map(t=>t.id)){const document={title:'A season together',subtitle:'Little moments, lasting memories',theme,size:'landscape',font:'serif',coverId:ids[0],pages:autoPages(ids,3,'template',theme)};document.pages.forEach((p,i)=>p.title=suggestedText(theme,i));document.pages[0].title='The days we will remember';document.pages[0].body='Together is our favourite place to be.';await call('/api/albums/album-preview','POST',{document});fs.writeFileSync(path.join(out,theme+'-sample.pdf'),await renderAlbum(document,photos,{root,data}));}
console.log('Preview: '+base+'/album-studio/album-preview');console.log('Admin: '+base+'/admin — password: album-preview-password');console.log('PDF samples: '+out);
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>{client.close();process.exit(0);}));
