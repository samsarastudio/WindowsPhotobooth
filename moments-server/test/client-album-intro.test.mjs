import test from 'node:test';import assert from 'node:assert/strict';
import {albumIntroEligible,scheduleAlbumIntro} from '../client-public/album-intro.js';
test('Album introduction respects feature access and avoids preview/direct-photo links',()=>{
 const c={settings:{albumsEnabled:true}};assert.equal(albumIntroEligible(c,false),true);assert.equal(albumIntroEligible(c,true),false);assert.equal(albumIntroEligible({...c,preview:true},false),false);assert.equal(albumIntroEligible(c,false,'?photo=123'),false);assert.equal(albumIntroEligible({settings:{}},false),false);assert.equal(albumIntroEligible(null,false),false);
});
test('Album introduction ignores old dismissal and does not interrupt an existing dialog',()=>{
 const original={location:globalThis.location,document:globalThis.document,localStorage:globalThis.localStorage,setTimeout:globalThis.setTimeout};let callback;let created=0;
 globalThis.location={search:''};globalThis.localStorage={getItem:()=>null};globalThis.setTimeout=fn=>{callback=fn;return 1;};globalThis.document={hidden:false,querySelector:()=>({open:true}),createElement:()=>{created++;}};
 try{scheduleAlbumIntro({id:'busy',slug:'busy',settings:{albumsEnabled:true}},false);callback();assert.equal(created,0);callback=null;globalThis.localStorage.getItem=()=> 'dismissed';scheduleAlbumIntro({id:'seen',slug:'seen',settings:{albumsEnabled:true}},false);assert.equal(typeof callback,'function');globalThis.localStorage.getItem=()=>null;globalThis.document.hidden=true;globalThis.document.querySelector=()=>null;scheduleAlbumIntro({id:'hidden',slug:'hidden',settings:{albumsEnabled:true}},false);callback();assert.equal(created,0);}finally{Object.assign(globalThis,original);}
});
test('Deferred popup resumes after another dialog closes and explicit preview ignores dismissal',()=>{
 const names=['location','document','localStorage','setTimeout'];const saved=Object.fromEntries(names.map(k=>[k,globalThis[k]]));let callback,busy=true,opened=0;const listeners={};const link={},buttons=[{},{}];
 const dialog={setAttribute(){},querySelector:()=>link,querySelectorAll:()=>buttons,addEventListener:(n,f)=>listeners[n]=f,showModal:()=>opened++};
 Object.assign(globalThis,{location:{search:'?album-intro=1'},localStorage:{getItem:()=> 'dismissed'},setTimeout:fn=>{callback=fn;return 1;},document:{hidden:false,querySelector:()=>busy?{}:null,createElement:()=>dialog,body:{append(){}},activeElement:null}});
 try{scheduleAlbumIntro({id:'retry',slug:'test',settings:{albumsEnabled:true},preview:true},false);assert.equal(typeof callback,'function');callback();assert.equal(opened,0);busy=false;callback();assert.equal(opened,1);assert.equal(link.href,'/album-studio/test');}finally{Object.assign(globalThis,saved);}
});
test('Normal gallery opens on each page load even with a previously saved dismissal',async()=>{
 const names=['location','document','localStorage','setTimeout'];const saved=Object.fromEntries(names.map(k=>[k,globalThis[k]]));let callback,opened=0;const listeners={};const link={},buttons=[{},{}];
 const dialog={setAttribute(){},querySelector:()=>link,querySelectorAll:()=>buttons,addEventListener:(n,f)=>listeners[n]=f,showModal:()=>opened++,remove(){},close(){listeners.close();}};
 Object.assign(globalThis,{location:{search:''},localStorage:{getItem:()=> 'dismissed',setItem:()=>assert.fail('Must not persist dismissal')},setTimeout:fn=>{callback=fn;return 1;},document:{hidden:false,querySelector:()=>null,createElement:()=>dialog,body:{append(){}},activeElement:null}});
 const collection={id:'normal-refresh',slug:'test',settings:{albumsEnabled:true}};
 try{for(let page=0;page<2;page++){const module=await import('../client-public/album-intro.js?refresh='+page);callback=null;module.scheduleAlbumIntro(collection,false);assert.equal(typeof callback,'function');callback();assert.equal(opened,page+1);buttons[0].onclick();callback=null;module.scheduleAlbumIntro(collection,false);assert.equal(callback,null,'Renders within one page must not repeat the popup');}}finally{Object.assign(globalThis,saved);}
});
