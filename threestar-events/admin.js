(() => {
  const node = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const content = document.querySelector('#panel-content'), status = document.querySelector('#admin-status');
  let info, active = 'stories';
  const message = text => status.textContent = text;
  const button = (text, action) => { const b = node('button', text); b.type = 'button'; b.onclick = async () => { b.disabled = true; try { await action(); } catch (e) { message(e.message); } finally { b.disabled = false; } }; return b; };
  const field = (label, value = '', type = 'text') => { const l = node('label', label), i = node(type === 'textarea' ? 'textarea' : 'input'); if (type !== 'textarea') i.type = type; i.value = value; l.append(i); return { l, i }; };
  const select = (label, values, value) => { const l = node('label', label), i = node('select'); values.forEach(v => { const o = node('option', typeof v === 'string' ? v : v.label); o.value = typeof v === 'string' ? v : v.value; i.append(o); }); i.value = value; l.append(i); return { l, i }; };
  const date = v => v ? new Date(v).toLocaleString() : '—';
  const roles = ['owner','manager','editor'];
  const stages = ['New','Contacted','Consultation','Proposal sent','Booked','Completed','Lost','Spam'];
  async function show(panel) {
    active = panel; message(''); content.replaceChildren(); document.querySelector('#story-sidebar').hidden=panel!=='stories';
    document.querySelector('#panel-stories').hidden = panel !== 'stories';
    document.querySelector('#admin-panel').hidden = panel === 'stories';
    document.querySelectorAll('[data-panel]').forEach(b => b.classList.toggle('active', b.dataset.panel === panel));
    document.querySelector('#panel-title').textContent = ({leads:'Event enquiries',settings:'Business settings',users:'Staff accounts',audit:'Workspace activity',trash:'Event trash'})[panel] || '';
    try {
      if (panel === 'leads') await leads();
      if (panel === 'settings') settings();
      if (panel === 'users') await users();
      if (panel === 'audit') { const rows = await api('audit'); rows.forEach(a => content.append(node('div', `${date(a.at)} · ${a.actor} · ${a.action}`, 'audit-item'))); }
      if (panel === 'trash') {
        const fresh = await api('state'); state.events = fresh.events;
        fresh.events.filter(e => e.deleted).forEach(e => { const card = node('div', '', 'staff-card'); card.append(node('h3', e.title), button('Restore as draft', async () => { await api('event-trash',{id:e.id,deleted:false}); await show('trash'); eventList(); })); content.append(card); });
        if (!content.children.length) content.append(node('p','There are no deleted event stories.'));
      }
    } catch (e) { message(e.message); }
  }
  async function leads() {
    const data = await api('leads'); if (active !== 'leads') return;
    const live = data.leads.filter(l => !l.deleted), stats = node('div','','stats');
    [['Open',live.filter(l=>!['Completed','Lost','Spam'].includes(l.status)).length],['New',live.filter(l=>l.status==='New').length],['Booked',live.filter(l=>l.status==='Booked').length],['Follow-ups due',live.filter(l=>l.followup && l.followup <= new Date().toISOString().slice(0,10) && !['Completed','Lost','Spam'].includes(l.status)).length]].forEach(([label,n])=>{const d=node('div',label);d.prepend(node('strong',String(n)));stats.append(d)});
    content.append(stats);
    if (!data.mailConfigured || !info.settings.notificationEmail) content.append(node('p','Enquiries are saved here. Email notifications are not configured yet. Set the recipient in Business settings and SMTP credentials on the server.','note'));
    const tools=node('div','','admin-tools'), search=field('Search enquiries'), stage=select('Stage',['All',...stages],'All'), service=select('Occasion',['All',...new Set(data.leads.map(l=>l.occasion).filter(Boolean))],'All'), visibility=select('Show',['Active','Trash'],'Active'), due=select('Follow-up',['All','Due'],'All');
    tools.append(search.l,stage.l,service.l,visibility.l,due.l);content.append(tools);
    const list=node('div');let filtered=[];
    const csv=button('Export filtered CSV',()=>{
      const cell=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';
      const rows=[['Reference','Name','Email','Phone','Occasion','Event date','Venue','Stage','Follow-up','Created'],...filtered.map(l=>[l.reference,l.name,l.email,l.phone,l.occasion,l.date,l.venue,l.status,l.followup,l.createdAt])];
      const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=node('a');a.href=url;a.download='threestar-enquiries.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });content.append(csv,list);
    function render(){list.replaceChildren();const q=search.i.value.toLowerCase();filtered=data.leads.filter(l=>Boolean(l.deleted)===(visibility.i.value==='Trash')&&(stage.i.value==='All'||l.status===stage.i.value)&&(service.i.value==='All'||l.occasion===service.i.value)&&(due.i.value==='All'||l.followup&&l.followup<=new Date().toISOString().slice(0,10))&&(!q||[l.name,l.email,l.venue,l.reference,l.message].join(' ').toLowerCase().includes(q))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
      filtered.forEach(l=>{
        const card=node('details','','lead-card'),summary=node('summary');summary.append(node('strong',l.name+' · '+l.occasion),node('span',l.status));card.append(summary,node('p',`${l.reference} · ${date(l.createdAt)} · Event: ${l.date||'Date to be confirmed'}`,'lead-meta'));
        const contact=node('p'),email=node('a',l.email);email.href='mailto:'+l.email;contact.append(email,document.createTextNode(l.phone?' · '+l.phone:''));card.append(contact,node('p',l.venue||'Venue to be confirmed'),node('p',l.message||'No additional message.','lead-message'));
        const fields=node('div','','lead-actions'),statusField=select('Stage',stages,l.status),owner=select('Assigned to',[{value:'',label:'Unassigned'},...data.staff.map(u=>({value:u.id,label:u.email}))],l.owner||''),follow=field('Next follow-up',l.followup||'','date'),note=field('Add a private note','','textarea');note.l.className='full';
        fields.append(statusField.l,owner.l,follow.l,note.l,button('Save enquiry',async()=>{await api('lead',{id:l.id,status:statusField.i.value,owner:owner.i.value,followup:follow.i.value,note:note.i.value});await show('leads');message('Enquiry updated.')}),button(l.deleted?'Restore enquiry':'Move to Trash',async()=>{if(!l.deleted&&!confirm('Move this enquiry to Trash?'))return;await api('lead',{id:l.id,deleted:!l.deleted});await show('leads')}));
        if(l.deleted&&info.user.role==='owner')fields.append(button('Delete permanently',async()=>{if(!confirm('Permanently delete this enquiry and its notification records? This cannot be undone.'))return;await api('lead',{id:l.id,purge:true});await show('leads')}));card.append(fields);
        l.notes.forEach(n=>card.append(node('div',`${date(n.at)} · ${n.actor}\n${n.text}`,'note')));
        if(l.history?.length){const history=node('details');history.append(node('summary','Stage history'));l.history.forEach(h=>history.append(node('p',`${date(h.at)} · ${h.from} → ${h.to} · ${h.actor}`,'lead-meta')));card.append(history)}
        const job=data.jobs.find(j=>j.leadId===l.id);if(job){card.append(node('p','Team email: '+job.status+(job.error?' · '+job.error:''),'lead-meta'));if(['failed','pending'].includes(job.status))card.append(button('Retry notification',async()=>{await api('notification-retry',{id:job.id});message('Notification queued. SMTP must be configured to send it.')}))}list.append(card);
      });if(!filtered.length)list.append(node('p','No enquiries match these filters.'));
    }
    [search.i,stage.i,service.i,visibility.i,due.i].forEach(i=>i.oninput=render);render();
  }
  function settings(){const s=info.settings,f=node('form');const fields={email:field('Public contact email',s.email,'email'),phone:field('Public phone',s.phone,'tel'),notificationEmail:field('Enquiry notification email',s.notificationEmail,'email'),serviceArea:field('Service area',s.serviceArea)};Object.values(fields).forEach(x=>f.append(x.l));const enabled=field('Show InMoment photo experiences','','checkbox');enabled.i.checked=s.experiencesEnabled!==false;f.append(enabled.l,node('p','SMTP credentials are stored in the server environment, never in this form. Enquiries are saved even if email delivery fails.','note'));const b=node('button','Save settings');b.type='submit';f.append(b);f.onsubmit=async e=>{e.preventDefault();try{const values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.i.value]));values.experiencesEnabled=enabled.i.checked;await api('settings',values);info.settings=values;message('Business settings saved.')}catch(e){message(e.message)}};content.append(f)}
  async function users(){const list=await api('users');content.append(node('p','Owners manage access and settings. Managers publish stories and handle enquiries. Editors upload media and save unpublished stories.'));
    list.forEach(u=>{const card=node('div','','staff-card');card.append(node('strong',u.email),node('p',u.role+(u.disabled?' · Disabled':'')));if(u.email!==info.user.email)card.append(button(u.disabled?'Enable account':'Disable account',async()=>{await api('users',{...u,disabled:!u.disabled});await show('users')}));content.append(card)});
    content.append(node('h2','Add staff or reset a password'));const f=node('form'),email=field('Email','','email'),password=field('New password (at least 14 characters)','','password'),role=select('Role',roles,'editor');email.i.required=password.i.required=true;password.i.minLength=14;password.i.autocomplete='new-password';f.append(email.l,password.l,role.l);const b=node('button','Save staff account');b.type='submit';f.append(b);f.onsubmit=async e=>{e.preventDefault();try{await api('users',{email:email.i.value,password:password.i.value,role:role.i.value});await show('users');message('Staff account saved. Share credentials privately.')}catch(e){message(e.message)}};content.append(f);
  }
  window.addEventListener('studio-ready',e=>{info=e.detail;document.querySelectorAll('[data-role]').forEach(b=>b.hidden=b.dataset.role==='owner'?info.user.role!=='owner':info.user.role==='editor');if(info.user.role==='editor'){document.querySelector('#publish').hidden=true;document.querySelector('#trash-event').hidden=true;document.querySelector('[data-panel=trash]').hidden=true}show('stories')});
  document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>show(b.dataset.panel));
  document.querySelector('#logout').onclick=async()=>{try{await api('logout',{});location.href='/admin'}catch(e){message(e.message)}};
})();
