// Kamus yang sama dipakai oleh formulir, pembaca CSV dan simulasi lokal.
globalThis.PIK = {
  kolom: ['nomor','jenis','status','dibuat_utc'],
  jenis: ['Domisili','Pengantar usaha','Keterangan kegiatan'],
  status: ['Diterima','Diproses']
};
PIK.id = () => crypto.randomUUID();
PIK.periksa = function(baris) {
  const k = PIK.kolom;
  if (!baris || Object.keys(baris).length !== k.length || k.some(x => typeof baris[x] !== 'string')
    || !/^RW-[0-9]{8}$/.test(baris.nomor) || !PIK.jenis.includes(baris.jenis)
    || !PIK.status.includes(baris.status) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(baris.dibuat_utc))
    throw Error('Nomor, jenis, status, atau waktu tidak sesuai kamus CSV.');
  const d = new Date(baris.dibuat_utc);
  if (!Number.isFinite(d.getTime()) || d.toISOString().replace('.000Z','Z') !== baris.dibuat_utc)
    throw Error('Tanggal pada CSV tidak sah.');
};
PIK.csv = function(rows) {
  const esc = x => '"' + x.replaceAll('"','""') + '"';
  return [PIK.kolom.join(','), ...rows.map(r=>PIK.kolom.map(k=>esc(r[k])).join(','))].join('\r\n')+'\r\n';
};
PIK.bacaCSV = function(teks) {
  if (teks.length > 200000) throw Error('Berkas melampaui 200 KB.');
  const lines = teks.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
  if (lines.length > 601) throw Error('Batas impor 600 baris.');
  // Nilai pada kamus ini satu baris. Koma dan tanda kutip mengikuti aturan CSV.
  const pecah = line => {
    if (!/^(?:"(?:[^"]|"")*"|[^",\r\n]*)(?:,(?:"(?:[^"]|"")*"|[^",\r\n]*))*$/.test(line))
      throw Error('Tanda kutip pada CSV tidak berpasangan.');
    return Array.from((line+',').matchAll(/("(?:[^"]|"")*"|[^",]*),/g), m =>
      m[1].startsWith('"') ? m[1].slice(1,-1).replaceAll('""','"') : m[1]);
  };
  if (JSON.stringify(pecah(lines.shift()))!==JSON.stringify(PIK.kolom)) throw Error('Judul atau urutan kolom CSV keliru.');
  return lines.map((line,i)=>{
    try {
      const nilai = pecah(line);
      if (nilai.length!==4) throw Error('Diperlukan empat kolom.');
      const r = Object.fromEntries(PIK.kolom.map((k,j)=>[k,nilai[j]]));
      PIK.periksa(r); return r;
    } catch(err) { throw Error('Baris '+(i+2)+'. '+err.message); }
  });
};
