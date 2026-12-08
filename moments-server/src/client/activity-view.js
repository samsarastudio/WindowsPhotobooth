export function activityView(db,row){
 let meta={};try{meta=JSON.parse(row.metadata||'{}');}catch{}
 const collectionTitle=db.prepare('SELECT title FROM collections WHERE id=?').get(row.collectionId)?.title||'Removed collection';
 const labels={'album.more-requested':'More album downloads requested','album.more-grant':'Three extra album downloads granted','album.more-decline':'Extra album downloads declined','album.email':'Album email provided','collection.updated':'Collection settings updated','photo.moved-first':'Photo moved to first position','photo.trashed':'Photo moved to trash','album.created':'Album created','album.saved':'Album updated','album.submitted':'Album submitted for approval','album.approve':'Album approved','album.submit':'Album submitted for approval','album.download':'Album PDF downloaded'};
 let label=labels[row.type]||row.type.replaceAll('.',' ').replaceAll('-',' '),summary='',photos=[];
 if(row.type==='download.created'){
  const kind=meta.kind,requested=meta.status!=='served';
  label=kind==='gallery'?'Entire gallery':kind==='photo'?'Individual photo':kind==='selection'?'Selected photos':'Photo download';
  label+=kind?(requested?' download requested':' downloaded'):'';
  summary=`${Number(row.detail)||0} photo${Number(row.detail)===1?'':'s'}${meta.size?' · '+(meta.size==='original'?'Original resolution':meta.size+' px'):''}${!kind?' · Older record; selection details unavailable':''}`;
  if(kind==='photo'||kind==='selection')photos=(meta.photos||[]).slice(0,8).map(p=>{const current=db.prepare('SELECT id,filename FROM photos WHERE id=? AND collectionId=?').get(p.id,row.collectionId);return{filename:current?.filename||p.filename||'Removed photo',thumbnailUrl:current?'/media/'+encodeURIComponent(current.id)+'?preview=1':null};});
 }
 if(row.type==='album.download')summary=meta.title?`${meta.title} · PDF · Revision ${meta.revision}`:'Album PDF · Older record';
 return{...row,detail:undefined,metadata:undefined,collectionTitle,label,summary,photos};
}
