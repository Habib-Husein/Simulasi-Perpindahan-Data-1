-- SQL Editor pemilik. Buat pengguna email terkonfirmasi dahulu di Authentication > Users.
-- Ganti nilai di bawah dengan User UID akun itu. UUID bukan kata sandi.
do $$
declare calon uuid := '00000000-0000-0000-0000-000000000000'; lama uuid;
begin
 if not exists(select 1 from auth.users where id=calon and email is not null
       and email_confirmed_at is not null and not coalesce(is_anonymous,false)) then
   raise exception 'Pilih UID akun email terkonfirmasi dari proyek khusus ini.';
 end if;
 select uid into lama from pik.admin where satu;
 if lama is not null and lama<>calon then raise exception 'Admin lain sudah terdaftar.'; end if;
 insert into pik.admin(uid) values(calon) on conflict(satu) do nothing;
end $$;
