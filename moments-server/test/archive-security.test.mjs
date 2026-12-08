import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {ZipArchive} from 'archiver';
test('Patched ZIP dependencies stream files and apply glob include/ignore patterns',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zip-security-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));fs.mkdirSync(path.join(dir,'nested'));fs.writeFileSync(path.join(dir,'photo.jpg'),'photo');fs.writeFileSync(path.join(dir,'nested','other.jpg'),'other');fs.writeFileSync(path.join(dir,'private.jpg'),'private');fs.writeFileSync(path.join(dir,'note.txt'),'note');
 const zip=new ZipArchive({zlib:{level:1}}),chunks=[];const done=new Promise((resolve,reject)=>{zip.on('data',b=>chunks.push(b));zip.on('end',resolve);zip.on('error',reject);});zip.glob('**/*.jpg',{cwd:dir,ignore:['private.jpg']});zip.append('manifest',{name:'manifest.txt'});await zip.finalize();await done;const buffer=Buffer.concat(chunks),names=[];
 for(let i=0;i<buffer.length-46;i++){if(buffer.readUInt32LE(i)!==0x02014b50)continue;const len=buffer.readUInt16LE(i+28);names.push(buffer.subarray(i+46,i+46+len).toString());i+=45+len;}
 assert.deepEqual(names.sort(),['manifest.txt','nested/other.jpg','photo.jpg']);
});
