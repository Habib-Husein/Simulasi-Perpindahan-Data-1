-- SQL Editor pemilik di PROYEK DEMO KHUSUS saat loket pertama masih kosong/tertutup.
-- Semua data uji di-rollback. Nomor dari sequence yang sudah diambil dapat terlewati.
begin;
do $$
begin
 if not exists(select 1 from pik.admin) then raise exception 'Tetapkan admin dahulu.'; end if;
 perform 1 from pik.kendali where satu for update;
 if not exists(select 1 from pik.kendali where fase='tertutup' and sumber='A')
 or exists(select 1 from pik.a a join pik.kendali k using (putaran)) then
   raise exception 'Uji ini khusus putaran kosong sebelum demonstrasi.';
 end if;
end $$;
select set_config('pik.uji_admin',(select uid::text from pik.admin where satu),true);
select set_config('pik.uji_w1',gen_random_uuid()::text,true);
select set_config('pik.uji_w2',gen_random_uuid()::text,true);
select set_config('pik.uji_run',(select putaran::text from pik.kendali),true);
-- Kueri berikut berjalan dengan GRANT/RLS authenticated, seperti peran PostgREST.
set local role authenticated;
do $$
declare admin_claim jsonb:=jsonb_build_object('sub',current_setting('pik.uji_admin'),'role','authenticated','is_anonymous',false);
 w1 jsonb:=jsonb_build_object('sub',current_setting('pik.uji_w1'),'role','authenticated','is_anonymous',true);
 w2 jsonb:=jsonb_build_object('sub',current_setting('pik.uji_w2'),'role','authenticated','is_anonymous',true);
 r uuid:=current_setting('pik.uji_run')::uuid; n text; n2 text; key1 uuid:=gen_random_uuid(); v jsonb; asli jsonb;
begin
 perform set_config('request.jwt.claims',admin_claim::text,true);
 perform public.pik_manage('buka',(public.pik_admin_view()->>'revisi')::bigint);
 perform set_config('request.jwt.claims',w1::text,true);
 n:=public.pik_submit('Domisili',key1,r);
 if public.pik_submit('Domisili',key1,r)<>n then raise exception 'Idempotensi gagal'; end if;
 perform set_config('request.jwt.claims',w2::text,true);
 if (public.pik_view()->'surat') <> '[]'::jsonb or exists(select 1 from pik.a where nomor=n)
 or exists(select 1 from pik.pemilik where nomor=n) then raise exception 'Isolasi warga gagal'; end if;
 begin
   perform public.pik_admin_view();
   raise exception 'Panel dapat dibaca warga';
 exception when insufficient_privilege then null; end;
 begin
   perform public.pik_manage('akhiri',0);
   raise exception 'Warga dapat mengubah kendali';
 exception when insufficient_privilege then null; end;
 begin
   update pik.a set status='Diproses' where nomor=n;
   raise exception 'Warga mendapat hak tulis langsung';
 exception when insufficient_privilege then null; end;
 n2:=public.pik_submit('Pengantar usaha',gen_random_uuid(),r);
 perform set_config('request.jwt.claims',admin_claim::text,true);
 perform public.pik_manage('proses',(public.pik_admin_view()->>'revisi')::bigint,jsonb_build_object('nomor',n));
 perform public.pik_manage('mulai',(public.pik_admin_view()->>'revisi')::bigint);
 v:=public.pik_admin_view(); asli:=v->'cadangan'->'surat';
 if jsonb_array_length(asli)<>2 then raise exception 'Cadangan tidak lengkap'; end if;
 perform public.pik_manage('impor',(v->>'revisi')::bigint,jsonb_build_object('surat',
   jsonb_set(asli,'{0,status}',to_jsonb(case when asli->0->>'status'='Diterima' then 'Diproses'::text else 'Diterima'::text end))));
 v:=public.pik_admin_view();
 if v->'beda'->0->>'kolom' is distinct from 'status' then raise exception 'Selisih status tidak terdeteksi'; end if;
 begin
   perform public.pik_manage('alihkan',(v->>'revisi')::bigint);
   raise exception 'Peralihan salah lolos' using errcode='check_violation';
 exception when raise_exception then if sqlerrm <> 'Peralihan ditahan karena data berbeda.' then raise; end if; end;
 perform set_config('request.jwt.claims',w1::text,true);
 if public.pik_view()->'surat'->0->>'status' is distinct from 'Diproses' or exists(select 1 from pik.b) then raise exception 'Bacaan pada masa jeda keliru'; end if;
 begin
   perform public.pik_submit('Domisili',gen_random_uuid(),r);
   raise exception 'Pengajuan saat migrasi lolos' using errcode='check_violation';
 exception when raise_exception then if sqlerrm <> 'Pengajuan sedang ditutup.' then raise; end if; end;
 perform set_config('request.jwt.claims',admin_claim::text,true);
 perform public.pik_manage('impor',(v->>'revisi')::bigint,jsonb_build_object('surat',asli));
 perform public.pik_manage('impor',(public.pik_admin_view()->>'revisi')::bigint,jsonb_build_object('surat',asli));
 perform public.pik_manage('alihkan',(public.pik_admin_view()->>'revisi')::bigint);
 perform set_config('request.jwt.claims',w1::text,true);
 if exists(select 1 from pik.a) or (select count(*) from pik.b)<>1
 or public.pik_view()->'surat'->0->>'nomor' is distinct from n then raise exception 'Sumber atau kepemilikan sesudah alih keliru'; end if;
 perform set_config('request.jwt.claims',admin_claim::text,true);
 perform public.pik_manage('buka',(public.pik_admin_view()->>'revisi')::bigint);
 perform set_config('request.jwt.claims',w2::text,true);
 perform public.pik_submit('Domisili',gen_random_uuid(),r);
 if (select count(*) from pik.b)<>2 then raise exception 'Surat baru di B tidak terlihat oleh pemilik'; end if;
 perform set_config('request.jwt.claims',admin_claim::text,true);
 perform public.pik_manage('akhiri',(public.pik_admin_view()->>'revisi')::bigint);
 perform set_config('request.jwt.claims',w1::text,true);
 if (public.pik_view()->'surat') <> '[]'::jsonb or exists(select 1 from pik.b) then raise exception 'Akses masih terbuka'; end if;
end $$;
select 'LULUS · pembatasan database, migrasi dan penutupan' as hasil;
rollback;
