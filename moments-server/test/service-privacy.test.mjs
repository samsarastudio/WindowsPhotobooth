import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../shared-public/service-privacy.js',import.meta.url),'utf8');
test('Photo privacy is quiet; video choices appear only when relevant',()=>{
 const nodes=[],events={},store=new Map();let external=false;
 const button={addEventListener(type,fn){this[type]=fn;},focus(){}};
 const document={body:{append(n){nodes.push(n);}},querySelector(){return external?{}:null;},createElement(tag){return{tag,innerHTML:'',setAttribute(){},addEventListener(type,fn){this[type]=fn;},querySelector(s){return s.includes('data-choice')?(this.innerHTML.includes('Allow videos')?{}:null):button;},showModal(){this.open=true;},close(){this.open=false;}};}};
 const window={addEventListener(type,fn){events[type]=fn;},dispatchEvent(){}};
 vm.runInNewContext(source,{document,window,location:{pathname:'/g/test'},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},CustomEvent:class{},Date});
 assert.equal(nodes.some(n=>n.tag==='aside'),false);
 const panel=nodes.find(n=>n.tag==='dialog');button.click();assert.doesNotMatch(panel.innerHTML,/video/i);assert.match(panel.innerHTML,/remember your choices/);
 events['inmoment:privacy-open']();assert.match(panel.innerHTML,/Allow videos/);assert.equal(window.inmomentExternalMediaAllowed(),false);
 panel.click({target:{closest:()=>({dataset:{choice:'true'}})}});assert.equal(window.inmomentExternalMediaAllowed(),true);
 button.click();panel.click({target:{closest:()=>({dataset:{choice:'false'}})}});assert.equal(window.inmomentExternalMediaAllowed(),true,'Closing photo privacy preserves video preference');
 external=true;button.click();panel.click({target:{closest:()=>({dataset:{choice:'false'}})}});assert.equal(window.inmomentExternalMediaAllowed(),false);
});
