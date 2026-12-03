globalThis.API = (function(){
  const key='pik-ranuwangi-offline-v1';
  function baca(){return JSON.parse(localStorage.getItem(key)||'null')||Model.baru();}
  return {offline:true,adaAdmin:()=>true,masuk:async()=>{},keluar:async()=>{},
    async rpc(n,arg={},role='warga'){
      const s=baca(),user='latihan-'+(sessionStorage.getItem(key+'-warga')||'1'); let hasil;
      if(n==='pik_view') hasil=Model.lihat(s,user,false);
      else if(role==='admin' && n==='pik_admin_view') hasil=Model.lihat(s,user,true);
      else if(n==='pik_submit') hasil=Model.kirim(s,user,arg);
      else if(role==='admin' && n==='pik_manage') Model.kelola(s,arg);
      else throw Error('Akses khusus admin.');
      localStorage.setItem(key,JSON.stringify(s)); return hasil;
    },
    warga:()=>sessionStorage.getItem(key+'-warga')||'1',
    ganti(i){sessionStorage.setItem(key+'-warga',i);}
  };
})();
