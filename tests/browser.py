"""Jalankan dengan Python 3, Playwright, Chromium, dan Node 22+."""
from pathlib import Path
import csv, io, json, os, shutil, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from urllib.error import HTTPError
if os.environ.get('PIK_WEBKIT_GTK'):
    from webkit_runner import sync_playwright, expect
else:
    from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
bukti=root/'bukti'
bukti.mkdir(exist_ok=True)
catatan=[]
def lulus(kode, langkah, harapan, hasil, berkas='log-uji.json'):
    catatan.append(dict(kode=kode,langkah=langkah,harapan=harapan,hasil=hasil,bukti=berkas,status='Lulus'))
    print(kode,hasil,flush=True)
def http(url, body, token):
    req=Request(url,data=json.dumps(body).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+token})
    try:
        with urlopen(req) as r: return r.status,json.load(r)
    except HTTPError as e: return e.code,json.load(e)
def ubah(b, fungsi):
    data=list(csv.DictReader(io.StringIO(b.decode())))
    baris=fungsi(data)
    s=io.StringIO(); w=csv.DictWriter(s,fieldnames=['nomor','jenis','status','dibuat_utc']);w.writeheader();w.writerows(baris)
    return s.getvalue().encode()
def act(p,nama): p.get_by_role('button',name=nama,exact=True).click()
def cek(p,teks): expect(p.get_by_text(teks,exact=True).first).to_be_visible()
def input_csv(p,data):
    p.locator('#berkas').set_input_files(dict(name='percobaan.csv',mimeType='text/csv',buffer=data))
    act(p,'Impor ke B')
def dl(p,nama):
    with p.expect_download() as info: act(p,nama)
    return Path(info.value.path()).read_bytes()
def capture(p,nama):
    p.evaluate("document.getElementById('pesan').textContent=''")
    p.screenshot(path=str(bukti/nama),full_page=True,animations='disabled')
proc=subprocess.Popen(['node',str(root/'tests/server-lokal.mjs')],stdout=subprocess.PIPE,text=True)
try:
    cfg=json.loads(proc.stdout.readline())
    url=cfg['url']; path=url+'/rest/v1/rpc/'
    with sync_playwright() as pw:
        exe=os.environ.get('PIK_CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
        br=pw.chromium.launch(executable_path=exe,args=['--no-sandbox'])
        C=lambda w,h:br.new_context(viewport=dict(width=w,height=h),accept_downloads=True)
        c1,c2,ca=C(390,844),C(390,844),C(1360,900)
        p1,p2,pa=c1.new_page(),c2.new_page(),ca.new_page()
        pa.on('dialog',lambda d:d.accept())
        pa.goto(url+'/#admin');pa.locator('#email').fill(cfg['email']);pa.locator('#sandi').fill(cfg['password']);act(pa,'Masuk')
        cek(pa,'Meja kendali');p1.goto(url);p2.goto(url);cek(p1,'Menunggu admin membuka pengajuan.')
        def token(p,role='warga'):
            return p.evaluate("""([base,r])=>JSON.parse((r==='admin'?sessionStorage:localStorage).getItem('ranuwangi:'+base+':'+r)).access_token""",[url,role])
        t1,t2,ta=token(p1),token(p2),token(pa,'admin')
        def rpc(n,arg={},t=ta): return http(path+n,arg,t)
        def av(): return rpc('pik_admin_view')[1]
        def mg(aksi,arg={},rev=None,t=ta): return rpc('pik_manage',dict(p_aksi=aksi,p_arg=arg,p_revisi=av()['revisi'] if rev is None else rev),t)
        def submit(t,k=None,run=None):
            import uuid
            return rpc('pik_submit',dict(p_jenis='Domisili',p_kunci=k or str(uuid.uuid4()),p_putaran=run or av()['putaran']),t)
        assert submit(t1)[0]==400 and mg('buka',t=t1)[0]==400 and rpc('pik_admin_view',t=t2)[0]==400
        lulus('L01','Tiga sesi independen. Warga mencoba membuka loket tertutup.','Server menolak pengajuan dan operasi khusus admin.','Pengajuan, buka sesi, dan baca panel ditolak pada server uji.')
        act(pa,'Buka pengajuan');act(p1,'Cek ulang');act(p1,'Ajukan surat');cek(p1,'RW-00000001')
        p1.reload();cek(p1,'RW-00000001');act(pa,'Muat ulang');cek(pa,'RW-00000001')
        act(p2,'Cek ulang');act(p2,'Ajukan surat');cek(p2,'RW-00000002');assert 'RW-00000001' not in p2.locator('main').inner_text()
        assert [r['nomor'] for r in rpc('pik_view',t=t2)[1]['surat']]==['RW-00000002']
        assert [r['nomor'] for r in rpc('pik_view',t=t1)[1]['surat']]==['RW-00000001']
        lulus('L02','Warga 1 dan 2 mengajukan surat dari konteks berbeda.','Masing-masing hanya melihat surat sendiri.','Nomor 01 kembali setelah refresh dan muncul di admin. Warga 2 hanya mendapat nomor 02.')
        act(pa,'Muat ulang')
        pa.locator('.receipt').filter(has_text='RW-00000001').get_by_role('button',name='Proses').click()
        act(p1,'Cek ulang');cek(p1,'Diproses')
        act(pa,'Tutup pengajuan');assert submit(t1)[0]==400;act(p1,'Cek ulang');cek(p1,'RW-00000001')
        lulus('L03','Admin memproses surat 01, lalu menutup penerimaan.','Warga melihat perubahan dan tetap dapat membaca.','Warga membaca Diproses. Kiriman baru ditolak setelah loket ditutup.')
        act(pa,'Mulai migrasi');cek(pa,'Pindahkan data ke B')
        pa.get_by_text('Periksa cadangan A',exact=False).click()
        snap=json.loads(dl(pa,'Unduh cadangan JSON'))
        original=dl(pa,'Unduh CSV asli');bad=dl(pa,'Unduh CSV beda status')
        assert len(snap['surat'])==2 and list(csv.DictReader(io.StringIO(original.decode())).fieldnames)==['nomor','jenis','status','dibuat_utc']
        assert json.dumps(snap['surat']) and t1.encode() not in original
        pa.get_by_text('Periksa cadangan A',exact=False).click()
        (bukti/'surat-A.csv').write_bytes(original);(bukti/'uji-beda-status.csv').write_bytes(bad);(bukti/'cadangan-A.json').write_text(json.dumps(snap,ensure_ascii=False,indent=2))
        lulus('L04','Buka cadangan, unduh JSON dan dua CSV dari UI.','Cadangan dapat dibaca dan ekspor hanya memuat empat kolom bisnis.','Cadangan dua surat dapat diurai. CSV asli berisi dua surat dan empat judul sesuai kamus.','cadangan-A.json, surat-A.csv')
        input_csv(pa,bad);cek(pa,'Peralihan ditahan.');pa.reload();cek(pa,'Peralihan ditahan.')
        assert len(av()['beda'])==1 and av()['beda'][0]['kolom']=='status' and av()['jumlah_a']==av()['jumlah_b']==2
        assert not pa.get_by_role('button',name='Alihkan layanan ke B').is_enabled()
        assert mg('alihkan')[0]==400 and mg('proses',{'nomor':'RW-00000002'})[0]==400 and submit(t2)[0]==400
        act(p1,'Cek ulang');cek(p1,'RW-00000001');cek(p1,'Diproses');cek(p1,'Sumber layanan · Sistem A')
        capture(pa,'01-selisih-admin.png');capture(p1,'02-warga-saat-jeda.png')
        assert p1.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
        diff=av()['beda'][0]
        lulus('L05','Impor salinan beda status, refresh, coba alihkan dan tulis.','Jumlah sama, beda status menahan peralihan. Baca A tetap tersedia.',f"A = B = 2 baris. {diff['nomor']}, status A {diff['a']}, B {diff['b']}. Peralihan, kirim, dan perubahan status ditolak.",'01-selisih-admin.png, 02-warga-saat-jeda.png')
        for code,label,data in [('L06','hilang',ubah(original,lambda r:r[1:])),('L07','tambahan',ubah(original,lambda r:r+[dict(r[0],nomor='RW-99999999')])),('L08','duplikat',ubah(original,lambda r:r+[r[0]]))]:
            input_csv(pa,data);cek(pa,label);assert mg('alihkan')[0]==400;lulus(code,'Impor CSV dengan nomor '+label+'.','Tampilkan nomor dan temuan. Tahan peralihan.',f"{av()['beda'][0]['nomor']} ditandai {label}. Peralihan ditolak.")
        before=av()
        input_csv(pa,b'nomor,tidak-sah\n1,2');expect(pa.locator('#pesan')).to_contain_text('kolom CSV keliru')
        assert mg('impor',{'surat':[{'nomor':'rusak'}]})[0]==400 and av()==before
        lulus('L09','Pilih CSV rusak dan kirim baris tak sah ke server uji.','Impor gagal tanpa mengubah A atau kandidat terakhir.','Header salah ditolak di browser. Isi tak sah ditolak server dan seluruh keadaan sama.')
        input_csv(pa,original);cek(pa,'Seluruh data cocok.');input_csv(pa,original);cek(pa,'Seluruh data cocok.')
        assert av()['jumlah_b']==2 and not av()['beda'];capture(pa,'03-siap-alih.png')
        rev=av()['revisi']
        with ThreadPoolExecutor(2) as ex: ret=list(ex.map(lambda _:mg('alihkan',rev=rev),range(2)))
        assert sorted(x[0] for x in ret)==[200,400];pa.reload();cek(pa,'Sistem B');assert av()['fase']=='tertutup'
        lulus('L10','Impor benar dua kali. Kirim dua permintaan alih pada revisi yang sama.','Jumlah stabil. Hanya satu peralihan berlaku.','B tetap dua baris. Satu permintaan berhasil, satu ditolak. Panel sesudah refresh menunjukkan B tertutup.','03-siap-alih.png, log-uji.json')
        p1.reload();cek(p1,'RW-00000001');cek(p1,'Diproses');cek(p1,'Sumber layanan · Sistem B')
        assert [r['nomor'] for r in rpc('pik_view',t=t2)[1]['surat']]==['RW-00000002']
        act(pa,'Buka pengajuan');act(p1,'Cek ulang');act(p1,'Ajukan surat');cek(p1,'RW-00000003')
        act(pa,'Muat ulang');cek(pa,'RW-00000003');assert av()['jumlah_a']==2 and av()['jumlah_b']==3
        capture(pa,'04-antrean-B.png');capture(p1,'05-warga-di-B.png')
        lulus('L11','Muat ulang warga, buka kembali B, ajukan surat baru.','Nomor lama tetap, pemilik tetap terpisah, surat baru hanya masuk B.','Warga 1 melihat 01/Diproses dan 03/Diterima. Warga 2 hanya melihat 02 sebelum surat baru. A = 2, B = 3.','04-antrean-B.png, 05-warga-di-B.png')
        import uuid
        k=str(uuid.uuid4());run=av()['putaran']
        with ThreadPoolExecutor(2) as ex: reps=list(ex.map(lambda _:submit(t1,k,run),range(2)))
        assert reps[0]==reps[1] and av()['jumlah_b']==4
        lulus('L12','Ulangi permintaan warga dengan kunci percobaan sama.','Satu nomor baru.','Dua respons mengembalikan 04. Jumlah B bertambah satu.')
        pa.get_by_text('Penutupan dan putaran demo',exact=True).click();act(pa,'Akhiri akses warga')
        p1.reload();cek(p1,'Akses pengajuan telah ditutup.');assert rpc('pik_view',t=t2)[1]['surat']==[] and submit(t1)[0]==400 and av()['jumlah_b']==4
        pa.get_by_text('Penutupan dan putaran demo',exact=True).click();act(pa,'Mulai putaran baru');assert av()['jumlah_a']==av()['jumlah_b']==0
        assert submit(t1,run=run)[0]==400
        lulus('L13','Akhiri akses lalu mulai putaran baru.','Akses surat berhenti, admin masih melihat bukti sebelum putaran baru.','Warga menerima daftar kosong, kiriman ditolak. Empat surat B tampak pada admin sebelum reset. Putaran baru kosong dan ID lama ditolak.')
        off=C(1250,900).new_page();off.on('dialog',lambda d:d.accept());off.goto((root/'Loket-Offline.html').as_uri()+'#admin')
        act(off,'Buka pengajuan');off.get_by_role('link',name='Loket warga').click();act(off,'Ajukan surat');cek(off,'RW-00000001')
        act(off,'Warga 1 · Ganti');cek(off,'Belum ada pengajuan dari sesi ini.');act(off,'Warga 2 · Ganti')
        off.get_by_role('link',name='Ruang admin').click();act(off,'Proses');act(off,'Mulai migrasi')
        goodoff=dl(off,'Unduh CSV asli');input_csv(off,dl(off,'Unduh CSV beda status'));cek(off,'Peralihan ditahan.')
        input_csv(off,goodoff);act(off,'Alihkan layanan ke B');act(off,'Buka pengajuan')
        off.get_by_role('link',name='Loket warga').click();off.reload();cek(off,'Diproses');act(off,'Ajukan surat');cek(off,'RW-00000002')
        lulus('O01','Buka HTML melalui file:// dan selesaikan dua peran serta migrasi.','Satu perangkat bisa mempresentasikan seluruh alur.','CSV salah ditahan, CSV asli lolos, tombol alih bekerja. Surat 01 tetap Diproses, surat 02 masuk B.')
        br.close()
finally:
    proc.terminate();proc.wait()
    (bukti/'log-uji.json').write_text(json.dumps(catatan,ensure_ascii=False,indent=2),encoding='utf-8')
