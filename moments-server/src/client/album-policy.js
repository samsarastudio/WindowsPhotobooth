import {themes,sizes} from '../../client-public/album-model.js';
export function albumPolicy(settings={}){
 const p=settings.albumPolicy||{};
 return {enabled:!!settings.albumsEnabled,uploadsEnabled:!!p.uploadsEnabled,downloadsEnabled:p.downloadsEnabled!==false,automaticDownloads:p.automaticDownloads===true,minPages:p.minPages||1,maxPages:p.maxPages||24,templates:p.templates||themes.map(t=>t.id),sizes:settings.albumProduct==='mini'?['mini']:p.sizes||Object.keys(sizes)};
}
export function validatePolicy(input={}){
 const fail=message=>{throw Object.assign(new Error(message),{status:400});};
 const minPages=Number(input.minPages),maxPages=Number(input.maxPages);
 if(!Number.isInteger(minPages)||!Number.isInteger(maxPages)||minPages<1||maxPages<minPages||maxPages>60)fail('Choose a page range between 1 and 60. The cover is additional.');
 if(!Array.isArray(input.templates)||!input.templates.length||input.templates.some(id=>!themes.some(t=>t.id===id)))fail('Choose at least one valid template.');
 if(!Array.isArray(input.sizes)||!input.sizes.length||input.sizes.some(id=>!Object.hasOwn(sizes,id)))fail('Choose at least one valid album size.');
 return {uploadsEnabled:input.uploadsEnabled===true,downloadsEnabled:input.downloadsEnabled!==false,automaticDownloads:input.automaticDownloads===true,minPages,maxPages,templates:[...new Set(input.templates)],sizes:[...new Set(input.sizes)]};
}
export function enforceAlbumPolicy(doc,settings,final=false){
 const p=albumPolicy(settings),fail=message=>{throw Object.assign(new Error(message),{status:400});};
 if(doc.pages.length>p.maxPages||(final&&doc.pages.length<p.minPages))fail(`This album requires ${p.minPages}–${p.maxPages} photo pages, plus its cover.`);
 if(!p.sizes.includes(doc.size))fail('This album size is not enabled by the studio.');
 if(!p.templates.includes(doc.theme)||doc.pages.some(page=>page.theme&&!p.templates.includes(page.theme)))fail('This template is not enabled by the studio.');
 return doc;
}
