const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{spawn,spawnSync}=require('node:child_process');
const project=__dirname;
async function fixture(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'threestar-production-test-')),app=path.join(base,'app'),data=path.join(base,'state');fs.mkdirSync(app);fs.mkdirSync(path.join(app,'data'));fs.mkdirSync(path.join(app,'media'));fs.cpSync(path.join(project,'lib'),path.join(app,'lib'),{recursive:true});for(const file of ['server.cjs','manage.cjs','index.html','studio.html','login.html'])fs.copyFileSync(path.join(project,file),path.join(app,file));
 fs.writeFileSync(path.join(app,'data/library.json'),JSON.stringify([{id:'one',type:'image',src:'media/one.webp',thumb:'media/one.webp',name:'Portrait',width:100,height:150}]));fs.writeFileSync(path.join(app,'data/events.json'),'[]');fs.writeFileSync(path.join(app,'media/one.webp'),'test-image');
 const env={...process.env,DATA_DIR:data,NODE_ENV:'test',PUBLIC_ORIGIN:'http://127.0.0.1:3049',PORT:'3049',SMTP_HOST:'',MAIL_FROM:''};
 const setup=spawnSync(process.execPath,[path.join(app,'manage.cjs'),'admin','owner@example.com'],{env,input:'Test password long enough 12345',encoding:'utf8'});assert.equal(setup.status,0,setup.stderr);
 let child;
 async function start(){child=spawn(process.execPath,[path.join(app,'server.cjs')],{env,stdio:['ignore','pipe','pipe']});await new Promise((resolve,reject)=>{child.stdout.once('data',resolve);child.once('error',reject);child.once('exit',c=>reject(Error('Exited '+c)))});}
 async function stop(){if(!child||child.exitCode!==null)return;await new Promise(resolve=>{child.once('exit',resolve);child.kill()})}
 t.after(async()=>{await stop();fs.rmSync(base,{recursive:true,force:true})});await start();
 let cookie='',csrf='';
 async function call(route,payload,options={}){const headers={Cookie:cookie,...options.headers};if(payload!==undefined){headers['Content-Type']='application/json';headers.Origin=env.PUBLIC_ORIGIN;headers['X-CSRF-Token']=csrf;Object.assign(headers,options.headers)}return fetch(env.PUBLIC_ORIGIN+route,{method:payload===undefined?'GET':'POST',headers,body:payload===undefined?undefined:JSON.stringify(payload)})}
 async function login(email='owner@example.com',password='Test password long enough 12345'){const r=await call('/api/login',{email,password});assert.equal(r.status,200);cookie=r.headers.get('set-cookie').split(';')[0];const s=await(await call('/api/studio/state')).json();csrf=s.csrf;return s}
 return{call,login,start,stop,base,data,env,get cookie(){return cookie},clear:()=>{cookie='';csrf=''}};
}
test('Production workflows: auth, authorization, publication, enquiries, persistence, deletion',async t=>{
 const f=await fixture(t);
 assert.equal((await f.call('/api/health')).status,200);
 assert.equal((await f.call('/api/studio/state')).status,401);
 assert.match(await(await f.call('/admin')).text(),/Staff sign in/);
 assert.equal((await f.call('/media/one.webp')).status,404);
 assert.equal((await f.call('/data/library.json')).status,404);
 assert.equal((await f.call('/api/login',{email:'owner@example.com',password:'wrong'})).status,401);
 await f.login();
 assert.equal((await f.call('/api/studio/settings',{email:'test@example.com'},{headers:{Origin:'https://evil.example'}})).status,403);
 assert.equal((await f.call('/api/studio/settings',{},{headers:{'X-CSRF-Token':'wrong'}})).status,403);
 assert.equal((await f.call('/api/studio/upload',{name:'attack.svg',base64:Buffer.from('<svg></svg>').toString('base64')})).status,400);
 let r=await f.call('/api/studio/event',{title:'A celebration',media:['one'],status:'draft'});assert.equal(r.status,200);const event=await r.json();assert.equal((await(await f.call('/api/events')).json()).length,0);
 r=await f.call('/api/studio/event',{...event,status:'published'});assert.equal(r.status,200);
 await f.call('/api/studio/users',{email:'editor@example.com',role:'editor',password:'Editor long password 12345'});
 await f.login('editor@example.com','Editor long password 12345');
 assert.equal((await f.call('/api/studio/leads')).status,403);
 assert.equal((await f.call('/api/studio/settings',{})).status,403);
 assert.equal((await f.call('/api/studio/event',{...event,status:'published'})).status,403);
 f.clear();assert.equal((await(await f.call('/api/events')).json()).length,1);assert.equal((await f.call('/media/one.webp')).status,200);
 const enquiry={requestId:crypto.randomUUID(),name:'Client',email:'client@example.com',consent:true,occasion:'Wedding',date:'2027-01-10',message:'A real enquiry'};
 assert.equal((await f.call('/api/enquiries',{...enquiry,consent:false})).status,400);
 r=await f.call('/api/enquiries',enquiry);assert.equal(r.status,201);const ref=(await r.json()).reference;
 assert.equal((await(await f.call('/api/enquiries',enquiry)).json()).reference,ref);
 assert.equal((await f.call('/api/enquiries',{...enquiry,requestId:crypto.randomUUID()},{headers:{Origin:'https://evil.example'}})).status,403);
 await f.stop();await f.start();await f.login();
 let leads=await(await f.call('/api/studio/leads')).json();assert.equal(leads.leads.length,1);assert.equal(leads.jobs.length,1);const id=leads.leads[0].id;
 assert.equal((await f.call('/api/studio/lead',{id,status:'Booked',note:'Confirmed consultation',followup:'2027-01-01'})).status,200);
 leads=await(await f.call('/api/studio/leads')).json();assert.equal(leads.leads[0].status,'Booked');assert.equal(leads.leads[0].notes.length,1);assert.equal(leads.leads[0].history.length,1);
 assert.equal((await f.call('/api/studio/lead',{id,purge:true})).status,403);
 await f.call('/api/studio/lead',{id,deleted:true});await f.call('/api/studio/lead',{id,deleted:false});await f.call('/api/studio/lead',{id,deleted:true});await f.call('/api/studio/lead',{id,purge:true});
 leads=await(await f.call('/api/studio/leads')).json();assert.equal(leads.leads.length,0);assert.equal(leads.jobs.length,0);
 await f.call('/api/studio/event-trash',{id:event.id,deleted:true});f.clear();assert.equal((await(await f.call('/api/events')).json()).length,0);assert.equal((await f.call('/media/one.webp')).status,404);
 await f.login();await f.call('/api/studio/logout',{});assert.equal((await f.call('/api/studio/state')).status,401);
 const db=JSON.parse(fs.readFileSync(path.join(f.data,'database.json')));assert.ok(db.users[0].password.includes(':'));assert.ok(!JSON.stringify(db).includes('Test password long enough'));assert.equal(db.sessions.some(s=>s.token),false);
});
test('SMTP worker persists retry and success states without losing enquiries',async t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'threestar-mail-test-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const script=`process.env.DATA_DIR=${JSON.stringify(base)};process.env.SMTP_HOST='smtp.example.com';process.env.MAIL_FROM='team@example.com';const assert=require('node:assert/strict'),store=require('./lib/store.cjs');store.update(d=>{d.settings.notificationEmail='team@example.com';d.leads.push({id:'lead',name:'Guest',email:'guest@example.com',reference:'TS-TEST'});d.jobs.push({id:'job',leadId:'lead',status:'pending',attempts:0,next:0})});const Module=require('node:module'),original=Module._load;let fail=true;Module._load=function(name,...rest){if(name==='nodemailer')return{createTransport:()=>({sendMail:async()=>{if(fail)throw Error('offline')},close:()=>{}})};return original.call(this,name,...rest)};const mail=require('./lib/notifications.cjs');(async()=>{await mail.tick();assert.equal(store.read().jobs[0].attempts,1);assert.equal(store.read().leads.length,1);fail=false;store.update(d=>d.jobs[0].next=0);await mail.tick();assert.equal(store.read().jobs[0].status,'sent')})().catch(e=>{console.error(e);process.exitCode=1})`;
 const result=spawnSync(process.execPath,['-e',script],{cwd:project,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
});
test('Cloudflare production origin, secure cookies and login throttling',async t=>{
 const f=await fixture(t);await f.stop();f.env.NODE_ENV='production';f.env.PUBLIC_ORIGIN='https://threestar.inmomentservices.com';await f.start();
 const base='http://127.0.0.1:3049';let r=await fetch(base+'/api/health');assert.equal(r.status,200);assert.ok(r.headers.get('strict-transport-security'));assert.match(r.headers.get('content-security-policy'),/script-src 'self'/);
 r=await fetch(base+'/api/login',{method:'POST',headers:{Origin:f.env.PUBLIC_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify({email:'owner@example.com',password:'Test password long enough 12345'})});assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/HttpOnly/);assert.match(r.headers.get('set-cookie'),/Secure/);assert.match(r.headers.get('set-cookie'),/SameSite=Strict/);
 for(let i=0;i<10;i++)r=await fetch(base+'/api/login',{method:'POST',headers:{Origin:f.env.PUBLIC_ORIGIN,'Content-Type':'application/json'},body:JSON.stringify({email:'nobody@example.com',password:'wrong'})});assert.equal(r.status,429);
 r=await fetch(base+'/api/login',{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/json'},body:'{}'});assert.equal(r.status,403);
});
