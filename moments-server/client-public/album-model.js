export const themes = [
 {id:'botanical',name:'Botanical vows',paper:'#f7f3e9',ink:'#283e35',title:'Together, beautifully',subtitle:'The moments that made our day',art:'botanical.jpg'},
 {id:'midnight',name:'Midnight celebration',paper:'#111c35',ink:'#f6e9ca',title:'A night to remember',subtitle:'Good company. Unforgettable moments.',art:'midnight.jpg'},
 {id:'travel',name:'Gathered stories',paper:'#f6efe4',ink:'#473c32',title:'Somewhere worth remembering',subtitle:'Little adventures, lasting memories',art:'travel.jpg'},
 {id:'minimal',name:'Modern editorial',paper:'#faf9f6',ink:'#222d29',title:'Our favourite moments',subtitle:'A story told in photographs',art:null}
];
export const layouts = ['hero','pair','triptych','grid','mosaic'];
export const sizes = {landscape:[792,576],square:[720,720],portrait:[576,792]};
export function themeFor(id){return themes.find(t=>t.id===id)||themes[0];}
export function slots(layout,count,photos=[],size='landscape'){
 const [W,H]=sizes[size]||sizes.landscape, x=.055,y=.16,w=.89,h=.74,g=.015;
 if(!count)return [];
 if(count===1)return [{x,y,w,h}];
 if(layout==='mosaic'&&count>=3){
  const portrait=photos[0]?.height>photos[0]?.width, heroW=portrait?.36:.52;
  return [{x,y,w:w*heroW-g/2,h},...grid(count-1,x+w*heroW+g/2,y,w*(1-heroW)-g/2,h,W,H,g)];
 }
 if(layout==='hero'&&count>1){const hh=h*.61;return [{x,y,w,h:hh-g/2},...grid(count-1,x,y+hh+g/2,w,h-hh-g/2,W,H,g)];}
 return grid(count,x,y,w,h,W,H,g,layout==='pair'?2:layout==='triptych'?3:0);
}
function grid(n,x,y,w,h,W,H,g,forced=0){
 let cols=1,best=Infinity;
 for(let c=1;c<=Math.min(n,4);c++){const rows=Math.ceil(n/c),ratio=(w*W/c)/(h*H/rows);const score=Math.abs(Math.log(ratio/1.05))+(rows*c-n)*.16;if(score<best){best=score;cols=c;}}
 if(forced)cols=Math.min(n,forced);
 const rows=Math.ceil(n/cols),cw=(w-g*(cols-1))/cols,ch=(h-g*(rows-1))/rows;
 return Array.from({length:n},(_,i)=>{const row=Math.floor(i/cols),last=Math.min(cols,n-row*cols),offset=(cols-last)*(cw+g)/2;return{x:x+offset+(i%cols)*(cw+g),y:y+row*(ch+g),w:cw,h:ch};});
}
export function autoPages(ids,count=4,layout='mosaic'){
 const pages=[];for(let i=0;i<ids.length;i+=count)pages.push({id:crypto.randomUUID(),photoIds:ids.slice(i,i+count),layout,title:'',body:'',fit:'contain'});return pages;
}
