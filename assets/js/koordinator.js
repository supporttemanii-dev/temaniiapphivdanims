/* Temanii — Portal Koordinator Program & Admin (Dinkes / pengelola PPCP)
   Dasbor dan laporan berisi indikator NAVIGASI & OPERASIONAL Temanii — bukan angka resmi program.
   Angka kasus, ART, dan viral load resmi tetap dari SIHA. */
(function () {
  'use strict';
  var T = window.TM, Staff = window.Staff, $ = T.$, esc = T.esc, lab = T.lab, L = T.L;
  var api = Staff.api;
  var S = { sector: 'all', from: '', to: '', month: T.todayStr().slice(0, 7), report: null, facMeta: null, users: null };

  var nav = [{ id: 'dasbor', label: 'Dasbor navigasi' }, { id: 'laporan', label: 'Indikator operasional' }, { id: 'mitra', label: 'Mitra jejaring' },
    { id: 'pengguna', label: 'Pengguna staf' }, { id: 'audit', label: 'Audit log' }, { id: 'moderasi', label: 'Moderasi sebaya' }];
  Staff.boot(['koordinator', 'admin'], 'Koordinator & Admin', nav, function (id, c) {
    if (id === 'pengguna' && Staff.me.role !== 'admin') { c.innerHTML = Staff.head('Pengguna staf') + Staff.empty('Khusus admin', 'Hanya admin yang dapat mengelola pengguna.'); return; }
    ({ dasbor: viewDash, laporan: viewReport, mitra: viewFacilities, pengguna: viewUsers, audit: viewAudit, moderasi: Staff.modView })[id](c);
  });

  function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : '—'; }
  function fmtN(n) { return n === null || n === undefined || n === '' ? '—' : (typeof n === 'number' ? n.toLocaleString('id-ID') : esc(n)); }
  function stat(label, n, note, tone) { return '<div class="card stat stack-sm ' + (tone || '') + '"><div class="l">' + esc(label) + '</div><div class="n">' + n + '</div>' + (note ? '<div class="tiny muted">' + note + '</div>' : '') + '</div>'; }
  function funnel(rows) {
    var max = Math.max.apply(null, rows.map(function (x) { return x.n; }).concat([1]));
    var worst = -1, wr = 2;
    rows.forEach(function (x, i) { if (i && rows[i - 1].n) { var r = x.n / rows[i - 1].n; if (r < wr) { wr = r; worst = i; } } });
    return rows.map(function (x, i) {
      return '<div class="stack-sm"><div class="row between small"><span class="strong">' + esc(x.label) + '</span><span class="num"><b>' + fmtN(x.n) + '</b>' + (i ? ' <span class="muted">· ' + pct(x.n, rows[i - 1].n) + '</span>' : '') + '</span></div>' +
        '<div class="bar"><i class="' + (i === worst && wr < 0.9 ? 'warn' : '') + '" style="width:' + Math.max(1.5, x.n / max * 100).toFixed(1) + '%"></i></div></div>';
    }).join('');
  }
  function cap(s) { return { publik: 'Publik', swasta: 'Swasta', komunitas: 'Komunitas', klien: 'Permintaan klien', lainnya: 'Lainnya' }[s] || s; }

  /* ---------------- dasbor navigasi ---------------- */
  function viewDash(c) {
    api('dash.summary', { sector: S.sector, from: S.from, to: S.to }).then(function (d) {
      S.from = d.period.from; S.to = d.period.to;
      var k = d.kpis;
      c.innerHTML = Staff.head('Dasbor navigasi PPCP', 'Periode ' + T.fmtDate(d.period.from) + ' – ' + T.fmtDate(d.period.to),
        '<form class="row-wrap" data-form="period"><input class="input" style="width:165px" type="date" name="from" value="' + esc(d.period.from) + '" aria-label="Dari"><input class="input" style="width:165px" type="date" name="to" value="' + esc(d.period.to) + '" aria-label="Sampai"><button class="btn light" type="submit">Terapkan</button></form>') +
        '<div class="notice">' + T.ICON.lock + '<span><b>Bukan angka resmi program.</b> Dasbor ini mengukur navigasi dan retensi yang terjadi lewat Temanii. Angka kasus, ART, dan viral load resmi tetap dari SIHA. Selisih keduanya bisa menunjukkan klien yang hilang di antara layanan.</span></div>' +
        '<div class="chips">' + [['all', 'Semua sektor'], ['publik', 'Publik'], ['swasta', 'Swasta'], ['komunitas', 'Komunitas']].map(function (s) { return '<button class="chip ' + (S.sector === s[0] ? 'on' : '') + '" data-act="sector" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
        '<div class="kpis">' +
        stat('Dijangkau komunitas', fmtN(k.dijangkau), k.kegiatan_penjangkauan + ' kegiatan') +
        stat('Rujukan sampai tujuan', k.rujukan_datang + '<span class="muted" style="font-size:16px"> / ' + k.rujukan + '</span>', pct(k.rujukan_datang, k.rujukan) + ' · median ' + (k.median_hari_rujukan === null ? '—' : k.median_hari_rujukan + ' hari')) +
        stat('Sinyal LTFU terbuka', fmtN(k.sinyal_ltfu), k.ltfu + ' sudah > 28 hari', k.sinyal_ltfu ? 'warn' : '') +
        stat('Dilacak → kembali', k.kembali + '<span class="muted" style="font-size:16px"> / ' + k.dilacak + '</span>', 'klien yang ditindaklanjuti pendamping') +
        stat('Layanan ramah stigma', k.ramah_stigma === null ? '—' : k.ramah_stigma + '%', k.ulasan + ' ulasan · nilai ' + (k.rating === null ? '—' : k.rating) + '/5') + '</div>' +
        '<div class="cols"><div class="col-main"><div class="card stack"><div class="sec-h"><h2>Alur navigasi</h2><span class="tag muted">' + ({ all: 'Semua sektor', publik: 'Publik', swasta: 'Swasta', komunitas: 'Komunitas' })[S.sector] + '</span></div>' + funnel(d.cascade) +
        '<div class="row-wrap" style="margin-top:4px"><span class="tag info">Pencegahan ' + k.jalur_pencegahan + '</span><span class="tag warn">Perlu konfirmasi ' + k.jalur_konfirmasi + '</span><span class="tag ok">Mulai terapi ' + k.jalur_mulai_terapi + '</span></div></div>' +
        '<div class="card stack"><h2>Retensi terapi (tanda di Temanii)</h2>' + funnel(d.care) + '<p class="tiny muted">"Masih terhubung" = tanggal kunjungan/ambil obat berikutnya belum lewat lebih dari 28 hari.</p></div></div>' +
        '<div class="col-side"><div class="card warn stack-sm"><h2>Hambatan</h2>' + (d.bottlenecks.length ? d.bottlenecks.map(function (b) { return '<div style="padding:6px 0;border-bottom:1px solid var(--warn-line)"><b class="small">' + esc(b.title) + '</b><p class="small">' + esc(b.detail) + '</p></div>'; }).join('') : '<p class="small">Tidak ada hambatan menonjol pada periode ini.</p>') + '</div>' +
        '<div class="card stack-sm"><h2>Sinyal retensi terbuka</h2>' + (d.signals.length ? d.signals.map(function (s) { return '<div class="kv"><span>' + esc(s.label) + '</span><b>' + s.n + '</b></div>'; }).join('') : '<p class="small muted">Tidak ada.</p>') +
        (k.moderasi_menunggu ? '<p class="small warn-text" style="margin-top:6px">' + k.moderasi_menunggu + ' tulisan sebaya menunggu moderasi.</p>' : '') + '</div></div></div>' +
        '<div class="card"><h2>Alur rujukan lintas sektor</h2><div class="table-wrap" style="margin-top:10px"><table class="tbl rwd"><thead><tr><th scope="col" style="width:40%">Alur</th><th scope="col" class="r" style="width:15%">Rujukan</th><th scope="col" class="r" style="width:15%">Sampai</th><th scope="col" class="r" style="width:15%">Tingkat</th><th scope="col" class="r" style="width:15%">Median hari</th></tr></thead><tbody>' +
        (d.referrals.length ? d.referrals.map(function (r) { return '<tr><th scope="row">' + esc(cap(r.from)) + ' → ' + esc(cap(r.to)) + '</th><td data-label="Rujukan" class="r">' + r.total + '</td><td data-label="Sampai" class="r">' + r.datang + '</td><td data-label="Tingkat" class="r">' + pct(r.datang, r.total) + '</td><td data-label="Median hari" class="r">' + (r.median_hari === null ? '—' : r.median_hari) + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="muted">Belum ada rujukan pada periode.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="card"><h2>Kinerja per fasyankes</h2><div class="table-wrap" style="margin-top:10px"><table class="tbl rwd"><thead><tr><th scope="col" style="width:24%">Fasyankes</th><th scope="col" style="width:10%">Sektor</th><th scope="col" class="r" style="width:10%">Jadwal</th><th scope="col" class="r" style="width:10%">Hadir</th><th scope="col" class="r" style="width:10%">Terlewat</th><th scope="col" class="r" style="width:12%">Rujukan sampai</th><th scope="col" class="r" style="width:10%">Median hari</th><th scope="col" style="width:14%">Ramah stigma</th></tr></thead><tbody>' +
        (d.facilities.length ? d.facilities.map(function (f) {
          return '<tr><th scope="row">' + esc(f.nama) + (f.verified ? '' : ' <span class="tag warn">belum verifikasi</span>') + '</th><td data-label="Sektor">' + lab('sektor', f.sektor) + '</td><td data-label="Jadwal" class="r">' + f.jadwal + '</td><td data-label="Hadir" class="r">' + f.hadir + '</td><td data-label="Terlewat" class="r ' + (f.jadwal && f.terlewat / f.jadwal > 0.25 ? 'warn-text' : '') + '">' + f.terlewat + '</td>' +
            '<td data-label="Rujukan sampai" class="r">' + f.rujukan_datang + ' / ' + f.rujukan_masuk + '</td><td data-label="Median hari" class="r">' + (f.median_hari === null ? '—' : f.median_hari) + '</td><td data-label="Ramah stigma">' + (f.ramah_stigma === null ? '—' : f.ramah_stigma + '% (' + f.ulasan + ')') + '</td></tr>';
        }).join('') : '<tr><td colspan="8" class="muted">Belum ada fasyankes.</td></tr>') + '</tbody></table></div></div>';
    }, T.err);
  }

  /* ---------------- indikator operasional ---------------- */
  var IND = {
    jadwal_dipesan: 'Jadwal dipesan', jadwal_hadir: 'Jadwal hadir', jadwal_terlewat: 'Jadwal terlewat', kunjungan_dipindai: 'Kunjungan dipindai (QR)',
    rujukan_masuk: 'Rujukan masuk', rujukan_datang: 'Rujukan sampai (klien datang)', median_hari_rujukan_ke_kunjungan: 'Median hari rujukan → kunjungan', rujukan_keluar: 'Rujukan keluar',
    jalur_pencegahan: 'Jalur pencegahan', jalur_perlu_konfirmasi: 'Jalur perlu konfirmasi', jalur_mulai_terapi: 'Jalur mulai terapi',
    ulasan: 'Ulasan klien', ramah_stigma_persen: 'Ramah stigma (%)',
    dijangkau: 'Dijangkau komunitas', kegiatan_penjangkauan: 'Kegiatan penjangkauan', klien_baru_terdaftar: 'Klien baru terdaftar',
    sinyal_ltfu_dibuka: 'Sinyal LTFU dibuka', sinyal_ltfu_ditangani: 'Sinyal LTFU ditangani', klien_dilacak: 'Klien dilacak pendamping', klien_kembali_ke_layanan: 'Klien kembali ke layanan'
  };
  var NO_SUM = ['median_hari_rujukan_ke_kunjungan', 'ramah_stigma_persen'];

  function viewReport(c) {
    c.innerHTML = Staff.head('Indikator operasional', 'Rekap bulanan navigasi, rujukan, retensi, dan layanan ramah stigma. Melengkapi — bukan menggantikan — pelaporan SIHA.') +
      '<form class="card row-wrap" data-form="report"><label class="field" style="width:200px"><span>Bulan</span><input class="input" type="month" name="month" value="' + esc(S.month) + '" required></label>' +
      '<div class="row-wrap" style="align-self:flex-end"><button class="btn light" type="submit">Tampilkan</button><button class="btn primary" type="button" data-act="saveReport">Simpan ke sheet Reports</button><button class="btn light" type="button" data-act="csv">Unduh CSV</button></div></form><div id="rep"></div>';
    loadReport(false);
  }
  function loadReport(save, btn) {
    var box = $('#rep'); if (box && !btn) box.innerHTML = '<div class="skel" style="height:300px"></div>';
    T.busy(btn, api('dash.report', { month: S.month, save: save })).then(function (r) {
      S.report = r;
      if (save) T.toast('Tersimpan di sheet Reports untuk ' + r.month + '.');
      var facs = {}, order = [];
      r.rows.forEach(function (x) { if (x.facility_id === 'JEJARING') return; if (!facs[x.facility_id]) { facs[x.facility_id] = { nama: x.nama, v: {} }; order.push(x.facility_id); } facs[x.facility_id].v[x.indikator] = x.nilai; });
      var inds = Object.keys(IND).filter(function (k) { return r.rows.some(function (x) { return x.indikator === k && x.facility_id !== 'JEJARING'; }); });
      var net = r.rows.filter(function (x) { return x.facility_id === 'JEJARING'; });
      $('#rep').innerHTML = '<div class="kpis">' + net.map(function (x) { return stat(IND[x.indikator] || x.indikator, fmtN(x.nilai)); }).join('') + '</div>' +
        '<div class="card" style="margin-top:16px"><h2>Per fasyankes</h2><div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th scope="col">Indikator</th>' + order.map(function (id) { return '<th scope="col" class="r">' + esc(facs[id].nama) + '</th>'; }).join('') + '<th scope="col" class="r">Jejaring</th></tr></thead><tbody>' +
        inds.map(function (k) {
          var tot = 0, any = false;
          var cells = order.map(function (id) { var v = facs[id].v[k]; if (typeof v === 'number') { tot += v; any = true; } return '<td class="r">' + (v === '' || v === undefined ? '—' : fmtN(v)) + '</td>'; }).join('');
          return '<tr><th scope="row">' + IND[k] + '</th>' + cells + '<td class="r"><b>' + (NO_SUM.indexOf(k) !== -1 || !any ? '—' : fmtN(tot)) + '</b></td></tr>';
        }).join('') + '</tbody></table></div></div>';
    });
  }

  /* ---------------- mitra ---------------- */
  function viewFacilities(c) {
    api('admin.facilities').then(function (m) {
      S.facMeta = m;
      c.innerHTML = Staff.head('Mitra jejaring PPCP', 'Hanya mitra terverifikasi dan aktif yang tampil untuk klien dan bisa menerima rujukan.', '<button class="btn primary" data-act="editFac" data-id="">Tambah mitra</button>') +
        '<div class="card"><div class="table-wrap"><table class="tbl rwd"><thead><tr><th scope="col" style="width:28%">Nama</th><th scope="col" style="width:10%">Sektor</th><th scope="col" style="width:30%">Layanan</th><th scope="col" class="r" style="width:8%">Kuota</th><th scope="col" style="width:14%">Status</th><th scope="col" style="width:10%"><span class="sr-only">Aksi</span></th></tr></thead><tbody>' +
        (m.facilities.length ? m.facilities.map(function (f) {
          return '<tr><th scope="row">' + esc(f.nama) + '<br><span class="tiny muted" style="font-weight:500">' + esc(f.alamat || '') + '</span></th><td data-label="Sektor">' + lab('sektor', f.sektor) + '</td><td data-label="Layanan">' + f.layanan.map(function (l) { return lab('layanan', l); }).join(', ') + '</td><td data-label="Kuota/hari" class="r">' + (f.kuota_harian || '—') + '</td>' +
            '<td data-label="Status">' + (!f.active ? '<span class="tag muted">Nonaktif</span>' : f.verified ? '<span class="tag ok">Terverifikasi</span>' : '<span class="tag warn">Menunggu verifikasi</span>') + '</td><td class="act"><button class="btn sm light" data-act="editFac" data-id="' + esc(f.facility_id) + '">Ubah</button></td></tr>';
        }).join('') : '<tr><td colspan="6" class="muted">Belum ada mitra.</td></tr>') + '</tbody></table></div></div>';
    }, T.err);
  }
  function editFacility(id) {
    var m = S.facMeta, f = m.facilities.filter(function (x) { return x.facility_id === id; })[0] || { layanan: [], active: true, verified: false, sektor: 'publik' };
    T.modal(id ? 'Ubah mitra' : 'Tambah mitra', '<form class="stack" data-form="facility"><input type="hidden" name="facility_id" value="' + esc(id) + '">' +
      '<label class="field"><span>Nama fasyankes</span><input class="input" name="nama" value="' + esc(f.nama || '') + '" required></label>' +
      '<div class="grid-2"><label class="field"><span>Sektor</span><select class="input" name="sektor">' + m.sektor.map(function (s) { return '<option value="' + s + '"' + (f.sektor === s ? ' selected' : '') + '>' + L.sektor[s] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Kuota jadwal/hari</span><input class="input" type="number" min="0" name="kuota_harian" value="' + (f.kuota_harian || 0) + '"><small>0 = tanpa batas</small></label></div>' +
      '<label class="field"><span>Alamat</span><input class="input" name="alamat" value="' + esc(f.alamat || '') + '"></label>' +
      '<label class="field"><span>Kabupaten/kota</span><input class="input" name="kab_kota" value="' + esc(f.kab_kota || '') + '"></label>' +
      '<fieldset class="field" style="border:0;padding:0;margin:0"><span>Layanan</span><div class="opt-grid">' + m.layanan.map(function (l) { return '<label class="check opt" style="padding:10px 12px"><input type="checkbox" name="lay_' + l + '"' + (f.layanan.indexOf(l) !== -1 ? ' checked' : '') + ' style="position:static;opacity:1;pointer-events:auto">' + L.layanan[l] + '</label>'; }).join('') + '</div></fieldset>' +
      '<label class="field"><span>Jam layanan</span><input class="input" name="jam" value="' + esc(f.jam || '') + '" placeholder="Senin–Jumat 08.00–14.00"></label>' +
      '<label class="field"><span>Kontak publik (opsional)</span><input class="input" name="kontak" value="' + esc(f.kontak || '') + '"></label>' +
      '<label class="check"><input type="checkbox" name="verified"' + (f.verified ? ' checked' : '') + '> Terverifikasi (dokumen kemitraan lengkap)</label>' +
      '<label class="check"><input type="checkbox" name="active"' + (f.active !== false ? ' checked' : '') + '> Aktif</label>' +
      '<button class="btn primary" type="submit">Simpan</button></form>', { noFocus: true, wide: true });
  }

  /* ---------------- pengguna ---------------- */
  function viewUsers(c) {
    Promise.all([api('admin.users'), api('admin.facilities')]).then(function (r) {
      S.users = r[0]; S.facMeta = r[1];
      c.innerHTML = Staff.head('Pengguna staf', 'Kata sandi sementara hanya tampil sekali. Serahkan langsung; pengguna wajib menggantinya saat masuk pertama.', '<button class="btn primary" data-act="editUser" data-id="">Tambah pengguna</button>') +
        '<div class="card"><div class="table-wrap"><table class="tbl rwd"><thead><tr><th scope="col" style="width:24%">Nama</th><th scope="col" style="width:24%">Email</th><th scope="col" style="width:13%">Peran</th><th scope="col" style="width:17%">Fasyankes</th><th scope="col" style="width:10%">Status</th><th scope="col" style="width:12%"><span class="sr-only">Aksi</span></th></tr></thead><tbody>' +
        S.users.map(function (u) {
          return '<tr><th scope="row">' + esc(u.nama) + '<br><span class="tiny muted" style="font-weight:500">Masuk terakhir: ' + (u.last_login ? T.fmtDateTime(u.last_login) : '—') + '</span></th><td data-label="Email">' + esc(u.email) + '</td><td data-label="Peran">' + lab('role', u.role) + '</td><td data-label="Fasyankes">' + esc(u.facility || '—') + '</td>' +
            '<td data-label="Status">' + (u.active ? (u.locked ? '<span class="tag warn">Terkunci</span>' : '<span class="tag ok">Aktif</span>') : '<span class="tag muted">Nonaktif</span>') + '</td>' +
            '<td class="act"><div class="row-wrap"><button class="btn sm light" data-act="editUser" data-id="' + esc(u.user_id) + '">Ubah</button><button class="btn sm ghost" data-act="resetUser" data-id="' + esc(u.user_id) + '">Reset sandi</button></div></td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }, T.err);
  }
  function editUser(id) {
    var u = S.users.filter(function (x) { return x.user_id === id; })[0] || { role: 'nakes', active: true };
    T.modal(id ? 'Ubah pengguna' : 'Tambah pengguna', '<form class="stack" data-form="user"><input type="hidden" name="user_id" value="' + esc(id) + '">' +
      '<label class="field"><span>Nama</span><input class="input" name="nama" value="' + esc(u.nama || '') + '" required></label>' +
      (id ? '<div class="kv"><span>Email</span><b>' + esc(u.email) + '</b></div>' : '<label class="field"><span>Email</span><input class="input" type="email" name="email" required></label>') +
      '<div class="grid-2"><label class="field"><span>Peran</span><select class="input" name="role">' + Object.keys(L.role).map(function (r) { return '<option value="' + r + '"' + (u.role === r ? ' selected' : '') + '>' + L.role[r] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Fasyankes</span><select class="input" name="facility_id"><option value="">—</option>' + S.facMeta.facilities.map(function (f) { return '<option value="' + esc(f.facility_id) + '"' + (u.facility_id === f.facility_id ? ' selected' : '') + '>' + esc(f.nama) + '</option>'; }).join('') + '</select><small>Wajib untuk tenaga kesehatan</small></label></div>' +
      (id ? '<label class="check"><input type="checkbox" name="active"' + (u.active ? ' checked' : '') + '> Aktif</label>' : '') +
      '<button class="btn primary" type="submit">Simpan</button><div id="pwbox"></div></form>', { noFocus: true });
  }
  function showTempPw(pw, where) {
    var html = '<div class="card warn stack-sm"><span class="eyebrow">Kata sandi sementara</span><div class="code-big" style="font-size:20px">' + esc(pw) + '</div><p class="tiny">Hanya tampil sekali. Serahkan secara langsung, jangan lewat pesan.</p></div>';
    if (where) where.innerHTML = html; else T.modal('Kata sandi sementara', html, { noFocus: true });
  }

  /* ---------------- audit ---------------- */
  function viewAudit(c, q) {
    api('admin.audit', { q: q || '' }).then(function (l) {
      c.innerHTML = Staff.head('Audit log', '300 aktivitas terbaru. Telusuri siapa membuka atau mengubah data klien.') +
        '<form class="row" data-form="audit"><input class="input grow" name="q" value="' + esc(q || '') + '" placeholder="Cari aksi, ID klien, atau nama staf" aria-label="Cari"><button class="btn light" type="submit">Cari</button></form>' +
        '<div class="card"><div class="table-wrap"><table class="tbl rwd"><thead><tr><th scope="col" style="width:17%">Waktu</th><th scope="col" style="width:23%">Pelaku</th><th scope="col" style="width:17%">Aksi</th><th scope="col" style="width:15%">Klien</th><th scope="col" style="width:28%">Detail</th></tr></thead><tbody>' +
        (l.length ? l.map(function (r) { return '<tr><th scope="row" style="font-weight:500">' + T.fmtDateTime(r.at) + '</th><td data-label="Pelaku">' + esc(r.actor) + '</td><td data-label="Aksi"><span class="tag muted">' + esc(r.action) + '</span></td><td data-label="Klien" class="num">' + esc(r.client_id || '—') + '</td><td data-label="Detail" class="small">' + esc(r.detail || '—') + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="muted">Tidak ada data.</td></tr>') +
        '</tbody></table></div></div>';
    }, T.err);
  }

  Staff.bind({
    sector: function (el) { S.sector = el.dataset.s; Staff.go('dasbor'); },
    saveReport: function (el) { loadReport(true, el); },
    csv: function () {
      if (!S.report) return;
      var rows = [['periode', 'facility_id', 'fasyankes', 'sektor', 'indikator', 'nilai']].concat(S.report.rows.map(function (r) { return [r.period, r.facility_id, r.nama, r.sektor, r.indikator, r.nilai]; }));
      var csv = rows.map(function (r) { return r.map(function (v) { v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
      a.download = 'temanii-indikator-operasional-' + S.report.month + '.csv';
      document.body.appendChild(a); a.click(); a.remove();
    },
    editFac: function (el) { editFacility(el.dataset.id); },
    editUser: function (el) { editUser(el.dataset.id); },
    resetUser: function (el) {
      if (!window.confirm('Reset kata sandi pengguna ini? Sesi aktifnya akan diakhiri.')) return;
      T.busy(el, api('admin.userReset', { user_id: el.dataset.id })).then(function (r) { showTempPw(r.temp_password); });
    }
  }, {
    period: function (f, d) { S.from = d.from; S.to = d.to; Staff.go('dasbor'); },
    report: function (f, d, btn) { S.month = d.month; loadReport(false, btn); },
    facility: function (f, d, btn) {
      var lay = S.facMeta.layanan.filter(function (l) { return d['lay_' + l]; });
      T.busy(btn, api('admin.facilitySave', { facility_id: d.facility_id, nama: d.nama, sektor: d.sektor, alamat: d.alamat, kab_kota: d.kab_kota, layanan: lay, jam: d.jam, kontak: d.kontak, kuota_harian: d.kuota_harian, verified: d.verified, active: d.active }))
        .then(function () { T.closeModal(f); T.toast('Mitra tersimpan.'); Staff.go('mitra'); });
    },
    user: function (f, d, btn) {
      var payload = { user_id: d.user_id, nama: d.nama, email: d.email, role: d.role, facility_id: d.facility_id };
      if (d.user_id) payload.active = !!d.active;
      T.busy(btn, api('admin.userSave', payload)).then(function (r) {
        if (r.temp_password) { showTempPw(r.temp_password, $('#pwbox')); btn.disabled = true; }
        else { T.closeModal(f); T.toast('Pengguna diperbarui.'); }
        api('admin.users').then(function (u) { S.users = u; if (Staff.current === 'pengguna' && !r.temp_password) Staff.go('pengguna'); });
      });
    },
    audit: function (f, d) { viewAudit($('#content'), d.q); }
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('.modal-back [data-close]') && Staff.current === 'pengguna') setTimeout(function () { Staff.go('pengguna'); }, 0);
  });
})();
