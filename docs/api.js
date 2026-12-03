// Antarmuka Supabase Auth dan PostgREST. Token admin dipisahkan dari sesi warga.
globalThis.API = (function() {
  const cfg=globalThis.PIK_CONFIG, base=cfg.url.replace(/\/$/,'');
  const key = role=> 'ranuwangi:'+base+':'+role;
  const storage = role=>role==='admin' ? sessionStorage:localStorage;
  const read = role=>JSON.parse(storage(role).getItem(key(role))||'null');
  function simpan(role,s) {
    if (!s?.access_token || !s?.refresh_token) throw Error('Sesi tidak lengkap.');
    s.expires_at ||= Math.floor(Date.now()/1000)+(s.expires_in||3600);
    storage(role).setItem(key(role),JSON.stringify(s)); return s;
  }
  async function panggil(path,body,token) {
    if(!base || !cfg.publishableKey) throw Error('Layanan daring belum dikonfigurasi. Gunakan berkas Loket-Offline.html untuk latihan.');
    const headers={'Content-Type':'application/json',apikey:cfg.publishableKey};
    if(token) headers.Authorization='Bearer '+token;
    let res;
    try { res=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(body)}); }
    catch { throw Error('Sambungan terputus. Periksa jaringan lalu coba lagi.'); }
    const data=await res.text(); let hasil;
    try { hasil=data ? JSON.parse(data):null; } catch { throw Error('Respons peladen tidak terbaca. Periksa alamat proyek.'); }
    if(!res.ok) throw Error(hasil?.message||hasil?.msg||hasil?.error_description||'Permintaan ditolak.');
    return hasil;
  }
  async function sesi(role) {
    const get=async()=>{
      const s=read(role);
      if(s && s.expires_at>Date.now()/1000+60) return s;
      if(s) return simpan(role,await panggil('/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh_token}));
      if(role==='admin') throw Error('Masuk sebagai admin terlebih dahulu.');
      return simpan(role,await panggil('/auth/v1/signup',{data:{}}));
    };
    return navigator.locks ? navigator.locks.request(key(role),get):get();
  }
  return {
    offline:false, adaAdmin:()=>!!read('admin'),
    async masuk(email,password) {
      const s=await panggil('/auth/v1/token?grant_type=password',{email,password});
      await panggil('/rest/v1/rpc/pik_admin_view',{},s.access_token);
      simpan('admin',s);
    },
    async keluar() {
      const s=read('admin');
      if(s) try {await panggil('/auth/v1/logout?scope=local',{},s.access_token);}
      finally {storage('admin').removeItem(key('admin'));}
    },
    async rpc(n,arg={},role='warga') {
      const s=await sesi(role); return panggil('/rest/v1/rpc/'+n,arg,s.access_token);
    }
  };
})();
