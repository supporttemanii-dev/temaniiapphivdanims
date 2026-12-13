/* Temanii — utilitas bersama untuk semua portal. */
(function () {
  'use strict';
  var CFG = window.TEMANII_CONFIG || {};

  /* ---------- penyimpanan token ---------- */
  var Store = {
    clientToken: function () { return localStorage.getItem('tm_ct') || ''; },
    setClientToken: function (t) { if (t) localStorage.setItem('tm_ct', t); else localStorage.removeItem('tm_ct'); },
    staffToken: function () { return sessionStorage.getItem('tm_st') || ''; },
    setStaffToken: function (t) { if (t) sessionStorage.setItem('tm_st', t); else sessionStorage.removeItem('tm_st'); },
    get: function (k, d) { try { var v = localStorage.getItem('tm_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('tm_' + k, JSON.stringify(v)); } catch (e) { /* abaikan */ } }
  };

  /* ---------- panggilan API ---------- */
  var sessionHandler = null;
  function api(action, data, token) {
    if (!CFG.API_URL || CFG.API_URL.indexOf('GANTI_DENGAN') !== -1) {
      return Promise.reject(new Error('API_URL belum diatur di assets/js/config.js.'));
    }
    return fetch(CFG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: action, data: data || {}, token: token || '' }),
      redirect: 'follow'
    }).then(function (r) {
      if (!r.ok) throw new Error('Server tidak merespons (' + r.status + ').');
      return r.json();
    }, function () {
      throw new Error('Tidak ada koneksi. Periksa internet lalu coba lagi.');
    }).then(function (j) {
      if (!j.ok) {
        var e = new Error(j.error || 'Terjadi kesalahan.');
        if (/Sesi berakhir/.test(j.error || '') && sessionHandler) sessionHandler();
        throw e;
      }
      return j.data;
    });
  }

  /* ---------- DOM ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg, isErr) {
    var w = $('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
    var t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.textContent = msg;
    w.appendChild(t);
    setTimeout(function () { t.remove(); }, isErr ? 6000 : 3500);
  }
  function err(e) { toast(e && e.message ? e.message : String(e), true); }

  var modalStack = [];
  function modal(title, bodyHtml, opts) {
    opts = opts || {};
    var back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="modal' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="modal-head"><h2>' + esc(title) + '</h2><button class="icon-btn" data-close aria-label="Tutup">' + ICON.x + '</button></div>' +
      '<div class="modal-body stack">' + bodyHtml + '</div></div>';
    back.addEventListener('click', function (e) {
      if (e.target === back || e.target.closest('[data-close]')) closeModal(back);
    });
    document.body.appendChild(back);
    modalStack.push({ el: back, onClose: opts.onClose });
    var f = back.querySelector('input,select,textarea'); if (f && !opts.noFocus) setTimeout(function () { f.focus(); }, 50);
    return back.querySelector('.modal-body');
  }
  function closeModal(el) {
    var i = modalStack.length - 1;
    if (el) for (i = modalStack.length - 1; i >= 0; i--) if (modalStack[i].el === el || modalStack[i].el.contains(el)) break;
    if (i < 0) return;
    var m = modalStack.splice(i, 1)[0];
    m.el.remove();
    if (m.onClose) m.onClose();
  }
  function closeAllModals() { while (modalStack.length) closeModal(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modalStack.length) closeModal(); });

  /** Jalankan janji sambil menonaktifkan tombol. Jika gagal: tampilkan galat dan hentikan rantai .then berikutnya. */
  function busy(btn, promise) {
    var label;
    if (btn) { btn.disabled = true; label = btn.innerHTML; btn.innerHTML = 'Memproses…'; }
    return Promise.resolve(promise).then(function (v) { if (btn) { btn.disabled = false; btn.innerHTML = label; } return v; },
      function (e) { if (btn) { btn.disabled = false; btn.innerHTML = label; } err(e); return new Promise(function () {}); });
  }

  /** Pendelegasian event: [data-act="nama"] → handlers.nama(el, ev); form[data-form="nama"] → forms.nama(form, data, submitBtn). */
  function bindActions(handlers, forms) {
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (el && handlers[el.dataset.act]) { e.preventDefault(); handlers[el.dataset.act](el, e); }
    });
    document.addEventListener('submit', function (e) {
      var f = e.target.closest('form[data-form]');
      if (f && forms[f.dataset.form]) {
        e.preventDefault();
        var data = {};
        new FormData(f).forEach(function (v, k) { data[k] = typeof v === 'string' ? v.trim() : v; });
        $$('input[type=checkbox]', f).forEach(function (c) { if (c.name) data[c.name] = c.checked; });
        forms[f.dataset.form](f, data, f.querySelector('[type=submit]'));
      }
    });
  }

  /* ---------- format ---------- */
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function fmtDate(s) {
    if (!s) return '—';
    var m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return esc(s);
    if (String(s).length > 10) { var d = new Date(s); return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); }
    return parseInt(m[3], 10) + ' ' + BULAN[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }
  function fmtDateTime(s) {
    if (!s) return '—';
    var d = new Date(s);
    return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear() + ', ' + String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  }
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dayName(s) { return ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][new Date(s + 'T00:00:00').getDay()]; }

  var L = {
    slot: { pagi: 'Pagi', siang: 'Siang', sore: 'Sore' },
    purpose: { tes_hiv: 'Tes HIV', tes_ims: 'Tes IMS', prep: 'PrEP', pep: 'PEP (darurat)', ambil_arv: 'Ambil obat', kontrol: 'Kontrol', viral_load: 'Cek viral load', konseling: 'Konseling' },
    appt: { dipesan: 'Terjadwal', hadir: 'Hadir', terlewat: 'Terlewat', batal: 'Dibatalkan' },
    sektor: { publik: 'Publik', swasta: 'Swasta', komunitas: 'Komunitas' },
    layanan: { tes_hiv: 'Tes HIV', tes_ims: 'Tes IMS', prep: 'PrEP', pep: 'PEP', arv: 'ARV', viral_load: 'Viral load', konseling: 'Konseling', tes_mandiri: 'Tes mandiri' },
    ref: { tes_hiv: 'Tes HIV', tes_ims: 'Tes IMS', konfirmasi: 'Tes konfirmasi', inisiasi_arv: 'Inisiasi ARV', prep: 'PrEP', pep: 'PEP', viral_load: 'Viral load',
      pindah_layanan: 'Pindah layanan', pendampingan: 'Pendampingan', psikososial: 'Dukungan psikososial', lainnya: 'Lainnya' },
    refStatus: { terkirim: 'Terkirim', diterima: 'Diterima', selesai: 'Selesai', batal: 'Dibatalkan' },
    status: { belum_diketahui: 'Belum ada catatan', negatif: 'Negatif', negatif_berisiko: 'Negatif berisiko', perlu_konfirmasi: 'Perlu tes konfirmasi', perlu_tes_ulang: 'Perlu tes ulang', dalam_terapi: 'Dalam terapi' },
    pathway: { pencegahan: 'Pencegahan (negatif berisiko)', negatif: 'Negatif — edukasi', perlu_konfirmasi: 'Perlu tes konfirmasi', tes_ulang: 'Tes ulang', mulai_terapi: 'Mulai terapi', lanjut_terapi: 'Lanjut terapi', rujuk_lanjut: 'Dirujuk lanjut' },
    pathwayClient: { pencegahan: 'Rencana pencegahan', negatif: 'Edukasi & tes berkala', perlu_konfirmasi: 'Pemeriksaan lanjutan', tes_ulang: 'Tes ulang', mulai_terapi: 'Mulai pengobatan', lanjut_terapi: 'Lanjut pengobatan', rujuk_lanjut: 'Dirujuk ke layanan lain' },
    vl: { tersupresi: 'Tersupresi', belum_tersupresi: 'Belum tersupresi' },
    risk: { rendah: 'Rendah', sedang: 'Sedang', tinggi: 'Tinggi', darurat: 'Darurat (≤ 72 jam)' },
    signal: { kontrol_terlewat: 'Jadwal kontrol terlewat', telat_ambil_obat: 'Terlambat kunjungan ambil obat', ltfu: 'Lost to follow-up', dosis_kosong: 'Tidak ada catatan dosis', rujukan_tertahan: 'Rujukan tertahan' },
    room: { umum: 'Umum', baru_tahu: 'Baru tahu status', pengobatan: 'Seputar pengobatan', keluarga: 'Keluarga & pasangan' },
    ticket: { menunggu: 'Menunggu balasan', dibalas: 'Dibalas', selesai: 'Selesai' },
    role: { admin: 'Admin', koordinator: 'Koordinator', nakes: 'Tenaga kesehatan', pendamping: 'Pendamping', konselor: 'Konselor' },
    party: { pendamping: 'Pendamping komunitas', publik: 'Fasyankes publik (Puskesmas/RSUD)', swasta: 'Klinik/RS/lab swasta', komunitas: 'Layanan komunitas' },
    category: { jadwal: 'Jadwal, kunjungan & rujukan', risiko: 'Jawaban cek risiko', tes: 'Status & jalur layanan', terapi: 'Pengobatan, kepatuhan & tanda viral load' }
  };
  function lab(group, key) { return esc((L[group] && L[group][key]) || key || '—'); }

  /* ---------- ikon (garis, tanpa emoji) ---------- */
  function svg(p, s) { return '<svg width="' + (s || 22) + '" height="' + (s || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  var ICON = {
    logo: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 12a4 4 0 0 1 4-4h4a4 4 0 0 1 0 8h-1"/><path d="M18 12a4 4 0 0 1-4 4h-4a4 4 0 0 1 0-8h1"/></svg>',
    note: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 3h9l3 3v15H6z"/><path d="M9 10h6M9 14h6"/></svg>',
    home: svg('<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>'),
    pin: svg('<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
    pill: svg('<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-35 12 12)"/><path d="M9.5 8.5l5 7"/>'),
    shield: svg('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>'),
    bell: svg('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', 20),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12a7 7 0 0 0 .1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z"/>', 20),
    exit: svg('<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>', 16),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>', 20),
    qr: svg('<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2"/>'),
    scan: svg('<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M4 12h16"/>', 26),
    chat: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
    check: svg('<path d="M5 12l5 5 9-10"/>', 18),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    cal: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', 20),
    pulse: svg('<path d="M3 12h4l2-5 4 10 2-5h6"/>', 20),
    book: svg('<path d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z"/><path d="M5 16a4 4 0 0 1 4-4h10"/>', 20),
    user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', 20),
    send: svg('<path d="M4 12l16-8-6 16-3-7z"/>', 18),
    arrow: svg('<path d="M9 6l6 6-6 6"/>', 18),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 18)
  };

  window.TM = { CFG: CFG, Store: Store, api: api, onSessionExpired: function (fn) { sessionHandler = fn; },
    $: $, $$: $$, esc: esc, toast: toast, err: err, modal: modal, closeModal: closeModal, closeAllModals: closeAllModals,
    busy: busy, bindActions: bindActions, fmtDate: fmtDate, fmtDateTime: fmtDateTime, todayStr: todayStr, dayName: dayName,
    L: L, lab: lab, ICON: ICON };
})();
