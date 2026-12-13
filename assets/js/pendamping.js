/* Temanii — Portal Pendamping Komunitas (peer navigator / penjangkau) */
(function () {
  'use strict';
  var T = window.TM, Staff = window.Staff, $ = T.$, esc = T.esc, lab = T.lab, L = T.L;
  var api = Staff.api;
  var S = { clients: null, filter: 'semua', meta: null };

  Staff.boot(['pendamping'], 'Portal Pendamping Komunitas', [
    { id: 'klien', label: 'Klien dampingan' }, { id: 'tautkan', label: 'Tautkan / daftarkan' }, { id: 'jangkau', label: 'Penjangkauan' },
    { id: 'konseling', label: 'Konseling' }, { id: 'moderasi', label: 'Moderasi sebaya' }
  ], function (id, c) {
    if (id === 'klien') viewClients(c);
    if (id === 'tautkan') viewLink(c);
    if (id === 'jangkau') viewOutreach(c);
    if (id === 'konseling') Staff.counselView(c);
    if (id === 'moderasi') Staff.modView(c);
  });

  function meta() { return S.meta ? Promise.resolve(S.meta) : api('staff.facilities').then(function (m) { S.meta = m; return m; }); }

  /* ---------------- daftar klien ---------------- */
  function viewClients(c) {
    api('pdp.clients').then(function (list) {
      S.clients = list;
      var risk = list.filter(function (x) { return x.signals.length; }).length;
      Staff.badge('klien', risk);
      var shown = list.filter(function (x) {
        return S.filter === 'semua' || (S.filter === 'ltfu' && x.signals.length) || (S.filter === 'jadwal' && x.next_appt);
      });
      c.innerHTML = Staff.head('Klien dampingan', 'Data yang terlihat mengikuti izin yang diberikan tiap klien kepada pendamping.') +
        '<div class="kpis"><div class="card stat"><div class="n">' + list.length + '</div><div class="l">Klien dampingan</div></div>' +
        '<div class="card stat ' + (risk ? 'warn' : '') + '"><div class="n ' + (risk ? 'warn-text' : '') + '">' + risk + '</div><div class="l">Perlu tindak lanjut</div></div>' +
        '<div class="card stat"><div class="n">' + list.filter(function (x) { return x.next_appt; }).length + '</div><div class="l">Jadwal mendatang</div></div></div>' +
        '<div class="chips">' + [['semua', 'Semua'], ['ltfu', 'Sinyal LTFU'], ['jadwal', 'Ada jadwal']].map(function (f) { return '<button class="chip ' + (S.filter === f[0] ? 'on' : '') + '" data-act="filter" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
        (shown.length ? '<div class="grid-auto">' + shown.map(clientCard).join('') + '</div>' : Staff.empty('Belum ada klien di sini', 'Tautkan klien lewat menu "Tautkan / daftarkan".'));
    }, T.err);
  }

  function clientCard(x) {
    var sig = x.signals.length ? x.signals.map(function (s) { return '<span class="row small warn-text"><span class="dot warn"></span>' + esc(s.label) + ' · sejak ' + T.fmtDate(s.since) + '</span>'; }).join('') : '<span class="row small muted"><span class="dot"></span>Tidak ada sinyal risiko</span>';
    return '<button class="card stack-sm" data-act="open" data-id="' + esc(x.client_id) + '">' +
      '<div class="row" style="width:100%"><b class="grow" style="font-size:15.5px">' + esc(x.alias) + '</b>' + (x.status ? '<span class="tag ' + (x.status === 'dalam_terapi' ? 'ok' : 'muted') + '">' + lab('status', x.status) + '</span>' : '') + '</div>' +
      '<span class="tiny muted num">' + esc(x.client_id) + '</span>' + sig +
      '<span class="small">' + (x.next_appt ? 'Jadwal ' + T.fmtDate(x.next_appt.date) + ' · ' + esc(x.next_appt.facility) : (x.consent.jadwal ? 'Belum ada jadwal' : 'Jadwal tidak dibagikan')) + '</span>' +
      (x.care && x.care.in_terapi ? '<span class="small muted">Kunjungan obat ' + T.fmtDate(x.care.next_date) + (x.care.vl_flag ? ' · VL ' + lab('vl', x.care.vl_flag).toLowerCase() : '') + '</span>' : '') + '</button>';
  }

  function openClient(id) {
    var body = T.modal('Detail klien', '<div class="empty">Memuat…</div>', { noFocus: true });
    Promise.all([api('pdp.client', { client_id: id }), meta()]).then(function (r) {
      var d = r[0], m = r[1], out = [];
      out.push('<div class="row"><h2 class="grow">' + esc(d.alias) + '</h2><span class="tag">' + esc(d.client_id) + '</span></div>');
      out.push('<p class="tiny muted">Izin: ' + Object.keys(d.consent).filter(function (k) { return d.consent[k]; }).map(function (k) { return L.category[k]; }).join(', ') + '. Terakhir aktif ' + T.fmtDateTime(d.last_seen) + '.</p>');
      if (d.signals.length) out.push('<div class="card warn stack-sm"><b>Sinyal dini LTFU</b>' + d.signals.map(function (s) { return '<p class="small">' + esc(s.label) + ' · sejak ' + T.fmtDate(s.since) + (s.detail ? ' — ' + esc(s.detail) : '') + '</p>'; }).join('') + '</div>');
      if (d.care) out.push('<div class="card soft stack-sm"><span class="label-cap">Pengobatan</span>' + Staff.weekHtml(d.week) + '<div class="kv"><span>Kunjungan/ambil obat berikutnya</span><b>' + T.fmtDate(d.care.next_date) + '</b></div><div class="kv"><span>Layanan</span><b>' + esc(d.care.facility) + '</b></div><div class="kv"><span>Tanda viral load</span><b>' + (d.care.vl_flag ? lab('vl', d.care.vl_flag) : '—') + '</b></div>' +
        (d.side_effects.length ? '<p class="tiny muted">Keluhan: ' + d.side_effects.map(function (s) { return esc(s.text) + ' (' + esc(s.severity) + ')'; }).join('; ') + '</p>' : '') + '</div>');
      if (d.visits) out.push('<div class="card stack-sm"><span class="label-cap">Jejak kunjungan (scan QR)</span>' + (d.visits.length ? d.visits.map(function (v) { return '<p class="small">' + T.fmtDateTime(v.at) + ' · ' + esc(v.facility) + '</p>'; }).join('') : '<p class="small muted">Belum ada scan.</p>') +
        '<span class="label-cap">Jadwal</span>' + (d.appointments.length ? d.appointments.slice(-4).reverse().map(function (a) { return '<p class="small">' + T.fmtDate(a.date) + ' · ' + lab('purpose', a.purpose) + ' · ' + esc(a.facility) + ' <span class="tag ' + (a.status === 'terlewat' ? 'warn' : 'muted') + '">' + lab('appt', a.status) + '</span></p>'; }).join('') : '<p class="small muted">Tidak ada.</p>') +
        (d.referrals.length ? '<span class="label-cap">Rujukan</span>' + d.referrals.slice(0, 4).map(function (x) { return '<p class="small">' + lab('ref', x.type) + ' → ' + esc(x.to) + ' <span class="tag muted">' + lab('refStatus', x.status) + '</span></p>'; }).join('') : '') + '</div>');
      if (d.outcomes) out.push('<div class="card stack-sm"><span class="label-cap">Jalur layanan</span>' + (d.outcomes.length ? d.outcomes.slice(0, 5).map(function (o) { return '<div class="kv"><span>' + T.fmtDate(o.date) + ' · ' + esc(o.facility) + '</span><b>' + lab('pathway', o.pathway) + '</b></div>'; }).join('') : '<p class="small muted">Belum ada.</p>') + '</div>');
      if (d.risk) out.push('<div class="card stack-sm"><span class="label-cap">Asesmen risiko</span><p class="small">Tingkat ' + lab('risk', d.risk.level) + ' · ' + T.fmtDate(d.risk.at) + '</p></div>');
      var cid = '<input type="hidden" name="client_id" value="' + esc(d.client_id) + '">';
      out.push('<div class="card stack"><h3>Kirim pengingat netral</h3><div class="row-wrap">' +
        [['jadwal', 'Jadwal'], ['obat', 'Persediaan/obat'], ['umum', 'Tanya kabar']].map(function (k) { return '<button class="btn sm light" data-act="remind" data-id="' + esc(d.client_id) + '" data-k="' + k[0] + '">' + k[1] + '</button>'; }).join('') +
        '</div><p class="tiny muted">Isi notifikasi tidak menyebut istilah sensitif.</p></div>');
      out.push('<form class="card stack-sm" data-form="followup">' + cid + '<h3>Catat tindak lanjut</h3><div class="grid-2">' +
        '<select class="input" name="method"><option value="telepon">Telepon</option><option value="pesan">Pesan</option><option value="kunjungan_rumah">Kunjungan rumah</option><option value="bertemu">Bertemu langsung</option><option value="lainnya">Lainnya</option></select>' +
        '<select class="input" name="outcome"><option value="terhubung">Terhubung</option><option value="kembali_ke_layanan">Kembali ke layanan</option><option value="tidak_terhubung">Tidak terhubung</option><option value="menolak">Menolak</option><option value="pindah">Pindah</option><option value="meninggal">Meninggal</option><option value="lainnya">Lainnya</option></select></div>' +
        '<textarea class="input" name="notes" placeholder="Hambatan akses, stigma, rencana berikutnya (terenkripsi)"></textarea>' +
        '<label class="check"><input type="checkbox" name="resolve"> Tandai sinyal risiko sudah ditangani</label><button class="btn primary" type="submit">Simpan</button></form>');
      out.push('<form class="card stack-sm" data-form="referral">' + cid + '<h3>Buat rujukan digital</h3>' +
        '<select class="input" name="to_id">' + m.facilities.filter(function (f) { return f.verified; }).map(function (f) { return '<option value="' + esc(f.facility_id) + '">' + esc(f.nama) + ' (' + lab('sektor', f.sektor) + ')</option>'; }).join('') + '</select>' +
        '<select class="input" name="type">' + m.ref_types.filter(function (k) { return k !== 'pendampingan'; }).map(function (k) { return '<option value="' + k + '">' + L.ref[k] + '</option>'; }).join('') + '</select>' +
        '<textarea class="input" name="reason" placeholder="Catatan untuk fasyankes (terenkripsi)"></textarea><button class="btn primary" type="submit">Kirim rujukan</button></form>');
      if (d.followups.length) out.push('<div class="card stack-sm"><span class="label-cap">Riwayat tindak lanjut</span>' + d.followups.map(function (f) { return '<p class="small"><b>' + T.fmtDateTime(f.at) + '</b> · ' + esc(f.method.replace(/_/g, ' ')) + ' → ' + esc(f.outcome.replace(/_/g, ' ')) + (f.notes ? '<br><span class="muted">' + esc(f.notes) + '</span>' : '') + '</p>'; }).join('') + '</div>');
      body.innerHTML = out.join('');
    }, function (e) { body.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }

  /* ---------------- tautkan / daftarkan ---------------- */
  function viewLink(c) {
    c.innerHTML = Staff.head('Tautkan atau daftarkan klien') + '<div class="cols"><div class="col-main">' +
      '<div class="card stack"><h2>Tautkan klien yang sudah punya akun</h2><p class="small muted">Minta klien membuka Kartu kunjungan di aplikasinya, lalu pindai QR atau ketik kodenya. Menautkan hanya membuka data yang klien izinkan untuk pendamping.</p>' +
      '<div class="row-wrap"><button class="btn primary" data-act="camera">Buka kamera</button></div><div id="reader" class="scanner hidden"></div>' +
      '<form class="row" data-form="link"><input class="input grow" name="code" placeholder="Kode kunjungan, mis. K7Q-2M9" autocapitalize="characters" required><button class="btn" type="submit">Tautkan</button></form></div></div>' +
      '<div class="col-side"><form class="card stack" data-form="register" autocomplete="off"><h2>Daftarkan klien baru</h2><p class="small muted">Untuk klien yang belum bisa mendaftar sendiri. Serahkan ID, PIN awal, dan kode pemulihan secara langsung — jangan dikirim lewat pesan.</p>' +
      '<label class="field"><span>Nama panggilan (samaran)</span><input class="input" name="alias" maxlength="30"></label>' +
      '<label class="field"><span>PIN awal 6 angka</span><input class="input pin-input" name="pin" inputmode="numeric" maxlength="6" pattern="\\d{6}" required></label>' +
      '<button class="btn primary" type="submit">Daftarkan</button><div id="regResult"></div></form></div></div>';
  }

  /* ---------------- penjangkauan ---------------- */
  function viewOutreach(c) {
    api('pdp.outreachList').then(function (l) {
      c.innerHTML = Staff.head('Penjangkauan', 'Catat kegiatan tanpa identitas orang yang dijangkau.') +
        '<div class="cols"><div class="col-main card"><h2>Riwayat kegiatan</h2><div class="table-wrap" style="margin-top:10px"><table class="tbl rwd"><thead><tr><th scope="col" style="width:18%">Tanggal</th><th scope="col" style="width:30%">Lokasi</th><th scope="col" style="width:28%">Kegiatan</th><th scope="col" style="width:12%">Dijangkau</th><th scope="col" style="width:12%">Dites</th></tr></thead><tbody>' +
        (l.length ? l.map(function (r) { return '<tr><th scope="row">' + T.fmtDate(r.date) + '</th><td data-label="Lokasi">' + esc(r.lokasi || '—') + '</td><td data-label="Kegiatan">' + esc(r.kegiatan) + '</td><td data-label="Dijangkau" class="r">' + r.jumlah + '</td><td data-label="Dites" class="r">' + r.dites + '</td></tr>'; }).join('') : '<tr><td colspan="5" class="muted">Belum ada catatan.</td></tr>') +
        '</tbody></table></div></div>' +
        '<div class="col-side"><form class="card stack" data-form="outreach"><h2>Kegiatan baru</h2>' +
        '<label class="field"><span>Tanggal</span><input class="input" type="date" name="date" value="' + T.todayStr() + '" max="' + T.todayStr() + '" required></label>' +
        '<label class="field"><span>Lokasi (umum, tanpa identitas)</span><input class="input" name="lokasi" maxlength="80" placeholder="mis. hotspot pasar, komunitas kampus"></label>' +
        '<label class="field"><span>Kegiatan</span><select class="input" name="kegiatan"><option>Penjangkauan lapangan</option><option>Edukasi kelompok</option><option>Tes HIV di lapangan</option><option>Distribusi kondom &amp; pelicin</option><option>Penjangkauan daring</option><option>Lainnya</option></select></label>' +
        '<div class="grid-2"><label class="field"><span>Dijangkau</span><input class="input" type="number" name="jumlah" min="0" value="0"></label><label class="field"><span>Dites di lapangan</span><input class="input" type="number" name="dites" min="0" value="0"></label></div>' +
        '<label class="field"><span>Catatan (opsional)</span><textarea class="input" name="notes" placeholder="Terenkripsi"></textarea></label><button class="btn primary" type="submit">Simpan</button></form></div></div>';
    }, T.err);
  }

  function linkCode(code) {
    api('pdp.link', { code: code }).then(function (r) {
      T.toast('Klien ' + r.client_id + ' tertaut.');
      Staff.go('klien');
    }, T.err);
  }

  Staff.bind({
    filter: function (el) { S.filter = el.dataset.f; Staff.go('klien'); },
    open: function (el) { openClient(el.dataset.id); },
    remind: function (el) { T.busy(el, api('pdp.remind', { client_id: el.dataset.id, kind: el.dataset.k })).then(function () { T.toast('Pengingat netral terkirim.'); }); },
    camera: function () { var el = $('#reader'); el.classList.remove('hidden'); Staff.startScanner('reader', function (t) { el.classList.add('hidden'); linkCode(t); }); }
  }, {
    link: function (f, d, btn) { T.busy(btn, Promise.resolve()).then(function () { linkCode(d.code); }); },
    register: function (f, d, btn) {
      T.busy(btn, api('pdp.register', d)).then(function (r) {
        $('#regResult').innerHTML = '<div class="card warn stack-sm"><b>Serahkan ke klien sekarang</b><p>ID: <b>' + esc(r.client_id) + '</b></p><p>Kode pemulihan: <b>' + esc(r.recovery_code) + '</b></p><p class="tiny">PIN awal sesuai yang Anda isi. Minta klien mengganti PIN di menu Profil. Kode ini tidak ditampilkan lagi.</p></div>';
        f.querySelector('[name=pin]').value = '';
      });
    },
    outreach: function (f, d, btn) { T.busy(btn, api('pdp.outreach', d)).then(function () { T.toast('Kegiatan tersimpan.'); Staff.go('jangkau'); }); },
    followup: function (f, d, btn) { T.busy(btn, api('pdp.followup', d)).then(function () { T.toast('Tindak lanjut tersimpan.'); T.closeModal(f); Staff.go('klien'); }); },
    referral: function (f, d, btn) { T.busy(btn, api('pdp.referral', d)).then(function () { T.toast('Rujukan terkirim.'); f.reset(); }); }
  });
})();
