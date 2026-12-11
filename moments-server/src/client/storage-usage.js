import fs from 'node:fs/promises';
import path from 'node:path';

// Count physical media once, even when copied collections share the same files.
export async function storageUsage(db,data){
 const galleries=db.prepare('SELECT id,title,deletedAt FROM collections').all().map(c=>({...c,bytes:0,photoCount:0,trashCount:0}));
 const byId=new Map(galleries.map(c=>[c.id,c])),owners=new Map();
 function add(p,trash=false){const c=byId.get(p?.collectionId);if(!c||p.type==='embed'||!p.storage)return;if(trash)c.trashCount++;else c.photoCount++;if(!owners.has(p.storage))owners.set(p.storage,new Set());owners.get(p.storage).add(c.id);}
 db.prepare('SELECT collectionId,storage,type FROM photos').all().forEach(p=>add(p));
 for(const row of db.prepare("SELECT value FROM objects WHERE kind='photo-trash'").all()){try{add(JSON.parse(row.value).photo,true);}catch{}}
 let totalBytes=0,unassignedBytes=0,sharedBytes=0;
 for(const folder of ['originals','previews']){
  const entries=await fs.readdir(path.join(data,folder),{withFileTypes:true});
  // Bounded concurrency keeps large galleries from exhausting file handles.
  for(let i=0;i<entries.length;i+=32)await Promise.all(entries.slice(i,i+32).map(async entry=>{
   if(!entry.isFile())return;
   let stat;try{stat=await fs.stat(path.join(data,folder,entry.name));}catch(e){if(e.code==='ENOENT')return;throw e;}
   totalBytes+=stat.size;
   let key=entry.name;while(!owners.has(key)&&key.includes('.'))key=key.slice(0,key.lastIndexOf('.'));
   const matches=owners.get(key);
   if(!matches){unassignedBytes+=stat.size;return;}
   if(matches.size>1)sharedBytes+=stat.size;
   for(const id of matches)byId.get(id).bytes+=stat.size;
  }));
 }
 return{totalBytes,unassignedBytes,sharedBytes,checkedAt:Date.now(),galleries:galleries.sort((a,b)=>b.bytes-a.bytes||a.title.localeCompare(b.title))};
}
export function registerStorageUsage(app,{db,data}){
 let cached=null,pending=null;
 app.get('/api/admin/storage',async(req,res,next)=>{
  try{
   if(!cached||Date.now()-cached.checkedAt>30000){
    pending||=storageUsage(db,data).then(value=>(cached=value)).finally(()=>pending=null);
    await pending;
   }
   res.set('Cache-Control','no-store').json(cached);
  }catch(e){next(e);}
 });
}
