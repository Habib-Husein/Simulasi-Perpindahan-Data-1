// Hanya untuk uji. Bind loopback, data di memori, satu token per sesi.
// Menjalankan kontrak HTTP aplikasi dengan model JS, bukan mesin PostgreSQL.
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import '../docs/data.js';
import '../offline/model.js';
const adminMail='admin@uji.invalid', sandi=randomUUID();
const sessions=new Map(), refresh=new Map();
const state=Model.baru();
function buatSesi(uid,admin=false) {
  const token=randomUUID(),rt=randomUUID();
  sessions.set(token,{uid,admin});refresh.set(rt,{uid,admin});
  return {access_token:token,refresh_token:rt,expires_in:3600,token_type:'bearer'};
}
const files={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/api.js':'api.js','/data.js':'data.js','/style.css':'style.css'};
const server=http.createServer(async(req,res)=>{
  let status=200,hasil=null;
  const url=new URL(req.url,'http://localhost');
  try {
    if(req.method==='GET'){
      if(url.pathname==='/config.js'){
        res.setHeader('Content-Type','application/javascript');
        return res.end("globalThis.PIK_CONFIG={url:location.origin,publishableKey:'uji-lokal'};");
      }
      const file=files[url.pathname]; if(!file){res.writeHead(404);return res.end();}
      res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':'text/html; charset=utf-8');
      return res.end(readFileSync(fileURLToPath(new URL('../docs/'+file,import.meta.url))));
    }
    let raw='';for await(const part of req){raw+=part;if(raw.length>300000)throw Error('Permintaan terlalu besar.');}
    const arg=JSON.parse(raw||'{}'), tok=req.headers.authorization?.replace(/^Bearer /,'');
    const session=sessions.get(tok);
    if(url.pathname==='/auth/v1/signup') hasil=buatSesi(randomUUID());
    else if(url.pathname==='/auth/v1/token'){
      if(url.searchParams.get('grant_type')==='refresh_token'){
        const s=refresh.get(arg.refresh_token);if(!s)throw Error('Sesi tidak sah.');
        refresh.delete(arg.refresh_token);hasil=buatSesi(s.uid,s.admin);
      } else if(arg.email===adminMail && arg.password===sandi)hasil=buatSesi('admin-lokal',true);
      else throw Error('Login ditolak.');
    } else if(url.pathname==='/auth/v1/logout'){sessions.delete(tok);}
    else {
      if(!session)throw Error('Sesi diperlukan.');
      switch(url.pathname) {
        case '/rest/v1/rpc/pik_view':hasil=Model.lihat(state,session.uid,false);break;
        case '/rest/v1/rpc/pik_submit':hasil=Model.kirim(state,session.uid,arg);break;
        case '/rest/v1/rpc/pik_admin_view':
        case '/rest/v1/rpc/pik_manage':
          if(!session.admin)throw Error('Akses khusus admin.');
          if(url.pathname.endsWith('view'))hasil=Model.lihat(state,session.uid,true);
          else Model.kelola(state,arg);
          break;
        default: status=404;throw Error('Rute tidak ditemukan.');
      }
    }
  } catch(e){if(status===200)status=400;hasil={message:e.message};}
  res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(hasil));
});
server.listen(0,'127.0.0.1',()=>{
  // Hanya proses uji induk yang membaca kredensial sementara ini.
  process.stdout.write(JSON.stringify({url:'http://127.0.0.1:'+server.address().port,email:adminMail,password:sandi})+'\n');
});
