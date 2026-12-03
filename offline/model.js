// Model latihan. Digunakan di satu berkas offline dan di peladen uji lokal.
// Implementasi server publik menggunakan transaksi PostgreSQL di sql/01-skema.sql.
globalThis.Model = {
  baru() { return {putaran: PIK.id(),sumber:'A',fase:'tertutup',revisi:0,diimpor:false,
    a:[],b:[],peta:{},cadangan:null,urut:0}; },
  beda(a,b) {
    const hasil = [], asal = new Map(a.map(x=>[x.nomor,x])), calon = new Map();
    for(const x of b) { if(!calon.has(x.nomor)) calon.set(x.nomor,[]); calon.get(x.nomor).push(x); }
    for(const nomor of new Set([...asal.keys(),...calon.keys()])) {
      const s = asal.get(nomor), c = calon.get(nomor) || [];
      const catat = (kolom,a,b)=>hasil.push({nomor,kolom,a,b});
      if(!s) catat('tambahan','—','ada');
      if(!c.length) catat('hilang','ada','—');
      if(c.length>1) catat('duplikat',s?'1':'0',String(c.length));
      if(s && c.length===1) for(const kol of PIK.kolom.slice(1)) {
        if(s[kol]!==c[0][kol]) catat(kol,s[kol],c[0][kol]);
      }
    }
    return hasil.sort((x,y)=>x.nomor.localeCompare(y.nomor)||x.kolom.localeCompare(y.kolom));
  },
  lihat(s, user, admin) {
    const rows = [...s[s.sumber.toLowerCase()]].sort((a,b)=>b.nomor.localeCompare(a.nomor));
    const surat = admin ? rows : rows.filter(x=>s.fase!=='berakhir' && s.peta[x.nomor]?.uid===user);
    const v = {putaran:s.putaran, sumber:s.sumber, fase:s.fase, surat};
    if(admin) Object.assign(v,{revisi:s.revisi,diimpor:s.diimpor,cadangan:s.cadangan,
      jumlah_a:s.a.length,jumlah_b:s.b.length,beda:s.diimpor && s.fase==='migrasi' ? Model.beda(s.a,s.b):[]});
    return v;
  },
  kirim(s, user, arg) {
    if(s.putaran!==arg.p_putaran || s.fase==='berakhir') throw Error('Sesi telah berakhir. Muat ulang loket.');
    const lama = Object.keys(s.peta).find(n=>s.peta[n].uid===user && s.peta[n].kunci===arg.p_kunci);
    if(lama) return lama;
    if(s.fase!=='terbuka') throw Error('Pengajuan sedang ditutup.');
    if(!PIK.jenis.includes(arg.p_jenis) || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(arg.p_kunci)) throw Error('Jenis atau permintaan tidak sah.');
    if(Object.keys(s.peta).length>=500) throw Error('Kuota 500 surat untuk putaran ini telah tercapai.');
    const nomor = 'RW-'+String(++s.urut).padStart(8,'0');
    s.peta[nomor]={uid:user,kunci:arg.p_kunci};
    s[s.sumber.toLowerCase()].push({nomor,jenis:arg.p_jenis,status:'Diterima',dibuat_utc:new Date().toISOString().replace(/\.\d{3}Z$/,'Z')});
    return nomor;
  },
  kelola(s, {p_aksi:aksi,p_revisi:rev,p_arg:arg={}}) {
    if(rev!==s.revisi) throw Error('Keadaan sudah berubah. Muat ulang panel.');
    const biasa = ['tertutup','terbuka'].includes(s.fase);
    if(aksi==='buka' && s.fase==='tertutup') s.fase='terbuka';
    else if(aksi==='tutup' && s.fase==='terbuka') s.fase='tertutup';
    else if(aksi==='proses' && biasa) {
      const r=s[s.sumber.toLowerCase()].find(x=>x.nomor===arg.nomor && x.status==='Diterima');
      if(!r) throw Error('Surat tidak tersedia untuk diproses.'); r.status='Diproses';
    } else if(aksi==='mulai' && s.sumber==='A' && biasa) {
      if(!s.a.length) throw Error('Ajukan minimal satu surat untuk percobaan.');
      s.cadangan={putaran:s.putaran,waktu:new Date().toISOString(),surat:structuredClone(s.a)};
      s.fase='migrasi'; s.diimpor=false;
    } else if(aksi==='impor' && s.fase==='migrasi') {
      if(!Array.isArray(arg.surat) || arg.surat.length>600) throw Error('Batas impor 600 baris.');
      arg.surat.forEach(PIK.periksa); s.b=structuredClone(arg.surat); s.diimpor=true;
    } else if(aksi==='alihkan' && s.fase==='migrasi' && s.diimpor) {
      if(Model.beda(s.a,s.b).length) throw Error('Peralihan ditahan karena data berbeda.');
      s.sumber='B'; s.fase='tertutup';
    } else if(aksi==='akhiri' && s.fase!=='berakhir') s.fase='berakhir';
    else if(aksi==='ulang' && s.fase==='berakhir') {
      const urut=s.urut; Object.assign(s,Model.baru(),{revisi:rev,urut});
    } else throw Error('Tindakan tidak tersedia pada tahap ini.');
    s.revisi++;
  }
};
