// Per-collection email allowance survives browser changes and policy toggles.
export function albumAllowances(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS client_album_allowances (
    collectionId TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    email TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0,
    extra INTEGER NOT NULL DEFAULT 0, request TEXT NOT NULL DEFAULT '',
    requestedAt INTEGER, PRIMARY KEY(collectionId,email))`);
  const ensure = (id,email) => db.prepare('INSERT OR IGNORE INTO client_album_allowances(collectionId,email) VALUES(?,?)').run(id,email);
  const get = (id,email) => {
    const row = db.prepare('SELECT * FROM client_album_allowances WHERE collectionId=? AND email=?').get(id,email);
    return {used:row?.used||0,limit:3+(row?.extra||0),remaining:Math.max(0,3+(row?.extra||0)-(row?.used||0)),request:row?.request||''};
  };
  return {
    get,
    consume: db.transaction((id,email) => {
      ensure(id,email);
      const changed=db.prepare('UPDATE client_album_allowances SET used=used+1 WHERE collectionId=? AND email=? AND used<3+extra').run(id,email);
      if(!changed.changes)throw Object.assign(new Error('Your three included downloads have been used. Request more from the studio.'),{status:403});
    }),
    request: db.transaction((id,email) => {
      ensure(id,email);
      if(get(id,email).remaining>0)throw Object.assign(new Error('You still have downloads available.'),{status:400});
      db.prepare("UPDATE client_album_allowances SET request='pending',requestedAt=? WHERE collectionId=? AND email=? AND request!='pending'").run(Date.now(),id,email);
      return get(id,email);
    }),
    pending: id => db.prepare("SELECT email,used,extra,requestedAt FROM client_album_allowances WHERE collectionId=? AND request='pending' ORDER BY requestedAt").all(id),
    review: (id,email,grant) => {
      const result=db.prepare("UPDATE client_album_allowances SET extra=extra+?,request=? WHERE collectionId=? AND email=? AND request='pending'").run(grant?3:0,grant?'granted':'declined',id,email);
      if(!result.changes)throw Object.assign(new Error('This request has already been handled.'),{status:409});
    }
  };
}
