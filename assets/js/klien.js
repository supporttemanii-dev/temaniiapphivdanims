/* Temanii — Portal Klien */
(function () {
  'use strict';
  var T = window.TM, $ = T.$, $$ = T.$$, esc = T.esc, lab = T.lab, L = T.L, ICON = T.ICON, CFG = T.CFG, Store = T.Store;
  var root = $('#root');

  var S = {
    home: null, tab: 'home', facilities: null, appts: null, refs: null, therapy: null, edu: null, counsel: null, peers: null,
    layananSeg: 'fasyankes', amanSeg: 'asisten', peerRoom: 'umum', facFilter: { sektor: '', layanan: '' },
    aiLog: [{ me: false, text: 'Hai! Aku asisten otomatis Temanii. Tanyakan soal HIV, IMS, PrEP, PEP, tes, atau pengobatan. Untuk hal pribadi, kamu bisa bicara dengan konselor.' }],
    lastUnread: null, inApp: false
  };

  function capi(action, data) { return T.api(action, data, Store.clientToken()); }

  /* ================= samaran & kunci ================= */
  function discreet() { return !!Store.get('discreet', false); }
  function appName() { return discreet() ? CFG.DISCREET_NAME : CFG.APP_NAME; }
  function applyDiscreet(on) {
    Store.set('discreet', !!on);
    document.title = appName();
    var n = $('#appName'); if (n) n.textContent = appName();
    var lg = $('#logo'); if (lg) lg.innerHTML = on ? ICON.note : ICON.logo;
  }
  T.onSessionExpired(function () { Store.setClientToken(''); S.inApp = false; T.closeAllModals(); showAuth('masuk'); T.toast('Sesi berakhir. Silakan masuk lagi.', true); });

  document.addEventListener('visibilitychange', function () {
    if (!Store.clientToken() || !S.inApp) return;
    if (document.hidden) Store.set('hiddenAt', Date.now());
    else if (Date.now() - Store.get('hiddenAt', Date.now()) > (CFG.LOCK_AFTER_MINUTES || 5) * 60000) showLock();
    else refreshHome(true);
  });

  /* ================= layar masuk ================= */
  function brandHead() {
    return '<div class="row"><div class="logo" id="logo">' + (discreet() ? ICON.note : ICON.logo) + '</div><div><div class="app-name">' + esc(appName()) + '</div>' +
      '<div class="tiny muted">' + (discreet() ? 'Catatan pribadi' : 'Ruang aman untuk kesehatan seksualmu') + '</div></div></div>';
  }

  function showAuth(mode) {
    S.inApp = false;
    var lastId = Store.get('lastId', '');
    var forms = {
      masuk: '<form class="stack" data-form="login" autocomplete="off">' +
        '<label class="field"><span>ID samaran</span><input class="input" name="client_id" value="' + esc(lastId) + '" placeholder="TMN-XXXX-XX" autocapitalize="characters" required></label>' +
        '<label class="field"><span>PIN (6 angka)</span><input class="input pin-input" name="pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required></label>' +
        '<label class="check"><input type="checkbox" name="remember"' + (lastId ? ' checked' : '') + '> Ingat ID di perangkat ini</label>' +
        '<button class="btn primary block" type="submit">Masuk</button></form>',
      daftar: '<form class="stack" data-form="register" autocomplete="off">' +
        '<p class="small muted">Tanpa nama asli, tanpa nomor HP. Kamu akan mendapat <b>ID samaran</b> dan <b>kode pemulihan</b> — simpan keduanya.</p>' +
        '<label class="field"><span>Nama panggilan (boleh samaran)</span><input class="input" name="alias" maxlength="30" placeholder="mis. Bintang"></label>' +
        '<label class="field"><span>Buat PIN 6 angka</span><input class="input pin-input" name="pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required></label>' +
        '<label class="field"><span>Ulangi PIN</span><input class="input pin-input" name="pin2" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required></label>' +
        '<label class="check"><input type="checkbox" name="agree" required> <span>Saya paham data saya disimpan terenkripsi dan saya yang menentukan siapa yang boleh melihatnya. Saya bisa menghapus akun kapan saja.</span></label>' +
        '<button class="btn primary block" type="submit">Buat akun</button></form>',
      pulihkan: '<form class="stack" data-form="recover" autocomplete="off">' +
        '<p class="small muted">Lupa PIN? Gunakan kode pemulihan yang kamu simpan saat mendaftar.</p>' +
        '<label class="field"><span>ID samaran</span><input class="input" name="client_id" value="' + esc(lastId) + '" required></label>' +
        '<label class="field"><span>Kode pemulihan</span><input class="input" name="recovery_code" placeholder="XXXX-XXXX-XXXX" required></label>' +
        '<label class="field"><span>PIN baru (6 angka)</span><input class="input pin-input" name="new_pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required></label>' +
        '<button class="btn primary block" type="submit">Pulihkan akun</button></form>'
    };
    root.innerHTML = '<div class="center-screen"><div class="auth-card stack">' + brandHead() +
      '<div class="card stack"><div class="seg" role="tablist">' +
      ['masuk', 'daftar', 'pulihkan'].map(function (m) { return '<button data-act="authMode" data-mode="' + m + '" class="' + (m === mode ? 'on' : '') + '">' + { masuk: 'Masuk', daftar: 'Daftar', pulihkan: 'Lupa PIN' }[m] + '</button>'; }).join('') +
      '</div>' + forms[mode] + '</div>' +
      '<p class="tiny muted" style="text-align:center">Darurat medis atau merasa tidak aman? Hubungi 112.</p></div></div>';
  }

  function showRecovery(d) {
    root.innerHTML = '<div class="center-screen"><div class="auth-card stack">' + brandHead() +
      '<div class="card stack"><h2>Simpan dua hal ini</h2>' +
      '<p class="small muted">Hanya kamu yang memegangnya. Kami tidak bisa memulihkan akun tanpa kode pemulihan.</p>' +
      '<div class="card soft stack-sm"><span class="label-cap">ID samaran</span><div class="code-big">' + esc(d.client_id) + '</div>' +
      '<button class="btn light sm" data-act="copy" data-text="' + esc(d.client_id) + '">Salin ID</button></div>' +
      '<div class="card warn stack-sm"><span class="label-cap">Kode pemulihan (sekali tampil)</span><div class="code-big" style="font-size:20px">' + esc(d.recovery_code) + '</div>' +
      '<button class="btn light sm" data-act="copy" data-text="' + esc(d.recovery_code) + '">Salin kode</button></div>' +
      '<label class="check"><input type="checkbox" id="saved"> Saya sudah mencatat ID dan kode pemulihan di tempat aman.</label>' +
      '<button class="btn primary block" data-act="afterRecovery">Lanjut</button></div></div></div>';
  }

  function showLock() {
    S.inApp = false;
    T.closeAllModals();
    root.innerHTML = '<div class="center-screen"><div class="auth-card stack">' + brandHead() +
      '<form class="card stack" data-form="unlock" autocomplete="off"><h2>Masukkan PIN</h2>' +
      '<input class="input pin-input" name="pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" aria-label="PIN" required autofocus>' +
      '<button class="btn primary block" type="submit">Buka</button>' +
      '<button class="btn ghost" type="button" data-act="forget">Keluar dari perangkat ini</button></form></div></div>';
    var i = $('input[name=pin]'); if (i) i.focus();
  }

  /* ================= kerangka aplikasi ================= */
  function enterApp() {
    S.inApp = true;
    Store.set('hiddenAt', Date.now());
    root.innerHTML = '<div class="app">' +
      '<header class="app-head"><div class="logo" id="logo">' + (discreet() ? ICON.note : ICON.logo) + '</div>' +
      '<div class="grow"><div class="app-name" id="appName" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(appName()) + '</div></div>' +
      '<button class="icon-btn" data-act="notifs" aria-label="Pemberitahuan">' + ICON.bell + '<span class="badge-dot hidden" id="badge"></span></button>' +
      '<button class="icon-btn" data-act="settings" aria-label="Profil dan pengaturan">' + ICON.gear + '</button>' +
      '<button class="exit-btn" data-act="quickExit" aria-label="Keluar cepat">' + ICON.exit + 'Keluar</button></header>' +
      '<main class="app-main" id="view"></main>' +
      '<nav class="tabbar" aria-label="Menu utama"><div class="tabbar-inner">' +
      tabBtn('home', ICON.home, 'Beranda') + tabBtn('layanan', ICON.pin, 'Layanan') + tabBtn('terapi', ICON.pill, 'Catatan') + tabBtn('aman', ICON.shield, 'Ruang Aman') +
      '</div></nav></div>';
    applyDiscreet(discreet());
    go(S.tab || 'home');
    refreshHome();
  }
  function tabBtn(id, icon, label) { return '<button data-act="tab" data-tab="' + id + '" id="tab-' + id + '">' + icon + label + '</button>'; }

  function go(tab) {
    S.tab = tab;
    $$('.tabbar button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'); });
    render();
    window.scrollTo(0, 0);
    if (tab === 'layanan') loadLayanan();
    if (tab === 'terapi') loadTerapi();
    if (tab === 'aman') loadAman();
  }

  function render() {
    var v = $('#view'); if (!v) return;
    v.innerHTML = { home: viewHome, layanan: viewLayanan, terapi: viewTerapi, aman: viewAman }[S.tab]();
  }

  function refreshHome(silent) {
    return capi('client.home').then(function (h) {
      S.home = h;
      if (h.profile.discreet !== discreet()) applyDiscreet(h.profile.discreet);
      updateBadge(h.unread);
      if (S.tab === 'home') render();
    }, function (e) { if (!silent) T.err(e); });
  }

  function updateBadge(n) {
    var b = $('#badge'); if (!b) return;
    b.textContent = n > 9 ? '9+' : String(n);
    b.classList.toggle('hidden', !n);
    if (n > S.lastUnread && S.lastUnread !== null) systemNotify('Ada pembaruan', 'Buka ' + appName() + ' untuk melihat.');
    S.lastUnread = n;
  }

  /* ================= BERANDA ================= */
  var CLIENT_SIGNAL = {
    kontrol_terlewat: ['Ada jadwal yang terlewat', 'Pilih waktu baru yang cocok untukmu.', 'gotoAppts', 'Jadwal ulang'],
    telat_ambil_obat: ['Jadwal kunjunganmu terlewat', 'Pesan jadwal baru di layanan terdekat — tidak apa-apa, ayo lanjutkan.', 'gotoFacilities', 'Pesan jadwal'],
    ltfu: ['Kami merindukanmu', 'Sudah lama kamu tidak berkunjung. Tidak apa-apa — ayo mulai lagi pelan-pelan.', 'gotoFacilities', 'Pesan jadwal'],
    dosis_kosong: ['Catatan harian kosong', 'Beberapa hari terakhir belum ada catatan. Ada kendala? Ceritakan ke pendamping atau konselor.', 'gotoCounsel', 'Bicara dengan konselor'],
    rujukan_tertahan: ['Ada rujukan menunggumu', 'Lihat detail rujukan di menu Layanan.', 'gotoRefs', 'Lihat rujukan']
  };

  function viewHome() {
    var h = S.home;
    if (!h) return skeleton();
    var p = h.profile, care = h.care && h.care.in_terapi ? h.care : null, out = [];
    out.push('<div class="page-h"><p>Halo, ' + esc(p.alias) + '</p><h1>' + (discreet() ? 'Ringkasan hari ini' : 'Care Hub') + '</h1></div>');
    h.signals.forEach(function (s) {
      var c = CLIENT_SIGNAL[s.type]; if (!c) return;
      out.push('<div class="card warn stack-sm"><h3>' + c[0] + '</h3><p class="small">' + c[1] + '</p><div style="margin-top:4px"><button class="btn sm" data-act="' + c[2] + '">' + c[3] + '</button></div></div>');
    });
    if (care) {
      var taken = h.dose_today === true;
      out.push('<div class="card hero stack"><span class="eyebrow">' + (p.dose_time ? 'Pengingat harian · ' + esc(p.dose_time) : 'Catatan harian') + '</span>' +
        '<h2 style="font-size:20px">' + (taken ? 'Catatan hari ini tersimpan' : (discreet() ? 'Sudah isi catatan hari ini?' : 'Sudah minum obat hari ini?')) + '</h2>' +
        '<div class="row-wrap"><button class="btn ' + (taken ? 'on-dark' : 'white') + '" data-act="dose" data-date="' + T.todayStr() + '" data-taken="' + (taken ? '0' : '1') + '">' + (taken ? ICON.check + 'Tercatat · batalkan' : 'Sudah, catat sekarang') + '</button>' +
        (p.dose_time ? '' : '<button class="btn on-dark" data-act="settings">Atur jam pengingat</button>') + '</div></div>');
      var dl = care.days_left;
      out.push('<div class="grid-2"><div class="card stat stack-sm"><span class="l">Kunjungan berikutnya</span><div class="n ' + (dl !== null && dl < 0 ? 'warn-text' : '') + '" style="font-size:20px">' +
        (dl === null ? '—' : dl > 0 ? dl + ' hari lagi' : dl === 0 ? 'Hari ini' : 'Lewat ' + (-dl) + ' hari') + '</div><span class="tiny muted">' + T.fmtDate(care.next_date) + '</span></div>' +
        '<div class="card stat stack-sm"><span class="l">' + (discreet() ? 'Hasil pemantauan' : 'Viral load') + '</span><div class="n ' + (care.vl_flag === 'tersupresi' ? 'ok-text' : care.vl_flag ? 'warn-text' : '') + '" style="font-size:20px">' +
        (care.vl_flag ? (discreet() ? (care.vl_flag === 'tersupresi' ? 'Baik' : 'Perlu dibahas') : lab('vl', care.vl_flag)) : 'Belum ada') + '</div>' +
        '<span class="tiny muted">' + (care.vl_flag === 'tersupresi' && !discreet() ? 'U=U · ' + T.fmtDate(care.vl_flag_date) : care.vl_flag_date ? T.fmtDate(care.vl_flag_date) : 'Ditandai petugas') + '</span></div></div>');
    } else {
      var msg = { negatif_berisiko: 'Tetap negatif dengan pencegahan: tanyakan PrEP, pakai kondom, dan tes ulang berkala.',
        belum_diketahui: 'Cek risikomu dalam 1 menit, lalu temukan layanan tes yang nyaman.',
        perlu_konfirmasi: 'Kamu perlu pemeriksaan lanjutan. Kamu tidak sendirian — pendamping dan petugas siap membantu.',
        perlu_tes_ulang: 'Petugas menyarankan tes ulang. Pesan jadwal yang cocok untukmu.' }[p.status] || 'Jaga kesehatan dengan tes berkala dan pencegahan.';
      out.push('<div class="card soft stack"><span class="eyebrow">Status layananmu</span><h2>' + lab('status', p.status) + '</h2><p class="small">' + msg + '</p>' +
        '<div class="row-wrap"><button class="btn primary sm" data-act="risk">Cek risiko</button><button class="btn light sm" data-act="gotoFacilities">Cari layanan</button></div></div>');
    }
    var a = h.next_appt;
    out.push('<div class="card stack"><div class="sec-h"><h3>Jadwal terdekat</h3>' + (a ? '<span class="tag">' + lab('appt', a.status) + '</span>' : '') + '</div>' +
      (a ? '<div class="row-top"><span class="ico-box">' + ICON.cal + '</span><div class="grow"><b>' + lab('purpose', a.purpose) + '</b><p class="small">' + T.fmtDate(a.date) + ' · ' + lab('slot', a.slot) + '</p><p class="small muted">' + esc(a.facility) + '</p></div></div>' +
        '<div class="row"><button class="btn grow" data-act="qr">' + ICON.qr + 'Kartu kunjungan</button><button class="btn light grow" data-act="reschedule" data-id="' + esc(a.appt_id) + '">Jadwal ulang</button></div>'
        : '<p class="small muted">Belum ada jadwal. Pesan kunjungan di layanan mitra terdekat.</p><div class="row"><button class="btn primary grow" data-act="gotoFacilities">Pesan jadwal</button><button class="btn light grow" data-act="qr">' + ICON.qr + 'Kartu kunjungan</button></div>') + '</div>');
    out.push('<div class="quick">' + quick('risk', ICON.pulse, 'Cek risiko', 'Asesmen 1 menit') + quick('gotoAssistant', ICON.chat, 'Tanya asisten', 'Jawaban cepat') +
      quick('gotoCounsel', ICON.user, 'Konselor', 'Bicara dengan manusia') + quick('gotoLearn', ICON.book, 'Belajar', 'HIV, IMS, PrEP, U=U') + '</div>');
    if (h.notifs.length) {
      out.push('<div class="card stack-sm"><div class="sec-h"><h3>Pemberitahuan</h3><button class="btn ghost sm" data-act="notifs">Lihat semua</button></div><div class="list">' +
        h.notifs.slice(0, 3).map(function (n) { return '<div class="item"><span class="dot ' + (n.read ? 'muted' : 'warn') + '" style="margin-top:7px"></span><div class="grow"><b class="small">' + esc(n.title) + '</b><p class="small muted">' + esc(n.body) + '</p></div></div>'; }).join('') + '</div></div>');
    }
    return out.join('');
  }
  function quick(act, icon, t, d) { return '<button data-act="' + act + '"><span class="qi">' + icon + '</span><span><b>' + t + '</b><small>' + d + '</small></span></button>'; }
  function skeleton() { return '<div class="skel" style="height:48px;width:60%"></div><div class="skel" style="height:150px"></div><div class="skel" style="height:110px"></div>'; }

  /* ================= LAYANAN ================= */
  var PURPOSE_SERVICE = { tes_hiv: 'tes_hiv', tes_ims: 'tes_ims', prep: 'prep', pep: 'pep', ambil_arv: 'arv', viral_load: 'viral_load', konseling: 'konseling' };

  function loadLayanan() {
    Promise.all([
      S.facilities ? Promise.resolve(S.facilities) : capi('public.facilities'),
      capi('client.appts'), capi('client.referrals')
    ]).then(function (r) { S.facilities = r[0]; S.appts = r[1]; S.refs = r[2]; if (S.tab === 'layanan') render(); }, T.err);
  }

  function viewLayanan() {
    var seg = S.layananSeg;
    var out = ['<div class="page-h"><h1>Layanan</h1><p>Fasyankes publik, swasta, dan komunitas di jejaring.</p></div><div class="seg">' + [['fasyankes', 'Cari layanan'], ['jadwal', 'Jadwalku'], ['rujukan', 'Rujukan']].map(function (x) {
      return '<button data-act="layananSeg" data-seg="' + x[0] + '" class="' + (seg === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'];
    if (seg === 'fasyankes') {
      var f = S.facFilter;
      out.push('<div class="chips">' + [['', 'Semua'], ['publik', 'Publik'], ['swasta', 'Swasta'], ['komunitas', 'Komunitas']].map(function (x) {
        return '<button class="chip ' + (f.sektor === x[0] ? 'on' : '') + '" data-act="facSektor" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>');
      out.push('<label class="field"><span>Layanan yang dicari</span><select class="input" data-act-change="facLayanan"><option value="">Semua layanan</option>' +
        Object.keys(L.layanan).map(function (k) { return '<option value="' + k + '"' + (f.layanan === k ? ' selected' : '') + '>' + L.layanan[k] + '</option>'; }).join('') + '</select></label>');
      if (f.layanan === 'pep') out.push('<div class="card warn small"><b>PEP itu darurat.</b> Jika kejadian berisiko kurang dari 72 jam lalu, datang hari ini juga ke layanan PEP atau IGD — jangan menunggu jadwal.</div>');
      if (!S.facilities) out.push(skeleton());
      else {
        var list = S.facilities.filter(function (x) { return (!f.sektor || x.sektor === f.sektor) && (!f.layanan || x.layanan.indexOf(f.layanan) !== -1); });
        if (!list.length) out.push('<div class="card empty"><b>Tidak ada layanan yang cocok</b>Coba ubah filter sektor atau layanan.</div>');
        list.forEach(function (x) {
          out.push('<div class="card stack-sm"><div class="row"><h3 class="grow">' + esc(x.nama) + '</h3><span class="tag ' + esc(x.sektor) + '">' + lab('sektor', x.sektor) + '</span></div>' +
            '<p class="small muted">' + esc(x.alamat) + (x.kab_kota ? ', ' + esc(x.kab_kota) : '') + '</p>' +
            (x.jam ? '<p class="small">' + esc(x.jam) + '</p>' : '') +
            '<div class="row-wrap">' + x.layanan.map(function (l) { return '<span class="tag muted">' + lab('layanan', l) + '</span>'; }).join('') + '</div>' +
            (x.kontak ? '<p class="tiny muted">Kontak: ' + esc(x.kontak) + '</p>' : '') +
            '<button class="btn" data-act="book" data-id="' + esc(x.facility_id) + '">Pesan jadwal</button></div>');
        });
      }
      out.push('<div class="card soft stack-sm"><h3>Notifikasi pasangan anonim</h3><p class="small">Ajak pasangan tes tanpa menyebut namamu.</p><div><button class="btn sm primary" data-act="partner">Buat pesan</button></div></div>');
      out.push('<div class="card soft stack-sm"><h3>Panduan tes HIV mandiri</h3><p class="small">Langkah demi langkah dan apa yang dilakukan sesudahnya.</p><div><button class="btn sm primary" data-act="article" data-topic="Tes mandiri">Buka panduan</button></div></div>');
    } else if (seg === 'jadwal') {
      if (!S.appts) out.push('<div class="empty">Memuat…</div>');
      else if (!S.appts.length) out.push('<div class="empty">Belum ada jadwal. <button class="btn ghost" data-act="layananSeg" data-seg="fasyankes">Cari layanan</button></div>');
      else S.appts.slice().reverse().forEach(function (a) {
        var canEdit = a.status === 'dipesan' || a.status === 'terlewat';
        out.push('<div class="card stack-sm"><div class="row"><h3 class="grow">' + lab('purpose', a.purpose) + '</h3><span class="tag ' + (a.status === 'terlewat' ? 'warn' : a.status === 'batal' ? 'muted' : '') + '">' + lab('appt', a.status) + '</span></div>' +
          '<p class="small">' + T.fmtDate(a.date) + ' · ' + lab('slot', a.slot) + ' · ' + esc(a.facility) + '</p>' +
          '<div class="row-wrap">' + (canEdit ? '<button class="btn sm light" data-act="reschedule" data-id="' + esc(a.appt_id) + '">Jadwal ulang</button>' : '') +
          (a.status === 'dipesan' ? '<button class="btn sm ghost" data-act="cancelAppt" data-id="' + esc(a.appt_id) + '">Batalkan</button><button class="btn sm" data-act="qr">Kartu kunjungan</button>' : '') +
          (a.status === 'hadir' ? '<button class="btn sm light" data-act="feedback" data-id="' + esc(a.facility_id) + '">Beri umpan balik</button>' : '') + '</div></div>');
      });
    } else {
      if (!S.refs) out.push('<div class="empty">Memuat…</div>');
      else if (!S.refs.length) out.push('<div class="empty">Belum ada rujukan.</div>');
      else S.refs.forEach(function (r) {
        out.push('<div class="card stack-sm"><div class="row"><h3 class="grow">' + lab('ref', r.type) + '</h3><span class="tag">' + lab('refStatus', r.status) + '</span></div>' +
          '<p class="small">Ke: ' + esc(r.to) + '</p><p class="tiny muted">Dari: ' + esc(r.from) + ' · ' + T.fmtDate(r.created_at) + '</p></div>');
      });
      out.push('<button class="btn light" data-act="transfer">Minta pindah fasyankes</button>');
    }
    return out.join('');
  }

  function facilityById(id) { return (S.facilities || []).filter(function (f) { return f.facility_id === id; })[0]; }
  function maxDate() { var d = new Date(); d.setDate(d.getDate() + 90); return d.toISOString().slice(0, 10); }

  function openBooking(fid) {
    var f = facilityById(fid); if (!f) return;
    var purposes = Object.keys(L.purpose).filter(function (p) { return p === 'kontrol' || f.layanan.indexOf(PURPOSE_SERVICE[p]) !== -1; });
    T.modal('Pesan jadwal', '<p class="small"><b>' + esc(f.nama) + '</b><br><span class="muted">' + esc(f.jam || '') + '</span></p>' +
      '<form class="stack" data-form="book"><input type="hidden" name="facility_id" value="' + esc(f.facility_id) + '">' +
      '<label class="field"><span>Keperluan</span><select class="input" name="purpose">' + purposes.map(function (p) { return '<option value="' + p + '">' + L.purpose[p] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Tanggal</span><input class="input" type="date" name="date" min="' + T.todayStr() + '" max="' + maxDate() + '" required></label>' +
      '<label class="field"><span>Waktu</span><select class="input" name="slot">' + Object.keys(L.slot).map(function (s) { return '<option value="' + s + '">' + L.slot[s] + '</option>'; }).join('') + '</select></label>' +
      '<p class="tiny muted">Tunjukkan kartu kunjungan (QR) saat tiba. Petugas hanya melihat data yang kamu izinkan.</p>' +
      '<button class="btn primary" type="submit">Pesan</button></form>');
  }

  /* ================= TERAPI ================= */
  function loadTerapi() { capi('client.therapy').then(function (t) { S.therapy = t; if (S.tab === 'terapi') render(); }, T.err); }

  function weekHtml(week) {
    var today = T.todayStr();
    return '<div class="week">' + week.map(function (d) {
      var cls = d.taken === true ? 'on' : (d.taken === false ? 'miss' : '');
      return '<button data-act="dose" data-date="' + d.date + '" data-taken="' + (d.taken === true ? '0' : '1') + '" aria-label="' + T.fmtDate(d.date) + (d.taken ? ' tercatat' : ' belum tercatat') + '">' +
        '<span class="c ' + cls + (d.date === today ? ' today' : '') + '">' + (d.taken ? ICON.check : '') + '</span>' + T.dayName(d.date) + '</button>';
    }).join('') + '</div>';
  }

  function viewTerapi() {
    var t = S.therapy, out = ['<div class="page-h"><h1>Catatan kesehatan</h1><p>Catatan pribadimu dan tanda dari petugas. Hasil lab lengkap tersimpan di fasyankes.</p></div>'];
    if (!t) return out.join('') + skeleton();
    var care = t.care, inTx = care && care.in_terapi, p = S.home ? S.home.profile : {};
    out.push('<div class="card stack-sm"><span class="eyebrow">Status layanan</span><h2>' + lab('status', p.status) + '</h2>' +
      (care ? '<div class="kv"><span>Layanan utama</span><b>' + esc(care.facility) + '</b></div><div class="kv"><span>Kunjungan berikutnya</span><b class="' + (care.days_left < 0 ? 'warn-text' : '') + '">' + T.fmtDate(care.next_date) + (care.next_purpose ? ' · ' + lab('purpose', care.next_purpose) : '') + '</b></div>' : '') +
      '<div class="row-wrap" style="margin-top:6px"><button class="btn sm" data-act="gotoFacilities">Pesan kunjungan</button>' + (care ? '<button class="btn sm light" data-act="transfer">Pindah fasyankes</button>' : '') + '</div></div>');
    if (inTx || p.dose_time) {
      var n = t.week.filter(function (d) { return d.taken === true; }).length;
      out.push('<div class="card stack"><div class="sec-h"><h3>Catatan 7 hari</h3><span class="tag muted">' + n + '/7</span></div>' + weekHtml(t.week) +
        '<p class="tiny muted">Ketuk lingkaran untuk mencatat atau membatalkan. Catatan ini milikmu dan hanya dilihat pihak yang kamu izinkan.</p></div>');
    }
    if (inTx) {
      var vl = care.vl_flag;
      out.push('<div class="card ' + (vl === 'tersupresi' ? 'soft' : '') + ' stack-sm"><span class="eyebrow">Viral load &amp; U=U</span><h2 class="' + (vl === 'tersupresi' ? 'ok-text' : vl ? 'warn-text' : '') + '">' + (vl ? lab('vl', vl) : 'Belum ada tanda') + '</h2>' +
        (vl === 'tersupresi' ? '<p class="small">Viral load-mu ditandai tersupresi (' + T.fmtDate(care.vl_flag_date) + '). Jika tetap tersupresi secara konsisten, HIV tidak menular melalui hubungan seksual (U=U). Terus minum obatmu.</p>' :
          vl ? '<p class="small">Belum tersupresi. Ini sering terjadi di awal pengobatan atau saat dosis terlewat. Bicarakan dengan petugas — kamu tidak sendirian.</p>' :
          '<p class="small muted">Petugas akan menandai status ini setelah ada hasil pemeriksaan. Angka lengkap tersimpan di fasyankesmu.</p>') + '</div>');
    }
    out.push('<div class="card stack"><h3>Keluhan atau efek samping</h3>' +
      '<form class="stack-sm" data-form="sideEffect"><textarea class="input" name="text" maxlength="500" placeholder="Ceritakan yang kamu rasakan" aria-label="Keluhan" required></textarea>' +
      '<div class="row"><select class="input grow" name="severity" aria-label="Tingkat keluhan"><option value="ringan">Ringan</option><option value="sedang">Sedang</option><option value="berat">Berat</option></select><button class="btn" type="submit">Catat</button></div></form>' +
      (t.side_effects.length ? '<div class="list">' + t.side_effects.map(function (s) { return '<div class="item small"><span class="tag ' + (s.severity === 'berat' ? 'danger' : s.severity === 'sedang' ? 'warn' : 'muted') + '">' + esc(s.severity) + '</span><div class="grow"><p>' + esc(s.text) + '</p><p class="tiny muted">' + T.fmtDateTime(s.at) + '</p></div></div>'; }).join('') + '</div>' : '') +
      '<p class="tiny muted">Keluhan berat seperti ruam luas, kulit atau mata kuning, atau sesak: segera ke fasyankes atau IGD.</p></div>');
    out.push('<div class="card stack-sm"><h3>Riwayat kunjungan layanan</h3>' + (t.outcomes.length ? t.outcomes.map(function (o) {
      return '<div class="kv"><span>' + T.fmtDate(o.date) + ' · ' + esc(o.facility) + '</span><b>' + lab('pathwayClient', o.pathway) + '</b></div>'; }).join('') : '<p class="small muted">Belum ada kunjungan yang ditandai petugas.</p>') + '</div>');
    return out.join('');
  }

  /* ================= RUANG AMAN ================= */
  function loadAman() {
    var jobs = [S.edu ? Promise.resolve(S.edu) : capi('public.edu')];
    if (S.amanSeg === 'konselor') jobs.push(capi('client.counselList').then(function (c) { S.counsel = c; }));
    if (S.amanSeg === 'sebaya') jobs.push(capi('client.peerList', { room: S.peerRoom }).then(function (p) { S.peers = p; }));
    Promise.all(jobs).then(function (r) { S.edu = r[0]; if (S.tab === 'aman') render(); }, T.err);
  }

  function viewAman() {
    var seg = S.amanSeg, out = ['<div class="page-h"><h1>Ruang aman</h1><p>Tanya, cerita, dan belajar tanpa dihakimi.</p></div><div class="seg">' + [['asisten', 'Asisten'], ['konselor', 'Konselor'], ['sebaya', 'Sebaya'], ['belajar', 'Belajar']].map(function (x) {
      return '<button data-act="amanSeg" data-seg="' + x[0] + '" class="' + (seg === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>'];
    if (seg === 'asisten') {
      out.push('<div class="card stack"><p class="tiny muted">Asisten otomatis dengan jawaban terkurasi — bukan pengganti tenaga kesehatan. Darurat: 112.</p>' +
        '<div class="stack-sm" id="ai-log">' + S.aiLog.map(function (m) {
          return '<div class="bubble ' + (m.me ? 'me' : 'bot') + '">' + esc(m.text) + '</div>' + (m.escalate ? '<div><button class="btn sm light" data-act="gotoCounsel">Bicara dengan konselor</button></div>' : '');
        }).join('') + '</div>' +
        '<div class="row-wrap">' + ['Apa itu PEP?', 'Aku lupa minum obat', 'Apa arti U=U?', 'Di mana tes HIV?', 'Tanda IMS'].map(function (q) { return '<button class="chip outline-brand" data-act="askChip" data-q="' + esc(q) + '">' + q + '</button>'; }).join('') + '</div>' +
        '<form class="row" data-form="ask"><input class="input grow" name="q" placeholder="Tulis pertanyaan…" maxlength="300" autocomplete="off" required><button class="btn primary" type="submit">Kirim</button></form>' +
        '<button class="btn light" data-act="risk">Cek risiko mandiri</button></div>');
    } else if (seg === 'konselor') {
      out.push('<div class="card stack"><h3>Pesan baru untuk konselor</h3><form class="stack-sm" data-form="counselOpen">' +
        '<select class="input" name="topic"><option>Baru tahu status</option><option>Pengobatan</option><option>Pasangan &amp; keluarga</option><option>Pencegahan</option><option>Perasaan &amp; kesehatan mental</option><option>Lainnya</option></select>' +
        '<textarea class="input" name="text" maxlength="1000" placeholder="Ceritakan apa yang ingin kamu bicarakan…" required></textarea>' +
        '<button class="btn primary" type="submit">Kirim ke konselor</button></form><p class="tiny muted">Dibalas di jam layanan. Pesan disimpan terenkripsi. Jika dalam bahaya, hubungi 112.</p></div>');
      if (!S.counsel) out.push('<div class="empty">Memuat…</div>');
      else S.counsel.forEach(function (t) {
        out.push('<div class="card stack"><div class="row"><h3 class="grow">' + esc(t.topic) + '</h3><span class="tag ' + (t.status === 'dibalas' ? '' : 'muted') + '">' + lab('ticket', t.status) + '</span></div>' +
          '<div class="stack-sm">' + t.messages.map(function (m) { return '<div class="bubble ' + (m.from === 'client' ? 'me' : 'bot') + '">' + esc(m.text) + '</div>'; }).join('') + '</div>' +
          (t.status !== 'selesai' ? '<form class="row" data-form="counselSend"><input type="hidden" name="ticket_id" value="' + esc(t.ticket_id) + '"><input class="input grow" name="text" placeholder="Balas…" maxlength="1000" required><button class="btn" type="submit">Kirim</button></form>' : '') + '</div>');
      });
    } else if (seg === 'sebaya') {
      out.push('<div class="chips">' + Object.keys(L.room).map(function (r) { return '<button class="chip ' + (S.peerRoom === r ? 'on' : '') + '" data-act="room" data-room="' + r + '">' + L.room[r] + '</button>'; }).join('') + '</div>');
      out.push('<form class="card stack-sm" data-form="peerPost"><textarea class="input" name="text" maxlength="600" placeholder="Bagikan cerita atau semangat (tampil dengan nama panggilanmu setelah dimoderasi)…" required></textarea><button class="btn" type="submit">Kirim</button></form>');
      if (!S.peers) out.push('<div class="empty">Memuat…</div>');
      else if (!S.peers.length) out.push('<div class="empty">Belum ada tulisan di ruang ini.</div>');
      else S.peers.forEach(function (p) { out.push('<div class="card stack-sm"><b class="small">' + esc(p.alias) + '</b><p class="pre">' + esc(p.text) + '</p><span class="tiny muted">' + T.fmtDate(p.created_at) + '</span></div>'); });
    } else {
      if (!S.edu) out.push('<div class="empty">Memuat…</div>');
      else out.push('<div class="grid-2">' + S.edu.map(function (e) { return '<button class="card stack-sm" style="text-align:left;cursor:pointer" data-act="article" data-id="' + esc(e.edu_id) + '"><span class="tag">' + esc(e.topic) + '</span><b>' + esc(e.title) + '</b></button>'; }).join('') + '</div>');
    }
    return out.join('');
  }

  function ask(q) {
    S.aiLog.push({ me: true, text: q });
    render();
    T.api('public.faq', { q: q }).then(function (r) {
      S.aiLog.push({ me: false, text: r.answer, escalate: r.escalate });
      if (S.tab === 'aman') { render(); var l = $('#ai-log'); if (l) l.lastElementChild.scrollIntoView({ block: 'nearest' }); }
    }, T.err);
  }

  /* ================= modal-modal ================= */
  function openQR() {
    var body = T.modal('Kartu kunjungan', '<div class="empty">Membuat kode…</div>', { noFocus: true });
    capi('client.visitToken').then(function (v) {
      var img = '';
      try { var q = window.qrcode(0, 'M'); q.addData(v.qr); q.make(); img = '<img alt="Kode QR kunjungan" style="image-rendering:pixelated" src="' + q.createDataURL(8, 2) + '">'; } catch (e) { img = ''; }
      var c = S.home ? S.home.consent : null;
      body.innerHTML = '<div class="qr-box">' + img + '</div><div class="code-big">' + esc(v.code) + '</div>' +
        '<p class="small muted" style="text-align:center">Tunjukkan ke petugas atau pendamping. Berlaku sampai ' + T.fmtDateTime(v.expires_at) + '. Kode lama otomatis tidak berlaku.</p>' +
        (c ? '<div class="card soft stack-sm"><span class="label-cap">Yang bisa dilihat petugas</span>' + ['publik', 'swasta', 'komunitas'].map(function (p) {
          var on = Object.keys(c[p]).filter(function (k) { return c[p][k]; }).map(function (k) { return L.category[k]; });
          return '<p class="small"><b>' + lab('sektor', p) + ':</b> ' + (on.length ? esc(on.join(', ')) : 'tidak ada') + '</p>'; }).join('') +
          '<button class="btn sm light" data-act="consent">Ubah izin data</button></div>' : '');
    }, function (e) { body.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; });
  }

  var RISK_Q = [
    ['kondom', 'Dalam 3 bulan terakhir, pernah berhubungan seks (vaginal/anal) tanpa kondom?'],
    ['pasangan', 'Punya lebih dari satu pasangan seks, atau pasangan yang status HIV-nya tidak kamu ketahui?'],
    ['pasangan_hiv', 'Punya pasangan dengan HIV yang belum minum obat teratur atau viral load-nya belum tersupresi?'],
    ['jarum', 'Pernah berbagi jarum atau alat suntik?'],
    ['ims_riwayat', 'Pernah didiagnosis IMS dalam 12 bulan terakhir?'],
    ['gejala_ims', 'Saat ini ada luka, benjolan, cairan tidak biasa dari kelamin, atau nyeri saat kencing?'],
    ['paparan72', 'Dalam 72 jam terakhir ada kejadian berisiko (kondom robek, kekerasan seksual, tertusuk jarum bekas)?'],
    ['tes_6bln', 'Pernah tes HIV dalam 6 bulan terakhir?']
  ];
  function openRisk() {
    T.modal('Cek risiko mandiri', '<p class="small muted">Jawabanmu disimpan terenkripsi. Tidak ada jawaban yang salah.</p><form class="stack" data-form="risk">' +
      RISK_Q.map(function (q) { return '<label class="check"><input type="checkbox" name="' + q[0] + '"><span>' + q[1] + '</span></label>'; }).join('') +
      '<button class="btn primary" type="submit">Lihat hasil</button></form>', { noFocus: true });
  }

  function openArticle(e) {
    T.modal(e.title, '<span class="tag">' + esc(e.topic) + '</span><p class="pre">' + esc(e.body) + '</p>', { noFocus: true });
  }

  function openNotifs() {
    var body = T.modal('Pemberitahuan', '<div class="empty">Memuat…</div>', { noFocus: true });
    capi('client.notifs').then(function (list) {
      body.innerHTML = list.length ? '<div class="list">' + list.map(function (n) {
        return '<div class="item"><span class="dot ' + (n.read ? 'info' : 'warn') + '" style="margin-top:6px"></span><div class="grow"><b class="small">' + esc(n.title) + '</b><p class="small">' + esc(n.body) + '</p><p class="tiny muted">' + T.fmtDateTime(n.created_at) + '</p></div></div>'; }).join('') + '</div>'
        : '<div class="empty">Belum ada pemberitahuan.</div>';
      if (list.some(function (n) { return !n.read; })) capi('client.notifsRead').then(function () { updateBadge(0); if (S.home) S.home.unread = 0; });
    }, T.err);
  }

  function openSettings() {
    var p = S.home ? S.home.profile : {};
    T.modal('Profil & pengaturan',
      '<div class="card soft stack-sm"><span class="label-cap">ID samaran</span><div class="row"><b class="grow" style="font-size:18px;letter-spacing:.06em">' + esc(p.client_id) + '</b><button class="btn sm light" data-act="copy" data-text="' + esc(p.client_id) + '">Salin</button></div>' +
      (p.pendamping ? '<p class="small">Pendamping: ' + esc(p.pendamping) + '</p>' : '<p class="small muted">Belum terhubung dengan pendamping. Tunjukkan kartu kunjunganmu ke pendamping untuk terhubung.</p>') + '</div>' +
      '<form class="stack" data-form="profile"><label class="field"><span>Nama panggilan</span><input class="input" name="alias" maxlength="30" value="' + esc(p.alias) + '"></label>' +
      '<label class="field"><span>Jam pengingat harian</span><input class="input" type="time" name="dose_time" value="' + esc(p.dose_time || '') + '"></label>' +
      '<div class="row"><div class="grow"><b class="small">Mode samaran</b><p class="tiny muted">Nama & ikon berubah menjadi "' + esc(CFG.DISCREET_NAME) + '", istilah sensitif disembunyikan.</p></div>' +
      '<button type="button" class="switch" role="switch" aria-label="Mode samaran" aria-checked="' + (discreet() ? 'true' : 'false') + '" data-act="toggleSwitch" id="sw-discreet"></button></div>' +
      '<button class="btn primary" type="submit">Simpan profil</button></form>' +
      '<div class="stack-sm"><button class="btn light" data-act="consent">Izin berbagi data</button>' +
      '<button class="btn light" data-act="enableNotif">Aktifkan notifikasi perangkat</button>' +
      '<button class="btn light" data-act="changePin">Ganti PIN</button>' +
      '<button class="btn light" data-act="logout">Keluar dari akun</button>' +
      '<button class="btn ghost danger-text" data-act="deleteAccount">Hapus akun &amp; semua data</button></div>' +
      '<p class="tiny muted">Tip: pasang ' + esc(appName()) + ' ke layar utama dari menu browser. Aplikasi terkunci otomatis setelah ' + (CFG.LOCK_AFTER_MINUTES || 5) + ' menit tidak dibuka.</p>', { noFocus: true });
  }

  function openConsent() {
    var c = JSON.parse(JSON.stringify(S.home.consent));
    var body = T.modal('Izin berbagi data', '<p class="small muted">Pilih data yang boleh dilihat tiap pihak. Petugas hanya bisa membuka datamu setelah memindai kartu kunjunganmu atau ada rujukan aktif. Ubah kapan saja.</p>' +
      Object.keys(L.party).map(function (p) {
        return '<div class="card stack-sm"><h3>' + L.party[p] + '</h3>' + Object.keys(L.category).map(function (k) {
          return '<div class="row"><span class="grow small">' + L.category[k] + '</span><button type="button" class="switch" role="switch" aria-label="' + esc(L.party[p] + ': ' + L.category[k]) + '" aria-checked="' + (c[p][k] ? 'true' : 'false') + '" data-act="consentToggle" data-p="' + p + '" data-k="' + k + '"></button></div>'; }).join('') + '</div>';
      }).join('') + '<button class="btn primary" data-act="saveConsent">Simpan izin</button>', { noFocus: true });
    body._consent = c;
  }

  /* ================= notifikasi perangkat & pengingat ================= */
  function systemNotify(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    var opts = { body: body, icon: 'assets/img/icon-192.png', tag: 'temanii', silent: false };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function (r) { r.showNotification(title, opts); }).catch(function () {});
    else try { new Notification(title, opts); } catch (e) { /* abaikan */ }
  }

  setInterval(function () {
    if (!S.inApp || !S.home) return;
    var p = S.home.profile, care = S.home.care;
    if (!care || !care.in_terapi || !p.dose_time || S.home.dose_today === true) return;
    var now = new Date(), hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    if (hm >= p.dose_time && Store.get('remindedDate', '') !== T.todayStr()) {
      Store.set('remindedDate', T.todayStr());
      T.toast('Pengingat harian: jangan lupa catatan hari ini.');
      systemNotify('Pengingat harian', 'Waktunya catatan harianmu.');
    }
  }, 30000);
  setInterval(function () { if (S.inApp && !document.hidden) refreshHome(true); }, 5 * 60000);

  /* ================= aksi ================= */
  var A = {
    authMode: function (el) { showAuth(el.dataset.mode); },
    copy: function (el) {
      var t = el.dataset.text;
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { T.toast('Disalin.'); }, function () { T.toast('Salin manual: ' + t); });
    },
    afterRecovery: function () { if (!$('#saved').checked) return T.toast('Centang dulu bahwa kamu sudah menyimpannya.', true); enterApp(); },
    forget: function () { Store.setClientToken(''); showAuth('masuk'); },
    tab: function (el) { go(el.dataset.tab); },
    quickExit: function () {
      Store.set('hiddenAt', 0);
      document.body.innerHTML = '';
      window.location.replace(CFG.QUICK_EXIT_URL || 'https://www.google.com');
    },
    notifs: openNotifs, settings: openSettings, qr: openQR, risk: openRisk,
    book: function (el) { openBooking(el.dataset.id); },
    consent: function () { if (S.home) openConsent(); },
    consentToggle: function (el) {
      var body = el.closest('.modal-body'), on = el.getAttribute('aria-checked') !== 'true';
      el.setAttribute('aria-checked', on ? 'true' : 'false');
      body._consent[el.dataset.p][el.dataset.k] = on;
    },
    saveConsent: function (el) {
      var body = el.closest('.modal-body');
      T.busy(el, capi('client.consent', { consent: body._consent })).then(function (c) { S.home.consent = c; T.closeModal(el); T.toast('Izin tersimpan.'); });
    },
    toggleSwitch: function (el) { el.setAttribute('aria-checked', el.getAttribute('aria-checked') === 'true' ? 'false' : 'true'); },
    dose: function (el) {
      var taken = el.dataset.taken === '1';
      T.busy(el, capi('client.dose', { date: el.dataset.date, taken: taken })).then(function (week) {
        if (S.therapy) S.therapy.week = week;
        if (el.dataset.date === T.todayStr() && S.home) S.home.dose_today = taken;
        render(); if (taken) T.toast('Tercatat. Kerja bagus!');
      });
    },
    reschedule: function (el) {
      var id = el.dataset.id;
      T.modal('Jadwal ulang', '<form class="stack" data-form="reschedule"><input type="hidden" name="appt_id" value="' + esc(id) + '">' +
        '<label class="field"><span>Tanggal baru</span><input class="input" type="date" name="date" min="' + T.todayStr() + '" max="' + maxDate() + '" required></label>' +
        '<label class="field"><span>Waktu</span><select class="input" name="slot">' + Object.keys(L.slot).map(function (s) { return '<option value="' + s + '">' + L.slot[s] + '</option>'; }).join('') + '</select></label>' +
        '<button class="btn primary" type="submit">Simpan jadwal baru</button></form>');
    },
    cancelAppt: function (el) {
      if (!window.confirm('Batalkan jadwal ini?')) return;
      T.busy(el, capi('client.cancelAppt', { appt_id: el.dataset.id })).then(function () { T.toast('Jadwal dibatalkan.'); loadLayanan(); refreshHome(true); });
    },
    feedback: function (el) {
      var f = facilityById(el.dataset.id) || { nama: '' };
      T.modal('Umpan balik layanan', '<p class="small"><b>' + esc(f.nama) + '</b> · anonim</p><form class="stack" data-form="feedback"><input type="hidden" name="facility_id" value="' + esc(el.dataset.id) + '">' +
        '<label class="field"><span>Nilai (1–5)</span><select class="input" name="rating"><option value="5">5 — Sangat baik</option><option value="4">4</option><option value="3">3</option><option value="2">2</option><option value="1">1 — Buruk</option></select></label>' +
        '<label class="check"><input type="checkbox" name="stigma_free" checked> Saya dilayani tanpa stigma atau diskriminasi</label>' +
        '<textarea class="input" name="comment" maxlength="500" placeholder="Komentar (opsional)"></textarea><button class="btn primary" type="submit">Kirim</button></form>', { noFocus: true });
    },
    transfer: function () {
      var go2 = function () {
        var fs = S.facilities.filter(function (f) { return f.layanan.indexOf('arv') !== -1; });
        T.modal('Pindah fasyankes', '<p class="small muted">Permintaanmu dikirim sebagai rujukan ke fasyankes tujuan di jejaring.</p><form class="stack" data-form="transfer">' +
          '<label class="field"><span>Fasyankes tujuan</span><select class="input" name="facility_id" required>' + fs.map(function (f) { return '<option value="' + esc(f.facility_id) + '">' + esc(f.nama) + ' (' + lab('sektor', f.sektor) + ')</option>'; }).join('') + '</select></label>' +
          '<textarea class="input" name="reason" maxlength="300" placeholder="Alasan (opsional), mis. pindah domisili"></textarea><button class="btn primary" type="submit">Kirim permintaan</button></form>', { noFocus: true });
      };
      if (S.facilities) go2(); else capi('public.facilities').then(function (f) { S.facilities = f; go2(); }, T.err);
    },
    partner: function (el) {
      T.busy(el, capi('client.partner')).then(function (r) {
        var body = T.modal('Pesan untuk pasangan', '<p class="small muted">Kirim lewat aplikasi pesanmu sendiri. Pesan ini tidak menyebut namamu.</p><textarea class="input" id="pmsg" rows="6">' + esc(r.message) + '</textarea>' +
          '<div class="row"><button class="btn grow" data-act="copyMsg">Salin</button>' + (navigator.share ? '<button class="btn primary grow" data-act="shareMsg">Bagikan</button>' : '') + '</div>', { noFocus: true });
        return body;
      });
    },
    copyMsg: function () { var t = $('#pmsg').value; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { T.toast('Pesan disalin.'); }, function () { $('#pmsg').select(); }); },
    shareMsg: function () { navigator.share({ text: $('#pmsg').value }).catch(function () {}); },
    article: function (el) {
      var find = function () {
        var e = S.edu.filter(function (x) { return el.dataset.id ? x.edu_id === el.dataset.id : x.topic === el.dataset.topic; })[0];
        if (e) openArticle(e); else T.toast('Materi belum tersedia.', true);
      };
      if (S.edu) find(); else capi('public.edu').then(function (e) { S.edu = e; find(); }, T.err);
    },
    layananSeg: function (el) { S.layananSeg = el.dataset.seg; render(); },
    facSektor: function (el) { S.facFilter.sektor = el.dataset.v; render(); },
    amanSeg: function (el) { S.amanSeg = el.dataset.seg; render(); loadAman(); },
    room: function (el) { S.peerRoom = el.dataset.room; S.peers = null; render(); loadAman(); },
    askChip: function (el) { ask(el.dataset.q); },
    gotoFacilities: function () { T.closeAllModals(); S.layananSeg = 'fasyankes'; go('layanan'); },
    gotoAppts: function () { T.closeAllModals(); S.layananSeg = 'jadwal'; go('layanan'); },
    gotoRefs: function () { T.closeAllModals(); S.layananSeg = 'rujukan'; go('layanan'); },
    gotoCounsel: function () { T.closeAllModals(); S.amanSeg = 'konselor'; go('aman'); },
    gotoAssistant: function () { S.amanSeg = 'asisten'; go('aman'); },
    gotoLearn: function () { S.amanSeg = 'belajar'; go('aman'); },
    gotoPep: function () { T.closeAllModals(); S.layananSeg = 'fasyankes'; S.facFilter = { sektor: '', layanan: 'pep' }; go('layanan'); },
    gotoPrep: function () { T.closeAllModals(); S.layananSeg = 'fasyankes'; S.facFilter = { sektor: '', layanan: 'prep' }; go('layanan'); },
    gotoTest: function () { T.closeAllModals(); S.layananSeg = 'fasyankes'; S.facFilter = { sektor: '', layanan: 'tes_hiv' }; go('layanan'); },
    enableNotif: function () {
      if (!('Notification' in window)) return T.toast('Perangkat ini tidak mendukung notifikasi.', true);
      Notification.requestPermission().then(function (p) { T.toast(p === 'granted' ? 'Notifikasi aktif. Isinya selalu netral.' : 'Notifikasi tidak diizinkan.', p !== 'granted'); });
    },
    changePin: function () {
      T.modal('Ganti PIN', '<form class="stack" data-form="changePin" autocomplete="off">' +
        '<label class="field"><span>PIN lama</span><input class="input pin-input" name="old_pin" type="password" inputmode="numeric" maxlength="6" required></label>' +
        '<label class="field"><span>PIN baru</span><input class="input pin-input" name="new_pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" required></label>' +
        '<button class="btn primary" type="submit">Simpan PIN</button></form>');
    },
    logout: function (el) {
      T.busy(el, capi('client.logout').catch(function () {})).then(function () { Store.setClientToken(''); T.closeAllModals(); showAuth('masuk'); });
    },
    deleteAccount: function () {
      T.modal('Hapus akun', '<div class="card warn small">Semua datamu — jadwal, hasil tes, catatan terapi, pesan konseling — akan dihapus permanen dan tidak bisa dikembalikan.</div>' +
        '<form class="stack" data-form="deleteAccount" autocomplete="off"><label class="field"><span>Masukkan PIN untuk konfirmasi</span><input class="input pin-input" name="pin" type="password" inputmode="numeric" maxlength="6" required></label>' +
        '<button class="btn danger" type="submit">Hapus permanen</button></form>');
    }
  };

  var F = {
    login: function (f, d, btn) {
      T.busy(btn, T.api('client.login', { client_id: d.client_id, pin: d.pin })).then(function (r) {
        Store.setClientToken(r.token); Store.set('lastId', d.remember ? r.client_id : ''); enterApp();
      });
    },
    register: function (f, d, btn) {
      if (d.pin !== d.pin2) return T.toast('PIN tidak sama.', true);
      T.busy(btn, T.api('client.register', { pin: d.pin, alias: d.alias })).then(function (r) {
        Store.setClientToken(r.token); Store.set('lastId', r.client_id); showRecovery(r);
      });
    },
    recover: function (f, d, btn) {
      T.busy(btn, T.api('client.recover', d)).then(function (r) { Store.setClientToken(r.token); Store.set('lastId', r.client_id); showRecovery(r); });
    },
    unlock: function (f, d, btn) { T.busy(btn, capi('client.unlock', { pin: d.pin })).then(enterApp); },
    book: function (f, d, btn) {
      if (d.purpose === 'pep' && !window.confirm('PEP darurat sebaiknya tidak menunggu jadwal. Tetap pesan jadwal? (Sebaiknya datang hari ini.)')) return;
      T.busy(btn, capi('client.book', d)).then(function () { T.closeModal(f); T.toast('Jadwal dipesan.'); S.layananSeg = 'jadwal'; loadLayanan(); refreshHome(true); });
    },
    reschedule: function (f, d, btn) {
      T.busy(btn, capi('client.reschedule', d)).then(function () { T.closeModal(f); T.toast('Jadwal diperbarui.'); if (S.tab === 'layanan') loadLayanan(); refreshHome(true); });
    },
    feedback: function (f, d, btn) { T.busy(btn, capi('client.feedback', d)).then(function () { T.closeModal(f); T.toast('Terima kasih atas umpan balikmu.'); }); },
    transfer: function (f, d, btn) { T.busy(btn, capi('client.transfer', d)).then(function () { T.closeModal(f); T.toast('Permintaan pindah terkirim.'); S.layananSeg = 'rujukan'; go('layanan'); }); },
    sideEffect: function (f, d, btn) {
      T.busy(btn, capi('client.sideEffect', d)).then(function (r) {
        T.toast(r.severity === 'berat' ? 'Tercatat. Pendampingmu diberi tahu — pertimbangkan segera ke fasyankes.' : 'Tercatat.');
        loadTerapi();
      });
    },
    ask: function (f, d) { f.reset(); ask(d.q); },
    counselOpen: function (f, d, btn) { T.busy(btn, capi('client.counselOpen', d)).then(function () { T.toast('Pesan terkirim ke konselor.'); S.counsel = null; loadAman(); }); },
    counselSend: function (f, d, btn) { T.busy(btn, capi('client.counselSend', d)).then(function () { loadAman(); }); },
    peerPost: function (f, d, btn) { T.busy(btn, capi('client.peerPost', { room: S.peerRoom, text: d.text })).then(function () { f.reset(); T.toast('Terkirim. Tulisanmu tampil setelah dimoderasi.'); }); },
    risk: function (f, d, btn) {
      var ans = {}; RISK_Q.forEach(function (q) { ans[q[0]] = !!d[q[0]]; });
      T.busy(btn, capi('client.risk', { answers: ans })).then(function (r) {
        var body = f.closest('.modal-body');
        var acts = { pep: ['gotoPep', 'Cari layanan PEP sekarang'], prep: ['gotoPrep', 'Cari layanan PrEP'], tes_hiv: ['gotoTest', 'Pesan tes HIV'], tes_ims: ['gotoFacilities', 'Pesan tes IMS'] };
        body.innerHTML = '<div class="card ' + (r.level === 'darurat' ? 'warn' : 'soft') + ' stack-sm"><span class="label-cap">Tingkat risiko</span><h2>' + lab('risk', r.level) + '</h2></div>' +
          r.recommendations.map(function (x) { return '<div class="card stack-sm"><p class="small">' + esc(x.text) + '</p>' + (acts[x.key] ? '<div><button class="btn sm ' + (x.key === 'pep' ? 'danger' : 'primary') + '" data-act="' + acts[x.key][0] + '">' + acts[x.key][1] + '</button></div>' : '') + '</div>'; }).join('') +
          '<p class="tiny muted">Hasil ini bukan diagnosis. Hanya tes yang bisa memastikan status HIV/IMS.</p>';
        refreshHome(true);
      });
    },
    profile: function (f, d, btn) {
      var disc = $('#sw-discreet').getAttribute('aria-checked') === 'true';
      T.busy(btn, capi('client.profile', { alias: d.alias, dose_time: d.dose_time, discreet: disc })).then(function () {
        applyDiscreet(disc); T.closeModal(f); T.toast('Profil tersimpan.'); enterApp();
      });
    },
    changePin: function (f, d, btn) { T.busy(btn, capi('client.pin', d)).then(function () { T.closeModal(f); T.toast('PIN diganti.'); }); },
    deleteAccount: function (f, d, btn) {
      if (!window.confirm('Yakin menghapus akun dan semua data secara permanen?')) return;
      T.busy(btn, capi('client.delete', { pin: d.pin })).then(function () {
        Store.setClientToken(''); Store.set('lastId', ''); T.closeAllModals(); showAuth('daftar'); T.toast('Akun dan seluruh datamu sudah dihapus.');
      });
    }
  };

  T.bindActions(A, F);
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-act-change="facLayanan"]')) { S.facFilter.layanan = e.target.value; render(); }
  });

  /* ================= mulai ================= */
  applyDiscreet(discreet());
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  if (Store.clientToken()) showLock(); else showAuth('masuk');
})();
