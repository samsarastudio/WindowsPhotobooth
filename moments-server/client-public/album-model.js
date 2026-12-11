// Shared composition model: browser thumbnails, editor and PDF use the same geometry.
export const themes = [
 {id:'minimal',name:'Modern editorial',category:'Simple',paper:'#faf9f6',ink:'#252924',accent:'#a89c86',title:'Our favourite moments',subtitle:'A story told in photographs',art:null,cover:'editorial',sequence:['editorial','mosaic','hero','pair'],font:'serif'},
 {id:'linen',name:'Linen journal',category:'Family',paper:'#f3eee4',ink:'#453c32',accent:'#b59779',title:'The days we keep',subtitle:'Our family, our story',art:'linen.jpg',cover:'split',sequence:['pair','story','mosaic','editorial'],font:'serif'},
 {id:'botanical',name:'Botanical vows',category:'Wedding',paper:'#f7f3e9',ink:'#283e35',accent:'#92a18b',title:'Together, beautifully',subtitle:'The beginning of our forever',art:'botanical.jpg',cover:'split',sequence:['editorial','pair','story','mosaic'],font:'serif'},
 {id:'midnight',name:'After the lights',category:'Celebrations',paper:'#111c35',ink:'#f6e9ca',accent:'#b99a61',title:'A night to remember',subtitle:'Good company. Unforgettable moments.',art:'midnight.jpg',cover:'editorial',sequence:['hero','pair','mosaic','story'],font:'serif'},
 {id:'travel',name:'Wander journal',category:'Travel',paper:'#f6efe4',ink:'#473c32',accent:'#ad6d4f',title:'Somewhere worth remembering',subtitle:'Little adventures, lasting memories',art:'travel.jpg',cover:'split',sequence:['editorial','mosaic','polaroid','story'],font:'serif'},
 {id:'coastal',name:'Salt & sunlight',category:'Travel',paper:'#edf2f0',ink:'#244955',accent:'#7aa4a5',title:'Days by the sea',subtitle:'Slow mornings. Long horizons.',art:'coastal.jpg',cover:'band',sequence:['hero','pair','editorial','mosaic'],font:'sans'},
 {id:'baby',name:'Little beginnings',category:'Baby',paper:'#fbf7ee',ink:'#685847',accent:'#b99c70',title:'Hello, little one',subtitle:'Every first, forever treasured',art:'baby.jpg',cover:'split',sequence:['pair','story','polaroid','mosaic'],font:'serif'},
 {id:'celebration',name:'Good company',category:'Celebrations',paper:'#fffaf2',ink:'#463b40',accent:'#cf876c',title:'Here’s to us',subtitle:'The people who made it special',art:'celebration.jpg',cover:'band',sequence:['mosaic','hero','polaroid','pair'],font:'sans'},
 {id:'sports',name:'Beyond the scoreboard',category:'Sports',paper:'#102d3b',ink:'#f7f0dc',accent:'#d59d3e',title:'Our season',subtitle:'One team. Every moment.',art:null,cover:'band',sequence:['hero','mosaic','contact','story'],font:'sans'},
 {id:'yearbook',name:'Twelve chapters',category:'Year in review',paper:'#f6f1e9',ink:'#3e4b3f',accent:'#ba7658',title:'A year of us',subtitle:'The ordinary days that meant everything',art:'linen.jpg',cover:'editorial',sequence:['contact','pair','mosaic','story'],font:'sans'},
 {id:'romance',name:'Always, together',category:'Love',paper:'#f8eeee',ink:'#683e47',accent:'#bc8290',title:'Our kind of love',subtitle:'A thousand little reasons',art:null,cover:'split',sequence:['pair','editorial','polaroid','story'],font:'serif'},
 {id:'school',name:'The next chapter',category:'Graduation',paper:'#f8f7f1',ink:'#24374a',accent:'#bfa366',title:'The best is ahead',subtitle:'A chapter completed. A world ahead.',art:null,cover:'band',sequence:['hero','contact','mosaic','story'],font:'sans'},
 {id:'pets',name:'Small paws, big love',category:'Pets',paper:'#f5eee3',ink:'#4a4539',accent:'#a7a57b',title:'Life with you',subtitle:'Our favourite little companion',art:'linen.jpg',cover:'editorial',sequence:['polaroid','pair','mosaic','story'],font:'serif'},
 {id:'winter',name:'Home for the holidays',category:'Seasonal',paper:'#f4f1e8',ink:'#2f4a3b',accent:'#a45f4e',title:'The warmth of home',subtitle:'Gathered together, year after year',art:'linen.jpg',cover:'split',sequence:['pair','mosaic','polaroid','story'],font:'serif'}
];
themes.push(
 {id:'maternity-bloom',name:'Waiting in bloom',category:'Maternity',paper:'#faf1e9',ink:'#664a48',accent:'#b78f79',title:'Before we meet',subtitle:'',art:'maternity-bloom-v2.jpg',cover:'band',sequence:['immersive','pair','hero','mosaic'],font:'serif'},
 {id:'maternity-moon',name:'Under the same moon',category:'Maternity',paper:'#f4f3e9',ink:'#344b43',accent:'#a89972',title:'Already so loved',subtitle:'',art:'maternity-moon-v2.jpg',cover:'fullbleed',sequence:['hero','immersive','pair','mosaic'],font:'serif'},
 {id:'heritage-frame',name:'Gilded heirloom',category:'Framed',paper:'#f5eedf',ink:'#4a3e30',accent:'#aa844d',title:'Treasured together',subtitle:'',art:'heritage-frame-v2.jpg',cover:'band',sequence:['pair','hero','mosaic','triptych'],font:'serif',frame:'heritage'},
 {id:'gallery-mat',name:'The portrait gallery',category:'Framed',paper:'#f0efeb',ink:'#303d38',accent:'#4b514d',title:'People we love',subtitle:'',art:'gallery-mat-v2.jpg',cover:'band',sequence:['hero','pair','triptych','mosaic'],font:'sans',frame:'mat'}
);
for(const t of themes){t.art=t.id+'-v2.jpg';t.subtitle='';if(!t.frame){t.cover=t.id==='midnight'?'fullbleed':'band';t.sequence=t.sequence.map(x=>x==='story'?'immersive':x);}}
export const layouts=['editorial','mosaic','hero','pair','triptych','grid','contact','story','polaroid','fullbleed','immersive'];
export const sizes={mini:[288,216],landscape:[792,576],square:[720,720],portrait:[576,792]};
export const covers=['editorial','split','band','fullbleed'];
export const themeFor=id=>themes.find(t=>t.id===id)||themes[0];
export const ratio=p=>Math.max(.3,Math.min(3,(+p?.width||4)/(+p?.height||3)));
// Enumerate balanced slicing trees. Every leaf retains the photo's aspect ratio.
function packing(ratios,target){
 const memo=new Map();
 function trees(a,b){const key=a+':'+b;if(memo.has(key))return memo.get(key);if(b-a===1)return[{r:ratios[a],i:a}];let candidates=[];
  for(let k=a+1;k<b;k++)for(const l of trees(a,k))for(const r of trees(k,b))for(const vertical of [false,true])candidates.push({r:vertical?1/(1/l.r+1/r.r):l.r+r.r,l,rn:r,vertical});
  // Retain a spectrum, not only a single local optimum.
  candidates.sort((a,b)=>Math.abs(Math.log(a.r/target))-Math.abs(Math.log(b.r/target)));
  const chosen=[],bins=new Set();for(const c of candidates){const bin=Math.round(Math.log(c.r)*16);if(!bins.has(bin)){bins.add(bin);chosen.push(c);}if(chosen.length===18)break;}memo.set(key,chosen);return chosen;
 }
 let best,bestScore=Infinity;
 for(const tree of trees(0,ratios.length)){const boxes=[];place(tree,0,0,tree.r,1,boxes);const areas=boxes.map(b=>b.w*b.h);const score=Math.abs(Math.log(tree.r/target))+.06*Math.log(Math.max(...areas)/Math.min(...areas));if(score<bestScore){bestScore=score;best=tree;}}
 return best;
}
function place(t,x,y,w,h,out){if(t.i!==undefined){out[t.i]={x,y,w,h};return;}if(t.vertical){const q=t.rn.r/(t.l.r+t.rn.r);place(t.l,x,y,w,h*q,out);place(t.rn,x,y+h*q,w,h*(1-q),out);}else{const q=t.l.r/(t.l.r+t.rn.r);place(t.l,x,y,w*q,h,out);place(t.rn,x+w*q,y,w*(1-q),h,out);}}
export function slots(layout,count,photos=[],size='landscape'){
 if(!count)return[];const[W,H]=sizes[size]||sizes.landscape;
 const margin=layout==='fullbleed'?0:layout==='immersive'?.025:layout==='contact'?.035:.045;
 let area={x:margin,y:layout==='fullbleed'?0:layout==='immersive'?.035:.075,w:1-2*margin,h:layout==='fullbleed'?1:layout==='immersive'?.93:.87};
 if(layout==='story')area={x:.37,y:.08,w:.58,h:.84};
 const target=area.w*W/(area.h*H),rs=Array.from({length:count},(_,i)=>ratio(photos[i]));
 if(count===1){if(layout==='fullbleed'||layout==='immersive')return[area];const r=rs[0],w=Math.min(area.w,area.h*H*r/W),h=w*W/r/H;return[{x:area.x+(area.w-w)/2,y:area.y+(area.h-h)/2,w,h}];}
 if(layout==='grid'||layout==='contact'){
  let cols=Math.min(count,Math.max(1,Math.round(Math.sqrt(count*target/(rs.reduce((a,b)=>a+b,0)/count)))));const rows=Math.ceil(count/cols),gap=.012;
  return rs.map((r,i)=>({x:area.x+(i%cols)*(area.w/cols)+gap/2,y:area.y+Math.floor(i/cols)*(area.h/rows)+gap/2,w:area.w/cols-gap,h:area.h/rows-gap}));
 }
 const tree=packing(rs,target),raw=[];const fill=layout==='fullbleed'||layout==='immersive',rw=fill?area.w:Math.min(area.w,area.h*H*tree.r/W),rh=fill?area.h:rw*W/tree.r/H;place(tree,area.x+(area.w-rw)/2,area.y+(area.h-rh)/2,rw,rh,raw);
 const gap=layout==='fullbleed'?0:layout==='polaroid'?.023:.008;
 return raw.map(b=>({...b,x:b.x+gap/2,y:b.y+gap*W/H/2,w:Math.max(.005,b.w-gap),h:Math.max(.005,b.h-gap*W/H)}));
}
export function coverScene(album,photo){
 const t=themeFor(album.theme),style=album.coverStyle||t.cover;const[W,H]=sizes[album.size];
 if(style==='split'){const portrait=ratio(photo)<1;return{photo:{x:portrait?.45:.37,y:0,w:portrait?.55:.63,h:1},title:{x:.055,y:.30,w:portrait?.34:.27,h:.30},subtitle:{x:.055,y:.65,w:portrait?.32:.26,h:.18},fit:'cover',align:'left',overlay:false};}
 if((style==='band'||style==='fullbleed')&&ratio(photo)<.9&&W>H){const h=album.subtitle?.trim()?.84:.89,w=h*H*ratio(photo)/W;return{photo:{x:(1-w)/2,y:0,w,h},title:{x:.05,y:album.subtitle?.trim()?.86:.915,w:.9,h:.065},subtitle:{x:.05,y:.94,w:.9,h:.04},fit:'contain',align:'center',overlay:false};}
 if(style==='band')return{photo:{x:0,y:0,w:1,h:album.subtitle?.trim()?.84:.89},title:{x:.05,y:album.subtitle?.trim()?.86:.915,w:.90,h:.065},subtitle:{x:.05,y:.94,w:.90,h:.04},fit:ratio(photo)<.9&&W>H?'contain':'cover',align:'left',overlay:false};
 if(style==='fullbleed')return{photo:{x:0,y:0,w:1,h:1},title:{x:.08,y:.69,w:.84,h:.14},subtitle:{x:.08,y:.85,w:.84,h:.08},fit:'cover',align:'left',overlay:true};
 // Editorial cover lets a portrait dominate its own half of the page.
 if(ratio(photo)<.9&&W>H)return{photo:{x:.45,y:.055,w:.50,h:.89},title:{x:.06,y:.28,w:.33,h:.28},subtitle:{x:.06,y:.62,w:.32,h:.20},fit:'contain',align:'left',overlay:false};
 return{photo:{x:.045,y:.24,w:.91,h:.71},title:{x:.055,y:.06,w:.89,h:.11},subtitle:{x:.055,y:.175,w:.89,h:.05},fit:'contain',align:'center',overlay:false};
}
export function hasPageCopy(page){return !!(page.title?.trim()||page.body?.trim());}
export function typography(album,page,cover=false){const scale=Math.min(1,(sizes[album.size]?.[0]||792)/792);return{title:(cover?30:page?.layout==='story'?24:20)*scale,caption:10*scale,titleFont:album.font==='sans'?'AlbumSans':'AlbumDisplay',captionFont:'AlbumSans'};}
export function pageText(page){return page.layout==='story'?{title:{x:.055,y:.27,w:.26,h:.25},body:{x:.055,y:.55,w:.26,h:.27},align:'left'}:{title:{x:.055,y:.02,w:.89,h:.045},body:{x:.055,y:.95,w:.89,h:.03},align:'center'};}
export function autoPages(ids,count=4,layout='mosaic',theme='minimal'){
 const pages=[],t=themeFor(theme);for(let i=0;i<ids.length;i+=count){const n=pages.length;pages.push({id:crypto.randomUUID(),photoIds:ids.slice(i,i+count),layout:layout==='template'?t.sequence[n%t.sequence.length]:layout,title:'',body:'',fit:(layout==='template'?t.sequence[n%t.sequence.length]:layout)==='fullbleed'||(layout==='template'?t.sequence[n%t.sequence.length]:layout)==='immersive'?'cover':'contain',background:'art',frame:t.frame||'none',decoration:'none',adjustments:[]});}return pages;
}
export function suggestedText(theme,index){const t=themeFor(theme);const chapters={Wedding:['The beginning','Our people','A day to remember','Always, together'],Travel:['The journey begins','Out exploring','The little discoveries','Until next time'],Baby:['Hello, little one','The first days','Growing together','So very loved'],Sports:['The team','The moments that mattered','Together we rise','Our season in pictures'],'Year in review':['A fresh beginning','Days in the sun','The changing seasons','A year to remember']};return(chapters[t.category]||['The people we love','Little moments','The best of days','More to come'])[index%4];}

// Start from the gallery sequence without changing it or duplicating photographs.
export function galleryPages(ids,policy,theme='minimal'){
 const chosen=ids.slice(0,Math.min(400,policy.maxPages*9));
 if(!chosen.length)return [];
 const pageCount=Math.min(chosen.length,policy.maxPages,Math.max(policy.minPages,Math.ceil(chosen.length/3)));
 const pages=[];let offset=0;
 for(let i=0;i<pageCount;i++){
  const count=Math.ceil((chosen.length-offset)/(pageCount-i));
  const p=autoPages(chosen.slice(offset,offset+count),count,'template',theme)[0];
  p.layout=themeFor(theme).sequence[i%themeFor(theme).sequence.length];
  p.fit=['fullbleed','immersive'].includes(p.layout)?'cover':'contain';
  pages.push(p);offset+=count;
 }
 return pages;
}
