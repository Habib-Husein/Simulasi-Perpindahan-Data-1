'use strict';
const el=id=>document.getElementById(id), main=el('utama');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const admin=()=>location.hash==='#admin';
const btn=(id,label,style='',disabled=false)=>`<button type="button" data-do="${id}" class="${style}" ${disabled?'disabled':''}>${label}</button>`;
const tahap={terbuka:'Terbuka',tertutup:'Tertutup',migrasi:'Sedang migrasi',berakhir:'Sesi berakhir'};
const petunjuk={terbuka:'Pilih jenis surat fiktif. Nomor pengajuan akan tersimpan di browser ini.',tertutup:'Pengajuan baru sedang ditutup. Surat yang sudah diajukan tetap dapat dicek.',migrasi:'Pengajuan dan perubahan status dijeda. Anda tetap bisa mengecek surat melalui Sistem A.',berakhir:'Akses surat untuk sesi ini telah berakhir.'};
const pill=(s,warna='')=>`<span class="pill ${warna}">${esc(s)}</span>`;
const waktu=s=>new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(s))+' WIB';
let state=null, busy=false, serial=0, timer, selected='Domisili';
function pesan(teks='',err=false){clearTimeout(timer);el('pesan').className=err?'err':'';el('pesan').textContent=teks; if(teks)timer=setTimeout(()=>pesan(),err?12500:6500);}
function unduh(name,data,type){
  const url=URL.createObjectURL(new Blob([data],{type})), link=document.createElement('a');
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),2500);
}
function mode(){
  el('nav-warga').setAttribute('aria-current',admin()?'false':'page');
  el('nav-admin').setAttribute('aria-current',admin()?'page':'false');
  if(API.offline) el('mode').innerHTML=`<div class="band"><div class="wrap"><span><b>Latihan offline</b> · Satu perangkat</span>${!admin()?btn('ganti','Warga '+API.warga()+' · Ganti'):'<span>Peran admin simulasi</span>'}</div></div>`;
}
function warga(s){
  const buka=s.fase==='terbuka', ended=s.fase==='berakhir';
  const daftar=s.surat.map(x=>`<div class="receipt"><div><strong>${esc(x.nomor)}</strong><span>Surat ${esc(x.jenis.toLowerCase())}</span><small>${waktu(x.dibuat_utc)}</small></div>${pill(x.status,x.status==='Diproses'?'amber':'grey')}</div>`).join('');
  return `<section class="hero"><div><span class="kicker">Pelayanan administrasi</span><h1>Loket surat warga</h1><p>${petunjuk[s.fase]}</p><div class="statusbar">${pill('Loket · '+tahap[s.fase],buka?'':'amber')}${ended?'':'<small>Sumber layanan · Sistem '+s.sumber+'</small>'}</div></div><div class="art" aria-hidden="true"><div class="slip"></div></div></section>
  <div class="grid"><section class="panel"><h2>Ajukan surat</h2><p class="muted">Seluruh pengajuan dalam kegiatan ini bersifat fiktif.</p>
  ${buka?`<form id="kirim"><fieldset><legend>Jenis surat</legend>${PIK.jenis.map(j=>`<label class="choice"><input type="radio" name="jenis" value="${j}" ${j===selected?'checked':''}>Surat ${j.toLowerCase()}</label>`).join('')}</fieldset><button class="primary fit">Ajukan surat</button></form>`:`<div class="note">${ended?'Sesi demonstrasi sudah ditutup.':s.fase==='migrasi'?'Loket dibuka kembali setelah admin menyelesaikan migrasi.':'Menunggu admin membuka pengajuan.'}</div>`}</section>
  <section class="panel"><div class="between"><h2>Surat saya</h2>${btn('refresh','Cek ulang','bare')}</div><p class="muted">Gunakan browser yang sama untuk melihat status terbaru.</p>${ended?'<div class="empty">Akses pengajuan telah ditutup.</div>':daftar||'<div class="empty">Belum ada pengajuan dari sesi ini.</div>'}</section></div>`;
}
function login(){return `<section class="panel login"><span class="kicker">Kelurahan Ranuwangi</span><h1>Masuk ruang admin</h1><p class="muted">Gunakan akun petugas yang ditetapkan pemilik proyek.</p><form id="login"><label class="field" for="email">Email admin</label><input id="email" type="email" autocomplete="username" required><label class="field" for="sandi">Kata sandi</label><input id="sandi" type="password" autocomplete="current-password" required><button class="primary">Masuk</button></form></section>`;}
function antrean(s,biasa){
  return s.surat.length?`<div class="read">${s.surat.map(r=>`<div class="receipt"><div><strong>${esc(r.nomor)}</strong><span>Surat ${esc(r.jenis.toLowerCase())}</span><small>${waktu(r.dibuat_utc)}</small></div><div>${pill(r.status,r.status==='Diproses'?'amber':'grey')}${biasa && r.status==='Diterima'?` <button class="bare" data-process="${esc(r.nomor)}">Proses</button>`:''}</div></div>`).join('')}</div>`:'<div class="empty">Antrean kosong. Buka pengajuan lalu gunakan loket warga.</div>';
}
function migrasi(s){
  const b=s.cadangan;
  const bukti=b?`<details><summary>Periksa cadangan A · ${b.surat.length} surat</summary><p class="aside">Disimpan ${waktu(b.waktu)}. Pratinjau memuat kolom bisnis.</p><pre>${esc(JSON.stringify(b.surat,null,2))}</pre>${btn('backup','Unduh cadangan JSON')}</details>`:'';
  if(s.fase!=='migrasi')return `<h2>Migrasi antarvendor</h2>${s.sumber==='B'?'<div class="good">Sistem B sudah melayani pencarian surat.</div>':s.fase==='berakhir'?'<p>Sesi telah diakhiri.</p>':'<p class="muted">Mulai setelah ada surat di A. Server akan menjeda penulisan dan menyimpan cadangan.</p>'+btn('mulai','Mulai migrasi','',!s.surat.length)}${bukti}`;
  return `<h2>Pindahkan data ke B</h2><p class="muted">Warga masih membaca A selama pemeriksaan berlangsung.</p>${bukti}
  <h3>1. Ekspor surat dari A</h3><div class="actions">${btn('csv','Unduh CSV asli')}${btn('contoh','Unduh CSV beda status')}</div>
  <h3>2. Impor berkas pilihan</h3><form id="impor"><label class="field" for="berkas">Berkas CSV</label><input id="berkas" type="file" accept=".csv,text/csv" required><div class="actions"><button class="primary">Impor ke B</button></div></form>`;
}
function verifikasi(s){
  if(s.fase!=='migrasi')return '';
  const rows=s.beda.map(x=>`<tr><td class="mono">${esc(x.nomor)}</td><td>${esc(x.kolom)}</td><td>${esc(x.a)}</td><td>${esc(x.b)}</td></tr>`).join('');
  return `<section class="panel full"><div class="between"><h2>3. Periksa dan alihkan</h2><small>Sistem A · ${s.jumlah_a} surat &nbsp; / &nbsp; Sistem B · ${s.jumlah_b} baris</small></div>${!s.diimpor?'<div class="note">Menunggu berkas pertama untuk diperiksa.</div>':rows?`<div class="warning"><b>Peralihan ditahan.</b> Ada ${s.beda.length} perbedaan. Periksa baris berikut lalu impor CSV yang benar.</div><div class="tablewrap"><table><thead><tr><th>Nomor</th><th>Kolom / temuan</th><th>Nilai A</th><th>Nilai B</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="good"><b>Seluruh data cocok.</b> Nomor, jenis, status dan waktu sama. Layanan siap dialihkan.</div>'}<div class="actions">${btn('alihkan','Alihkan layanan ke B','primary',!s.diimpor||!!rows)}</div></section>`;
}
function panel(s){
  const biasa=['terbuka','tertutup'].includes(s.fase);
  return `<div class="head"><div><span class="kicker">Ruang admin</span><h1>Meja kendali</h1><p>Kelola pengajuan dan periksa hasil perpindahan data.</p></div><div class="row">${btn('refresh','Muat ulang')}${API.offline?'':btn('logout','Keluar','bare')}</div></div>
  <div class="metrics"><div class="metric"><span>Sumber layanan</span><strong>Sistem ${s.sumber}</strong></div><div class="metric"><span>Penerimaan</span><strong>${tahap[s.fase]}</strong></div><div class="metric"><span>Surat aktif</span><strong>${s.surat.length}</strong></div></div>
  <div class="workdesk"><section class="panel"><h2>Antrean pengajuan</h2><div class="between"><p class="muted">Surat yang tercatat di Sistem ${s.sumber}.</p>${biasa?btn(s.fase==='terbuka'?'tutup':'buka',s.fase==='terbuka'?'Tutup pengajuan':'Buka pengajuan',s.fase==='terbuka'?'bare':'primary'):''}</div>${antrean(s,biasa)}</section>
  <section class="panel">${migrasi(s)}</section>${verifikasi(s)}</div>
  <details class="panel gap"><summary>Penutupan dan putaran demo</summary>${s.fase==='berakhir'?'<p>Putaran berikutnya dimulai di A dengan antrean kosong.</p>'+btn('ulang','Mulai putaran baru'):'<p>Tutup pengajuan untuk menahan surat baru saja. Akhiri akses warga untuk menghentikan pengajuan dan pengecekan. Bukti tetap tersedia bagi admin.</p>'+btn('akhiri','Akhiri akses warga','danger')}</details>`;
}
async function muat(){
  const token=++serial, isAdmin=admin();mode();
  if(isAdmin && !API.adaAdmin()){state=null;main.innerHTML=login();return;}
  const s=await API.rpc(isAdmin?'pik_admin_view':'pik_view',{},isAdmin?'admin':'warga');
  if(token!==serial)return;
  state=s;main.innerHTML=isAdmin?panel(s):warga(s);
}
function gagal(err){
  pesan(err.message,true);
  if(!state && !(admin() && !API.adaAdmin())) main.innerHTML='<section class="panel"><h2>Loket belum tersambung</h2><p>'+esc(err.message)+'</p>'+btn('refresh','Coba lagi')+(admin()?btn('logout','Keluar'):'')+'</section>';
}
async function kerja(fn){
  if(busy)return;busy=true; main.setAttribute('aria-busy','true');pesan();
  try{await fn();}catch(e){gagal(e);}finally{busy=false;main.removeAttribute('aria-busy');}
}
async function atur(aksi,arg={}){
  const revisi=state.revisi;
  try{await API.rpc('pik_manage',{p_aksi:aksi,p_revisi:revisi,p_arg:arg},'admin');}
  catch(e){await muat();throw e;}
  await muat();
  const msg={buka:'Pengajuan dibuka.',tutup:'Pengajuan baru ditutup.',proses:'Status diubah menjadi Diproses.',mulai:'Cadangan A tersimpan. Penulisan dijeda.',impor:'Berkas diimpor. Hasil pemeriksaan tersedia.',alihkan:'Layanan beralih ke Sistem B.',akhiri:'Akses warga berakhir.',ulang:'Putaran baru tersedia.'};
  pesan(msg[aksi]);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do],button[data-process]');if(!b||b.disabled)return;
  kerja(async()=>{
    if(b.dataset.process){await atur('proses',{nomor:b.dataset.process});return;}
    const a=b.dataset.do;
    if(a==='refresh'){await muat();pesan('Tampilan sudah diperbarui.');}
    else if(a==='ganti'){API.ganti(API.warga()==='1'?'2':'1');await muat();}
    else if(a==='logout'){try{await API.keluar();}finally{await muat();}}
    else if(a==='backup')unduh('cadangan-A.json',JSON.stringify(state.cadangan,null,2),'application/json');
    else if(['contoh','csv'].includes(a)){
      const rows=structuredClone(state.cadangan.surat);
      if(a==='contoh'){
        // Selalu ubah surat pertama yang diterbitkan, apa pun urutan ekspor.
        const pertama=rows.reduce((lama,berikut)=>lama.nomor<berikut.nomor?lama:berikut);
        pertama.status=pertama.status==='Diterima'?'Diproses':'Diterima';
      }
      unduh(a==='contoh'?'uji-beda-status.csv':'surat-A.csv',PIK.csv(rows),'text/csv;charset=utf-8');
    } else {
      const konfirm={akhiri:'Akhiri seluruh akses warga pada putaran ini?',ulang:'Mulai putaran baru dengan antrean kosong?',alihkan:'Alihkan pembacaan surat ke Sistem B? Pengajuan tetap tertutup sampai dibuka kembali.'};
      if(!konfirm[a] || confirm(konfirm[a])) await atur(a);
    }
  });
});
document.addEventListener('change',e=>{if(e.target.name==='jenis')selected=e.target.value;});
document.addEventListener('submit',e=>{
  e.preventDefault();
  kerja(async()=>{
    if(e.target.id==='login'){await API.masuk(el('email').value,el('sandi').value);await muat();return;}
    if(e.target.id==='impor'){
      const f=el('berkas').files[0];if(!f)throw Error('Pilih berkas CSV terlebih dahulu.');
      if(f.size>200000)throw Error('Ukuran maksimum 200 KB.');
      const surat=PIK.bacaCSV(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
      await atur('impor',{surat});return;
    }
    if(e.target.id==='kirim'){
      const jenis=new FormData(e.target).get('jenis'),putaran=state.putaran;
      const key='pik-pending:'+putaran+':'+(API.offline?API.warga():'web')+':'+jenis;
      const kunci=sessionStorage.getItem(key)||PIK.id();
      sessionStorage.setItem(key,kunci);
      const n=await API.rpc('pik_submit',{p_jenis:jenis,p_putaran:putaran,p_kunci:kunci});
      sessionStorage.removeItem(key);await muat();pesan('Pengajuan diterima · '+n);
    }
  });
});
window.addEventListener('hashchange',()=>{state=null;main.textContent='Memuat…';pesan();muat().catch(gagal);});
muat().catch(gagal);
