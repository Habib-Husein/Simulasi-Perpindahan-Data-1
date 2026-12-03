-- Instal sekali melalui SQL Editor pada proyek Supabase khusus yang kosong.
-- Jika nama sudah ada, transaksi berhenti agar instalasi lama tidak tertimpa.
begin;
create schema pik;
revoke all on schema pik from public, anon, authenticated;
grant usage on schema pik to authenticated;

create table pik.admin (
  satu boolean primary key default true check (satu),
  uid uuid not null unique references auth.users(id)
);
create table pik.kendali (
  satu boolean primary key default true check (satu),
  putaran uuid not null default gen_random_uuid(),
  sumber text not null default 'A' check (sumber in ('A','B')),
  fase text not null default 'tertutup' check (fase in ('tertutup','terbuka','migrasi','berakhir')),
  revisi bigint not null default 0,
  diimpor boolean not null default false
);
insert into pik.kendali(satu) values(true);
create sequence pik.nomor_seq maxvalue 99999999;
create table pik.pemilik (
  putaran uuid not null, nomor text not null, uid uuid not null,
  permintaan uuid not null, primary key(putaran,nomor), unique (putaran,uid,permintaan)
);
create table pik.a (
  putaran uuid not null, nomor text not null, jenis text not null,
  status text not null, dibuat_utc text not null, primary key(putaran,nomor)
);
-- B sengaja menerima kandidat dengan nomor ganda agar perbedaannya bisa ditunjukkan.
create table pik.b (
  putaran uuid not null, nomor text not null, jenis text not null,
  status text not null, dibuat_utc text not null
);
create index on pik.b(putaran,nomor);
create table pik.cadangan (
  putaran uuid primary key, waktu timestamptz not null default now(),
  surat jsonb not null, pemilik jsonb not null
);

alter table pik.admin enable row level security;
alter table pik.kendali enable row level security;
alter table pik.pemilik enable row level security;
alter table pik.a enable row level security;
alter table pik.b enable row level security;
alter table pik.cadangan enable row level security;
revoke all on all tables in schema pik from public, anon, authenticated;
revoke all on all sequences in schema pik from public, anon, authenticated;
grant select on pik.kendali,pik.pemilik,pik.a,pik.b to authenticated;
create policy lihat_keadaan on pik.kendali for select to authenticated using (auth.uid() is not null);
create policy milik_sesi on pik.pemilik for select to authenticated using (
  uid=(select auth.uid()) and exists(select 1 from pik.kendali k where k.putaran=pemilik.putaran and k.fase<>'berakhir')
);
create policy surat_a_milik_sesi on pik.a for select to authenticated using (
  exists(select 1 from pik.kendali k where k.putaran=a.putaran and k.sumber='A' and k.fase<>'berakhir')
  and exists(select 1 from pik.pemilik p where p.putaran=a.putaran and p.nomor=a.nomor)
);
create policy surat_b_milik_sesi on pik.b for select to authenticated using (
  exists(select 1 from pik.kendali k where k.putaran=b.putaran and k.sumber='B' and k.fase<>'berakhir')
  and exists(select 1 from pik.pemilik p where p.putaran=b.putaran and p.nomor=b.nomor)
);

-- Daftar warga dan sumber layanan dibaca dalam satu snapshot pernyataan SQL.
create function public.pik_view() returns jsonb language sql stable security invoker
set search_path = '' as $$
 select jsonb_build_object('putaran',k.putaran,'sumber',k.sumber,'fase',k.fase,'surat',
   coalesce((select jsonb_agg(to_jsonb(s)-'putaran' order by s.nomor desc) from (
     select * from pik.a where putaran=k.putaran and k.sumber='A'
     union all select * from pik.b where putaran=k.putaran and k.sumber='B'
   ) s),'[]'::jsonb))
 from pik.kendali k where k.satu
$$;

create function pik.wajib_admin() returns void language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
    or not exists(select 1 from pik.admin where uid=auth.uid()) then
   raise exception 'Akses khusus admin.' using errcode='42501';
 end if;
end $$;

create function public.pik_submit(p_jenis text,p_kunci uuid,p_putaran uuid) returns text
language plpgsql security definer set search_path='' as $$
declare k pik.kendali%rowtype; n text; t text;
begin
 if auth.uid() is null then raise exception 'Sesi diperlukan.'; end if;
 select * into strict k from pik.kendali where satu for update;
 if p_putaran is distinct from k.putaran or k.fase='berakhir' then raise exception 'Sesi telah berakhir. Muat ulang loket.'; end if;
 select nomor into n from pik.pemilik where putaran=k.putaran and uid=auth.uid() and permintaan=p_kunci;
 if found then return n; end if;
 if k.fase<>'terbuka' then raise exception 'Pengajuan sedang ditutup.'; end if;
 if p_kunci is null or p_jenis is null or p_jenis not in ('Domisili','Pengantar usaha','Keterangan kegiatan') then raise exception 'Jenis atau permintaan tidak sah.'; end if;
 if (select count(*) from pik.pemilik where putaran=k.putaran)>=500 then raise exception 'Kuota 500 surat untuk putaran ini telah tercapai.'; end if;
 n := 'RW-'||lpad(nextval('pik.nomor_seq')::text,8,'0');
 t := to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"');
 insert into pik.pemilik values(k.putaran,n,auth.uid(),p_kunci);
 if k.sumber='A' then insert into pik.a values(k.putaran,n,p_jenis,'Diterima',t);
 else insert into pik.b values(k.putaran,n,p_jenis,'Diterima',t); end if;
 return n;
end $$;

create function pik.surat(r uuid, sumber_aktif text) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(s)-'putaran' order by nomor desc),'[]'::jsonb) from (
 select * from pik.a where putaran=r and sumber_aktif='A' union all
 select * from pik.b where putaran=r and sumber_aktif='B') s
$$;

create function pik.selisih(r uuid) returns jsonb language sql stable set search_path='' as $$
 with asal as (select * from pik.a where putaran=r),
 calon as (select * from pik.b where putaran=r),
 jumlah as (select nomor,count(*) n from calon group by nomor),
 beda(nomor,kolom,a,b) as (
 select s.nomor,'hilang', 'ada', '—' from asal s where not exists(select 1 from jumlah j where j.nomor=s.nomor)
 union all select j.nomor,'tambahan','—','ada' from jumlah j where not exists(select 1 from asal s where s.nomor=j.nomor)
 union all select j.nomor,'duplikat',case when s.nomor is null then '0' else '1' end,j.n::text
   from jumlah j left join asal s using(nomor) where j.n>1
 union all select s.nomor,v.kolom,v.a,v.b from asal s join calon c using(nomor)
   join jumlah j on j.nomor=s.nomor and j.n=1
   cross join lateral (values ('jenis',s.jenis,c.jenis),('status',s.status,c.status),
                              ('dibuat_utc',s.dibuat_utc,c.dibuat_utc)) v(kolom,a,b) where v.a is distinct from v.b
 )
 select coalesce(jsonb_agg(jsonb_build_object('nomor',nomor,'kolom',kolom,'a',a,'b',b) order by nomor,kolom),'[]'::jsonb) from beda
$$;

create function public.pik_admin_view() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare k pik.kendali%rowtype; salin jsonb;
begin
 perform pik.wajib_admin();
 select * into strict k from pik.kendali where satu;
 select jsonb_build_object('putaran',putaran,'waktu',waktu,'surat',surat) into salin from pik.cadangan where putaran=k.putaran;
 return (to_jsonb(k)-'satu')||jsonb_build_object('surat',pik.surat(k.putaran,k.sumber),'cadangan',salin,
 'jumlah_a',(select count(*) from pik.a where putaran=k.putaran),'jumlah_b',(select count(*) from pik.b where putaran=k.putaran),
 'beda',case when k.diimpor and k.fase='migrasi' then pik.selisih(k.putaran) else '[]'::jsonb end);
end $$;

create function public.pik_manage(p_aksi text,p_revisi bigint,p_arg jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare k pik.kendali%rowtype; item jsonb; valid_waktu text;
begin
 perform pik.wajib_admin();
 -- Semua penulis, termasuk warga, mengunci baris yang sama hingga transaksi selesai.
 select * into strict k from pik.kendali where satu for update;
 if p_revisi is distinct from k.revisi then raise exception 'Keadaan sudah berubah. Muat ulang panel.'; end if;
 if p_aksi='buka' and k.fase='tertutup' then
   update pik.kendali set fase='terbuka' where satu;
 elsif p_aksi='tutup' and k.fase='terbuka' then
   update pik.kendali set fase='tertutup' where satu;
 elsif p_aksi='proses' and k.fase in ('terbuka','tertutup') then
   if k.sumber='A' then update pik.a set status='Diproses' where putaran=k.putaran and nomor=p_arg->>'nomor' and status='Diterima';
   else update pik.b set status='Diproses' where putaran=k.putaran and nomor=p_arg->>'nomor' and status='Diterima'; end if;
   if not found then raise exception 'Surat tidak tersedia untuk diproses.'; end if;
 elsif p_aksi='mulai' and k.sumber='A' and k.fase in ('terbuka','tertutup') then
   if not exists(select 1 from pik.a where putaran=k.putaran) then raise exception 'Ajukan minimal satu surat untuk percobaan.'; end if;
   insert into pik.cadangan(putaran,surat,pemilik) select k.putaran,pik.surat(k.putaran,'A'),
      coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from pik.pemilik p where p.putaran=k.putaran;
   update pik.kendali set fase='migrasi',diimpor=false where satu;
 elsif p_aksi='impor' and k.fase='migrasi' then
   if jsonb_typeof(p_arg->'surat') is distinct from 'array' then raise exception 'Daftar surat diperlukan.'; end if;
   if jsonb_array_length(p_arg->'surat')>600 then raise exception 'Batas impor 600 baris.'; end if;
   delete from pik.b where putaran=k.putaran;
   for item in select value from jsonb_array_elements(p_arg->'surat') loop
     if jsonb_typeof(item)<>'object' then raise exception 'Bentuk baris tidak sah.'; end if;
     if not (item ?& array['nomor','jenis','status','dibuat_utc']) or (item-array['nomor','jenis','status','dibuat_utc'])<>'{}'::jsonb
       or coalesce(item->>'nomor','') !~ '^RW-[0-9]{8}$'
       or coalesce(item->>'jenis','') not in ('Domisili','Pengantar usaha','Keterangan kegiatan')
       or coalesce(item->>'status','') not in ('Diterima','Diproses')
       or coalesce(item->>'dibuat_utc','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'
       then raise exception 'Nilai atau kolom CSV tidak sah.'; end if;
     valid_waktu:=to_char((item->>'dibuat_utc')::timestamptz at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"');
     if valid_waktu <> item->>'dibuat_utc' then raise exception 'Tanggal CSV tidak sah.'; end if;
     insert into pik.b values(k.putaran,item->>'nomor',item->>'jenis',item->>'status',item->>'dibuat_utc');
   end loop;
   update pik.kendali set diimpor=true where satu;
 elsif p_aksi='alihkan' and k.fase='migrasi' and k.diimpor then
   if pik.selisih(k.putaran)<>'[]'::jsonb then raise exception 'Peralihan ditahan karena data berbeda.'; end if;
   update pik.kendali set sumber='B',fase='tertutup' where satu;
 elsif p_aksi='akhiri' and k.fase<>'berakhir' then
   update pik.kendali set fase='berakhir' where satu;
 elsif p_aksi='ulang' and k.fase='berakhir' then
   update pik.kendali set putaran=gen_random_uuid(),fase='tertutup',sumber='A',diimpor=false where satu;
 else raise exception 'Tindakan tidak tersedia pada tahap ini.'; end if;
 update pik.kendali set revisi=revisi+1 where satu;
end $$;

revoke all on all functions in schema pik from public, anon, authenticated;
revoke all on function public.pik_view(), public.pik_admin_view(), public.pik_submit(text,uuid,uuid),
 public.pik_manage(text,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.pik_view(), public.pik_admin_view(), public.pik_submit(text,uuid,uuid),
 public.pik_manage(text,bigint,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
