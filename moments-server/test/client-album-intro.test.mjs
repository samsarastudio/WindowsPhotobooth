import test from 'node:test';import assert from 'node:assert/strict';
import {albumIntroEligible,scheduleAlbumIntro} from '../client-public/album-intro.js';
test('Album introduction respects feature access and avoids preview/direct-photo links',()=>{
 const c={settings:{albumsEnabled:true}};assert.equal(albumIntroEligible(c,false),true);assert.equal(albumIntroEligible(c,true),false);assert.equal(albumIntroEligible({...c,preview:true},false),false);assert.equal(albumIntroEligible(c,false,'?photo=123'),false);assert.equal(albumIntroEligible({settings:{}},false),false);assert.equal(albumIntroEligible(null,false),false);
});
test('Album introduction remembers dismissal and does not interrupt an existing dialog',()=>{
 const original={location:globalThis.location,document:globalThis.document,localStorage:globalThis.localStorage,setTimeout:globalThis.setTimeout};let callback;let created=0;
 globalThis.location={search:''};globalThis.localStorage={getItem:()=>null};globalThis.setTimeout=fn=>{callback=fn;return 1;};globalThis.document={hidden:false,querySelector:()=>({open:true}),createElement:()=>{created++;}};
 try{scheduleAlbumIntro({id:'busy',slug:'busy',settings:{albumsEnabled:true}},false);callback();assert.equal(created,0);callback=null;globalThis.localStorage.getItem=()=> 'dismissed';scheduleAlbumIntro({id:'seen',slug:'seen',settings:{albumsEnabled:true}},false);assert.equal(callback,null);globalThis.localStorage.getItem=()=>null;globalThis.document.hidden=true;globalThis.document.querySelector=()=>null;scheduleAlbumIntro({id:'hidden',slug:'hidden',settings:{albumsEnabled:true}},false);callback();assert.equal(created,0);}finally{Object.assign(globalThis,original);}
});
