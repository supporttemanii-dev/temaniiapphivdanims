/* Temanii — Portal Tenaga Kesehatan (v1.1)
   Data klinis (hasil lab, diagnosis, regimen, nilai viral load) TIDAK dicatat di sini:
   tetap di SIMRS/SIMPUS (RME) dan SIHA. Portal ini untuk scan kunjungan, ringkasan pra-kunjungan,
   penandaan jalur layanan & tanggal kunjungan berikutnya, tanda VL tersupresi Ya/Tidak, dan rujukan PPCP. */
(function () {
  'use strict';
  var T = window.TM, Staff = window.Staff, $ = T.$, esc = T.esc, lab = T.lab, L = T.L, ICON = T.ICON;
  var api = Staff.api;
  var S = { client: null, meta: null, saved: null, queueDate: T.todayStr() };
  var TERAPI = ['mulai_terapi', 'lanjut_terapi'];
  var PATH_HELP = {
    pencegahan: 'Non-reaktif, berisiko. Arahkan PrEP / tes ulang berkala.',
    negatif: 'Non-reaktif, risiko rendah. Edukasi & tes bila ada risiko baru.',
    perlu_konfirmasi: 'Hasil awal reaktif. Klien perlu pemeriksaan lanjutan.',
    tes_ulang: 'Hasil belum dapat disimpulkan / masa jendela.',
    mulai_terapi: 'Klien memulai pengobatan ARV hari ini.',
    lanjut_terapi: 'Kunjungan rutin: kontrol / ambil obat.',
    rujuk_lanjut: 'Klien dirujuk ke layanan lain untuk tindak lanjut.'
  };

  function meta() { return S.meta ? Promise.resolve(S.meta) : api('staff.facilities').then(function (m) { S.meta = m; return m; }); }

  Staff.boot(['nakes'], 'Portal Tenaga Kesehatan', [
    { id: 'scan', label: 'Scan & intake' }, { id: 'antrean', label: 'Antrean hari ini' }, { id: 'rujukan', label: 'Rujukan masuk' }
  ], function (id, c) {
    ({ scan: viewScan, antrean: viewQueue, rujukan: viewIncoming })[id](c);
    api('nakes.incoming').then(function (l) { Staff.badge('rujukan', l.filter(function (r) { return r.status === 'terkirim'; }).length); }, function () {});
  });

  /* ---------------- scan ---------------- */
  function viewScan(c) {
    c.innerHTML = Staff.head('Scan &amp; intake', 'Pindai kartu kunjungan klien untuk membuka ringkasan pra-kunjungan sesuai izinnya.') +
      '<div class="card stack"><div class="row-wrap" style="align-items:stretch">' +
      '<button class="btn primary" data-act="camera" style="min-height:52px;padding:0 20px">' + ICON.qr + 'Pindai QR dengan kamera</button>' +
      '<form class="row grow" data-form="code" style="min-width:260px"><input class="input grow" name="code" placeholder="atau ketik kode, mis. K7Q-2M9" aria-label="Kode kunjungan" autocomplete="off" autocapitalize="characters" required><button class="btn" type="submit">Buka</button></form></div>' +
      '<div id="reader" class="scanner hidden"></div></div><div id="client"></div>';
    if (S.client) renderClient();
  }

  function openSummary(sum) { S.client = sum; S.saved = null; renderClient(); var b = $('#client'); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); }

  function renderClient() {
    var box = $('#client'); if (!box) return;
    var s = S.client; if (!s) { box.innerHTML = ''; return; }
    var main = [];
    main.push('<div class="card stack-sm"><div class="row-top"><div class="grow"><span class="eyebrow">Ringkasan pra-kunjungan</span><h2 style="margin-top:2px">' + esc(s.alias) + '</h2>' +
      '<p class="tiny muted" style="margin-top:2px">' + esc(s.client_id) + ' · nama asli tidak disimpan · dibuka sesuai izin klien untuk layanan ' + lab('sektor', s.party) + '</p></div>' +
      (s.status ? '<span class="tag ' + (s.status === 'dalam_terapi' ? 'ok' : s.status === 'negatif_berisiko' ? 'info' : s.status === 'perlu_konfirmasi' ? 'warn' : 'muted') + '">' + lab('status', s.status) + '</span>' : '') + '</div>' +
      (s.hidden.length ? '<div class="notice">' + ICON.lock + '<span>Tidak dibagikan klien: <b>' + s.hidden.map(function (k) { return lab('category', k); }).join(', ') + '</b>. Tanyakan langsung bila diperlukan.</span></div>' : '') + '</div>');
    if (s.signals.length) main.push('<div class="card warn stack-sm"><h3>Sinyal retensi terbuka</h3>' + s.signals.map(function (g) { return '<p class="small">' + esc(g.label) + ' · sejak ' + T.fmtDate(g.since) + (g.detail ? ' — ' + esc(g.detail) : '') + '</p>'; }).join('') + '<p class="tiny muted">Sinyal tertutup otomatis setelah kunjungan ini dipindai.</p></div>');
    var g = [];
    if (s.risk !== undefined) {
      var RL = { kondom: 'Seks tanpa kondom (3 bln)', pasangan: 'Pasangan > 1 / status tidak diketahui', pasangan_hiv: 'Pasangan HIV belum tersupresi', jarum: 'Berbagi alat suntik', ims_riwayat: 'Riwayat IMS 12 bln', gejala_ims: 'Gejala IMS saat ini', paparan72: 'Kemungkinan paparan ≤ 72 jam', tes_6bln: 'Pernah tes HIV ≤ 6 bln' };
      var ans = s.risk ? Object.keys(s.risk.answers).filter(function (k) { return s.risk.answers[k] === true; }) : [];
      g.push('<div class="card stack-sm"><div class="sec-h"><h3>Cek risiko mandiri</h3>' + (s.risk ? '<span class="tag ' + (s.risk.level === 'darurat' ? 'danger' : s.risk.level === 'tinggi' ? 'warn' : 'muted') + '">' + lab('risk', s.risk.level) + '</span>' : '') + '</div>' +
        (s.risk ? (ans.length ? '<ul class="small" style="margin:0;padding-left:18px">' + ans.map(function (k) { return '<li>' + esc(RL[k] || k) + '</li>'; }).join('') + '</ul>' : '<p class="small muted">Tidak ada jawaban "ya".</p>') + '<p class="tiny muted">Diisi ' + T.fmtDateTime(s.risk.at) + '</p>' : '<p class="small muted">Klien belum mengisi.</p>') + '</div>');
    }
    g.push('<div class="card stack-sm"><h3>Riwayat jalur layanan</h3>' + (s.outcomes.length ? s.outcomes.slice(0, 5).map(function (o) { return '<div class="kv"><span>' + T.fmtDate(o.date) + ' · ' + esc(o.facility) + '</span><b>' + lab('pathway', o.pathway) + '</b></div>'; }).join('') : '<p class="small muted">Belum ada.</p>') + '</div>');
    if (s.care) {
      var cr = s.care;
      g.push('<div class="card soft stack-sm"><h3>Pengobatan</h3>' +
        '<div class="kv"><span>Kunjungan/ambil obat berikutnya</span><b class="' + (cr.days_left < 0 ? 'warn-text' : '') + '">' + T.fmtDate(cr.next_date) + '</b></div>' +
        '<div class="kv"><span>Tanda viral load</span><b>' + (cr.vl_flag ? lab('vl', cr.vl_flag) + ' · ' + T.fmtDate(cr.vl_flag_date) : '—') + '</b></div>' +
        '<div class="kv"><span>Layanan utama</span><b>' + esc(cr.facility) + '</b></div>' +
        '<span class="eyebrow" style="margin-top:6px">Catatan dosis dari klien</span>' + Staff.weekHtml(s.week) +
        (s.complaints.length ? '<p class="small" style="margin-top:4px"><b>Keluhan klien:</b> ' + s.complaints.slice(0, 2).map(function (x) { return esc(x.text) + ' (' + esc(x.severity) + ')'; }).join('; ') + '</p>' : '') + '</div>');
    }
    g.push('<div class="card stack-sm"><h3>Jadwal &amp; rujukan</h3>' + (s.appointments.length ? s.appointments.slice(-4).reverse().map(function (a) { return '<div class="kv"><span>' + T.fmtDate(a.date) + ' · ' + lab('purpose', a.purpose) + '</span><b><span class="tag ' + (a.status === 'terlewat' ? 'warn' : a.status === 'hadir' ? 'ok' : 'muted') + '">' + lab('appt', a.status) + '</span></b></div>'; }).join('') : '<p class="small muted">Tidak ada.</p>') +
      (s.referrals.length ? s.referrals.slice(0, 3).map(function (r) { return '<div class="kv"><span>Rujukan ' + lab('ref', r.type) + ' → ' + esc(r.to) + '</span><b>' + lab('refStatus', r.status) + '</b></div>'; }).join('') : '') + '</div>');
    main.push('<div class="grid-2" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">' + g.join('') + '</div>');
    box.innerHTML = '<div class="cols"><div class="col-main">' + main.join('') + '</div><div class="col-side"><div class="sticky-side stack" id="actions">' + actionsHtml() + '</div></div></div>';
  }

  function actionsHtml() {
    var m = S.meta;
    if (!m) { meta().then(function () { var a = $('#actions'); if (a) a.innerHTML = actionsHtml(); }, T.err); return '<div class="card"><div class="skel" style="height:260px"></div></div>'; }
    var cid = '<input type="hidden" name="client_id" value="' + esc(S.client.client_id) + '">';
    var done = S.saved ? '<div class="card soft stack-sm"><h3 class="row" style="gap:6px">' + ICON.check + 'Tersimpan</h3><p class="small">' + lab('pathway', S.saved.pathway) + (S.saved.next_date ? ' · kunjungan berikutnya ' + T.fmtDate(S.saved.next_date) : '') + '. Klien dan pendamping menerima pemberitahuan netral.</p></div>' : '';
    return done + '<form class="card stack" data-form="outcome">' + cid +
      '<div><h2>Tandai hasil kunjungan</h2><p class="small muted" style="margin-top:4px">Hasil lab, diagnosis, dan regimen dicatat di SIMRS/SIMPUS &amp; SIHA — bukan di sini.</p></div>' +
      '<fieldset class="stack-sm" style="border:0;padding:0;margin:0"><legend class="field" style="padding:0;margin-bottom:6px"><span>Jalur layanan</span></legend><div class="stack-sm">' +
      m.pathways.map(function (p, i) { return '<label class="opt"><input type="radio" name="pathway" value="' + p + '"' + (i === 0 ? ' required' : '') + '><span class="mark"></span><span><b>' + lab('pathway', p) + '</b><small>' + PATH_HELP[p] + '</small></span></label>'; }).join('') + '</div></fieldset>' +
      '<div class="grid-2"><label class="field"><span>Kunjungan berikutnya</span><input class="input" type="date" name="next_date" min="' + T.todayStr() + '"></label>' +
      '<label class="field"><span>Keperluan</span><select class="input" name="next_purpose">' + m.purposes.map(function (k) { return '<option value="' + k + '">' + L.purpose[k] + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="field"><span>Waktu</span><select class="input" name="slot">' + m.slots.map(function (k) { return '<option value="' + k + '">' + L.slot[k] + '</option>'; }).join('') + '</select><small>Wajib diisi untuk jalur terapi agar pemantauan retensi berjalan.</small></label>' +
      '<fieldset class="stack-sm hidden" id="vlBox" style="border:0;padding:0;margin:0"><legend class="field" style="padding:0;margin-bottom:6px"><span>Tanda viral load (dari hasil terakhir di RME/SIHA)</span></legend>' +
      '<div class="grid-2"><label class="opt"><input type="radio" name="vl_flag" value="tersupresi"><span class="mark"></span><span><b>Tersupresi</b></span></label><label class="opt"><input type="radio" name="vl_flag" value="belum_tersupresi"><span class="mark"></span><span><b>Belum</b></span></label></div>' +
      '<label class="opt"><input type="radio" name="vl_flag" value="" checked><span class="mark"></span><span><b>Tidak diperbarui kali ini</b></span></label></fieldset>' +
      '<label class="field"><span>Pesan untuk pendamping (opsional)</span><input class="input" name="note" maxlength="300" placeholder="mis. butuh dukungan transportasi"><small>Terenkripsi. Jangan tulis data klinis.</small></label>' +
      '<button class="btn primary block" type="submit">Simpan hasil kunjungan</button></form>' +
      '<form class="card stack" data-form="referral">' + cid + '<h2>Rujuk atau beri mandat</h2>' +
      '<label class="field"><span>Tujuan</span><select class="input" name="dest"><optgroup label="Fasyankes jejaring">' +
      m.facilities.filter(function (f) { return f.verified && f.facility_id !== Staff.me.facility_id; }).map(function (f) { return '<option value="f:' + esc(f.facility_id) + '">' + esc(f.nama) + ' (' + lab('sektor', f.sektor) + ')</option>'; }).join('') +
      '</optgroup><optgroup label="Mandat pendampingan komunitas">' + m.pendamping.map(function (p) { return '<option value="p:' + esc(p.user_id) + '">' + esc(p.nama) + '</option>'; }).join('') + '</optgroup></select></label>' +
      '<label class="field"><span>Jenis</span><select class="input" name="type">' + m.ref_types.map(function (k) { return '<option value="' + k + '">' + L.ref[k] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Catatan untuk penerima (opsional)</span><textarea class="input" name="reason" maxlength="500" placeholder="Hal non-klinis yang perlu diketahui"></textarea></label>' +
      '<button class="btn light block" type="submit">Kirim rujukan</button></form>';
  }

  /* ---------------- antrean ---------------- */
  function viewQueue(c) {
    api('nakes.queue', { date: S.queueDate }).then(function (q) {
      c.innerHTML = Staff.head('Antrean', esc(q.facility.nama), '<input class="input" style="width:180px" type="date" value="' + esc(q.date) + '" data-act-change="queueDate" aria-label="Tanggal">') +
        '<div class="kpis"><div class="card stat"><div class="n">' + q.appointments.length + '</div><div class="l">Jadwal</div></div>' +
        '<div class="card stat"><div class="n">' + q.appointments.filter(function (a) { return a.status === 'hadir'; }).length + '</div><div class="l">Sudah hadir</div></div>' +
        '<div class="card stat"><div class="n">' + q.incoming + '</div><div class="l">Rujukan masuk aktif</div></div></div>' +
        '<div class="card"><h2>Jadwal</h2><div class="table-wrap" style="margin-top:10px"><table class="tbl rwd"><thead><tr><th scope="col" style="width:14%">Waktu</th><th scope="col" style="width:26%">ID samaran</th><th scope="col" style="width:24%">Keperluan</th><th scope="col" style="width:16%">Status</th><th scope="col" style="width:20%"><span class="sr-only">Aksi</span></th></tr></thead><tbody>' +
        (q.appointments.length ? q.appointments.map(function (a) {
          return '<tr><td data-label="Waktu">' + lab('slot', a.slot) + '</td><td data-label="ID" class="num">' + esc(a.client_id) + '</td><td data-label="Keperluan">' + lab('purpose', a.purpose) + '</td><td data-label="Status"><span class="tag ' + (a.status === 'hadir' ? 'ok' : a.status === 'terlewat' ? 'warn' : 'muted') + '">' + lab('appt', a.status) + '</span></td>' +
            '<td class="act">' + (a.status === 'hadir' ? '<button class="btn sm light" data-act="openClient" data-id="' + esc(a.client_id) + '">Buka ringkasan</button>' : '<span class="tiny muted">Pindai saat tiba</span>') + '</td></tr>';
        }).join('') : '<tr><td colspan="5" class="muted">Tidak ada jadwal di tanggal ini.</td></tr>') + '</tbody></table></div></div>' +
        '<div class="card stack-sm"><h2>Dipindai dalam 24 jam</h2>' + (q.recent.length ? '<div class="list">' + q.recent.map(function (e) { return '<div class="item" style="align-items:center"><span class="grow small"><b class="num">' + esc(e.client_id) + '</b><br><span class="muted">' + T.fmtDateTime(e.at) + '</span></span><button class="btn sm light" data-act="openClient" data-id="' + esc(e.client_id) + '">Buka</button></div>'; }).join('') + '</div>' : '<p class="small muted">Belum ada.</p>') + '</div>';
    }, T.err);
  }

  /* ---------------- rujukan masuk ---------------- */
  function viewIncoming(c) {
    api('nakes.incoming').then(function (l) {
      c.innerHTML = Staff.head('Rujukan masuk', 'Anda dapat membuka ringkasan klien yang dirujuk ke fasyankes Anda sesuai izinnya. Tandai jalur setelah klien hadir dan dipindai.') +
        (l.length ? '<div class="grid-auto">' + l.map(function (r) {
          return '<div class="card stack-sm"><div class="row"><b class="grow">' + lab('ref', r.type) + '</b><span class="tag ' + (r.status === 'terkirim' ? 'warn' : 'info') + '">' + lab('refStatus', r.status) + '</span></div>' +
            '<p class="small num">' + esc(r.client_id) + '</p><p class="small muted">Dari ' + esc(r.from) + ' · ' + T.fmtDateTime(r.created_at) + '</p>' + (r.reason ? '<p class="small">' + esc(r.reason) + '</p>' : '') +
            '<div class="row-wrap" style="margin-top:6px"><button class="btn sm light" data-act="openClient" data-id="' + esc(r.client_id) + '">Ringkasan</button>' +
            (r.status === 'terkirim' ? '<button class="btn sm" data-act="refStatus" data-id="' + esc(r.ref_id) + '" data-s="diterima">Terima</button>' : '') +
            '<button class="btn sm primary" data-act="refStatus" data-id="' + esc(r.ref_id) + '" data-s="selesai">Selesai</button><button class="btn sm ghost" data-act="refStatus" data-id="' + esc(r.ref_id) + '" data-s="batal">Batalkan</button></div></div>';
        }).join('') + '</div>' : Staff.empty('Tidak ada rujukan menunggu', 'Rujukan dari fasyankes lain, pendamping, atau permintaan klien akan muncul di sini.'));
    }, T.err);
  }

  function scanCode(text, btn) {
    return T.busy(btn, api('nakes.scan', { code: text })).then(function (s) { openSummary(s); T.toast('Klien ditemukan. Kunjungan tercatat.'); });
  }

  Staff.bind({
    camera: function () {
      var el = $('#reader'); el.classList.remove('hidden');
      Staff.startScanner('reader', function (text) { el.classList.add('hidden'); scanCode(text); });
    },
    openClient: function (el) {
      T.busy(el, api('nakes.client', { client_id: el.dataset.id })).then(function (s) { Staff.go('scan'); openSummary(s); });
    },
    refStatus: function (el) {
      T.busy(el, api('nakes.referralStatus', { ref_id: el.dataset.id, status: el.dataset.s })).then(function () { T.toast('Status rujukan diperbarui.'); Staff.go('rujukan'); });
    }
  }, {
    code: function (f, d, btn) { scanCode(d.code, btn).then(function () { f.reset(); }); },
    outcome: function (f, d, btn) {
      if (TERAPI.indexOf(d.pathway) !== -1 && !d.next_date) { T.toast('Isi tanggal kunjungan berikutnya untuk jalur terapi.', true); return; }
      T.busy(btn, api('nakes.outcome', d)).then(function (s) { S.client = s; S.saved = { pathway: d.pathway, next_date: d.next_date }; renderClient(); T.toast('Hasil kunjungan tersimpan.'); });
    },
    referral: function (f, d, btn) {
      var dest = d.dest.split(':');
      T.busy(btn, api('nakes.referral', { client_id: d.client_id, to_kind: dest[0] === 'p' ? 'pendamping' : 'facility', to_id: dest[1], type: d.type, reason: d.reason })).then(function () { f.reset(); T.toast('Rujukan terkirim.'); });
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target.name === 'pathway') {
      var terapi = TERAPI.indexOf(e.target.value) !== -1, form = e.target.form;
      $('#vlBox').classList.toggle('hidden', !terapi);
      var nd = form.querySelector('[name=next_date]'); nd.required = terapi;
      var np = form.querySelector('[name=next_purpose]');
      np.value = terapi ? 'ambil_arv' : e.target.value === 'pencegahan' ? 'prep' : e.target.value === 'negatif' ? 'tes_hiv' : 'tes_hiv';
    }
    if (e.target.matches('[data-act-change="queueDate"]')) { S.queueDate = e.target.value; Staff.go('antrean'); }
  });
})();
