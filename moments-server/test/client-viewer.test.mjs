import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../client-public/gallery.js',import.meta.url),'utf8');
const paint=source.slice(source.indexOf('  async function paintViewer()'),source.indexOf('  function moveViewer'));
function fixture(){
 const nodes=new Map(); const images=[]; const timers=[];
 const context=vm.createContext({
  visiblePhotos:[{id:'a',url:'a-large',thumbnailUrl:'a-small'},{id:'b',url:'b-large',thumbnailUrl:'b-small'}],
  viewerIndex:0,viewerRequest:0,viewerPhotoId:null,viewer:{open:true},collection:{brand:{}},slideTimer:null,
  settings:()=>({favoritesEnabled:false,slideshow:false}),canDownloadPhoto:()=>false,
  photoUrl:p=>p.url,thumbUrl:p=>p.thumbnailUrl,resetViewerGestures:()=>{},
  window:{inmomentExternalMediaAllowed:()=>false},embedUrl:url=>url,esc:value=>value,
  Image:class {constructor(){images.push(this);}},
  setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout:()=>{},
  document:{getElementById:id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){},removeAttribute(){},replaceChildren(image){this.firstChild=image;}});return nodes.get(id);}}
 });
 vm.runInContext(paint,context);
 return {context,nodes,images,timers,paint:()=>vm.runInContext('paintViewer()',context)};
}
test('Swiping immediately changes the displayed preview even when full image never loads',async()=>{
 const f=fixture(); await f.paint(); f.context.viewerIndex=1; await f.paint();
 assert.equal(f.nodes.get('viewer-counter').textContent,'2 / 2');
 assert.equal(f.nodes.get('viewer-media').firstChild.src,'b-small');
 f.timers.at(-1)();
 assert.equal(f.nodes.get('viewer-media').firstChild.src,'b-small');
});
test('Out-of-order full image responses cannot restore a previous photo',async()=>{
 const f=fixture(); await f.paint(); const old=f.images[1];
 f.context.viewerIndex=1; await f.paint(); const latest=f.images[3];
 old.onload(); assert.equal(f.nodes.get('viewer-media').firstChild.src,'b-small');
 latest.onload(); assert.equal(f.nodes.get('viewer-media').firstChild.src,'b-large');
});
test('Failed full image retains selected preview and closed viewers reject late loads',async()=>{
 const f=fixture(); await f.paint(); f.images[1].onerror();
 assert.equal(f.nodes.get('viewer-media').firstChild.src,'a-small');
 f.context.viewerIndex=1; await f.paint(); f.context.viewer.open=false; f.images[3].onload();
 assert.equal(f.nodes.get('viewer-media').firstChild.src,'b-small');
});

test('Phone viewer reuses 1600px previews in portrait and landscape, desktop keeps high density', () => {
 const start=source.indexOf('  const photoUrl =');
 const end=source.indexOf('  const thumbUrl =',start);
 const choose=(width,height,coarse,p={url:'large',thumbnailUrl:'preview'})=>{
  const context=vm.createContext({innerWidth:width,innerHeight:height,matchMedia:()=>({matches:coarse}),safeUrl:v=>v,p});
  return vm.runInContext(source.slice(start,end)+'\nphotoUrl(p)',context);
 };
 assert.equal(choose(390,844,true),'preview');
 assert.equal(choose(844,390,true),'preview');
 assert.equal(choose(1440,900,false),'large');
 assert.equal(choose(390,844,true,{type:'video',url:'video',thumbnailUrl:'poster'}),'video');
 assert.equal(choose(390,844,true,{url:'fallback'}),'fallback');
});

test('Mobile viewer keeps one image node with no redundant replacement',async()=>{
 const f=fixture(); f.context.photoUrl=p=>p.thumbnailUrl;
 await f.paint();
 assert.equal(f.images.length,1);
 assert.equal(f.nodes.get('viewer-media').firstChild,f.images[0]);
 await f.paint();
 assert.equal(f.images.length,1);
});

test('External video iframe is blocked before consent and removed after revocation', async () => {
 const f=fixture(); f.context.visiblePhotos=[{id:'video',type:'embed',url:'https://www.youtube-nocookie.com/embed/example'}];
 await f.paint();
 assert.ok(!f.nodes.get('viewer-media').innerHTML.includes('<iframe'));
 f.context.window.inmomentExternalMediaAllowed=()=>true;
 f.context.viewerPhotoId=null; await f.paint();
 assert.ok(f.nodes.get('viewer-media').innerHTML.includes('<iframe'));
 f.context.window.inmomentExternalMediaAllowed=()=>false;
 f.context.viewerPhotoId=null; await f.paint();
 assert.ok(!f.nodes.get('viewer-media').innerHTML.includes('<iframe'));
});
