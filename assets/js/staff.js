/* Temanii — kerangka bersama portal staf: masuk, navigasi responsif, notifikasi, konseling, moderasi, pemindai QR. */
(function () {
  'use strict';
  var T = window.TM, $ = T.$, $$ = T.$$, esc = T.esc, lab = T.lab, ICON = T.ICON, Store = T.Store;
  var PORTAL = { nakes: 'nakes.html', pendamping: 'pendamping.html', konselor: 'konselor.html', koordinator: 'koordinator.html', admin: 'koordinator.html' };

  function sapi(action, data) { return T.api(action, data, Store.staffToken()); }
  T.onSessionExpired(function () { Store.setStaffToken(''); location.href = 'staf.html'; });

  var Staff = { api: sapi, me: null, PORTAL: PORTAL, nav: [], title: '' };

  function navHtml() {
    var me = Staff.me;
    return '<div class="brand"><div class="logo">' + ICON.logo + '</div><div><b>Temanii</b><small>' + esc(Staff.title) + '</small></div></div>' +
      '<nav aria-label="Menu portal">' + Staff.nav.map(function (n) {
        return '<button data-act="nav" data-id="' + n.id + '" class="' + (Staff.current === n.id ? 'on' : '') + '"><span>' + esc(n.label) + '</span><span class="count hidden nb-' + n.id + '"></span></button>';
      }).join('') +
      '<button data-act="staffNotifs"><span>Pemberitahuan</span><span class="count hidden nb-notif"></span></button></nav>' +
      '<div class="foot"><div><b>' + esc(me.nama) + '</b><br>' + lab('role', me.role) + (me.facility ? ' · ' + esc(me.facility.nama) : '') + '</div>' +
      '<div>Setiap akses data tercatat di audit log.</div><button data-act="staffLogout">Keluar</button></div>';
  }

  /** Pastikan masuk dan peran cocok, lalu gambar kerangka. nav: [{id,label}] */
  Staff.boot = function (roles, title, nav, onNav) {
    if (!Store.staffToken()) { location.href = 'staf.html'; return; }
    sapi('staff.me').then(function (me) {
      if (me.must_change) { location.href = 'staf.html?ganti=1'; return; }
      if (roles.indexOf(me.role) === -1) { location.href = PORTAL[me.role] || 'staf.html'; return; }
      Staff.me = me; Staff.title = title; Staff.nav = nav; Staff.onNav = onNav;
      document.body.innerHTML = '<div class="staff"><aside class="side">' + navHtml() + '</aside><div class="main-col">' +
        '<header class="topbar"><button class="icon-btn" data-act="openDrawer" aria-label="Buka menu">' + ICON.menu + '</button>' +
        '<span class="t" id="topTitle"></span><button class="icon-btn" data-act="staffNotifs" aria-label="Pemberitahuan">' + ICON.bell + '<span class="badge-dot hidden nb-notif"></span></button></header>' +
        '<main class="content" id="content"></main></div></div>';
      Staff.go(nav[0].id);
      Staff.refreshNotifs();
      setInterval(Staff.refreshNotifs, 3 * 60000);
    }, function (e) { document.body.innerHTML = '<div class="center-screen"><div class="card stack auth-card"><p>' + esc(e.message) + '</p><a class="btn" href="staf.html">Ke halaman masuk</a></div></div>'; });
  };

  Staff.go = function (id) {
    Staff.current = id;
    $$('[data-act="nav"]').forEach(function (b) { b.classList.toggle('on', b.dataset.id === id); });
    var n = Staff.nav.filter(function (x) { return x.id === id; })[0];
    var t = $('#topTitle'); if (t && n) t.textContent = n.label;
    closeDrawer();
    var c = $('#content');
    c.innerHTML = '<div class="stack"><div class="skel" style="height:28px;width:40%"></div><div class="skel" style="height:120px"></div><div class="skel" style="height:220px"></div></div>';
    window.scrollTo(0, 0);
    Staff.onNav(id, c);
  };

  Staff.badge = function (id, n) {
    $$('.nb-' + id).forEach(function (b) { b.textContent = n > 99 ? '99+' : String(n); b.classList.toggle('hidden', !n); });
  };

  Staff.refreshNotifs = function () {
    sapi('staff.notifs').then(function (l) { Staff.badge('notif', l.filter(function (n) { return !n.read; }).length); }, function () {});
  };

  function openDrawer() {
    var back = document.createElement('div'); back.className = 'drawer-back'; back.id = 'drawerBack';
    var d = document.createElement('aside'); d.className = 'drawer'; d.id = 'drawer'; d.setAttribute('aria-label', 'Menu');
    d.innerHTML = navHtml();
    back.addEventListener('click', closeDrawer);
    document.body.appendChild(back); document.body.appendChild(d);
    var f = d.querySelector('nav button'); if (f) f.focus();
  }
  function closeDrawer() { ['drawer', 'drawerBack'].forEach(function (id) { var e = document.getElementById(id); if (e) e.remove(); }); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });

  /** Judul halaman standar. */
  Staff.head = function (title, sub, actions) {
    return '<div class="page-title"><div><h1>' + title + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (actions ? '<div class="row-wrap">' + actions + '</div>' : '') + '</div>';
  };

  /* ---------- konseling (konselor & pendamping) ---------- */
  Staff.counselView = function (c) {
    sapi('counsel.queue').then(function (q) {
      Staff.badge('konseling', q.filter(function (t) { return t.status === 'menunggu'; }).length);
      c.innerHTML = Staff.head('Telekonseling', 'Pesan klien tersimpan terenkripsi. Balasan Anda memicu notifikasi netral di aplikasi klien.') +
        '<div class="cols"><div class="col-main" id="thread">' + (q.length ? '<div class="card empty"><b>Pilih percakapan</b>Percakapan terbuka ada di daftar.</div>' : '') + '</div>' +
        '<div class="col-side"><div class="card"><div class="sec-h"><h2>Percakapan terbuka</h2><span class="tag muted">' + q.length + '</span></div><div class="list" style="margin-top:8px">' + (q.length ? q.map(function (t) {
          return '<button class="item" style="width:100%;border:0;border-bottom:1px solid var(--line-2);background:none;text-align:left;cursor:pointer;font:inherit" data-act="openTicket" data-id="' + esc(t.ticket_id) + '">' +
            '<span class="dot ' + (t.status === 'menunggu' ? 'warn' : 'muted') + '" style="margin-top:7px"></span><span class="grow"><b class="small">' + esc(t.topic) + '</b><br><span class="tiny muted">' + esc(t.client_id) + ' · ' + T.fmtDateTime(t.updated_at) + '</span></span><span class="tag ' + (t.status === 'menunggu' ? 'warn' : 'muted') + '">' + lab('ticket', t.status) + '</span></button>';
        }).join('') : '<div class="empty"><b>Tidak ada percakapan terbuka</b>Pesan baru dari klien akan muncul di sini.</div>') + '</div></div></div></div>';
    }, T.err);
  };
  Staff.openTicket = function (id) {
    var box = $('#thread'); if (!box) return;
    box.innerHTML = '<div class="card"><div class="skel" style="height:160px"></div></div>';
    sapi('counsel.thread', { ticket_id: id }).then(function (t) {
      box.innerHTML = '<div class="card stack"><div class="sec-h"><h2>' + esc(t.topic) + '</h2><span class="tag muted">' + esc(t.client_id) + '</span></div>' +
        '<div class="stack-sm">' + t.messages.map(function (m) { return '<div class="bubble ' + (m.from === 'staff' ? 'me' : 'bot') + '">' + esc(m.text) + '<div class="tiny" style="opacity:.7;margin-top:4px">' + T.fmtDateTime(m.at) + '</div></div>'; }).join('') + '</div>' +
        '<form class="stack-sm" data-form="counselReply"><input type="hidden" name="ticket_id" value="' + esc(t.ticket_id) + '"><label class="field"><span>Balasan</span><textarea class="input" name="text" maxlength="1500" placeholder="Tulis balasan yang empatik dan tidak menghakimi" required></textarea></label>' +
        '<div class="row-wrap"><button class="btn primary" type="submit">' + ICON.send + 'Kirim balasan</button><button class="btn light" type="button" data-act="closeTicket" data-id="' + esc(t.ticket_id) + '">Tandai selesai</button></div></form>' +
        '<p class="tiny muted">Jika klien menyebut ingin menyakiti diri atau sedang dalam bahaya, arahkan ke 112 atau IGD terdekat dan ikuti protokol rujukan krisis lembaga Anda.</p></div>';
      box.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, T.err);
  };

  /* ---------- moderasi ruang sebaya ---------- */
  Staff.modView = function (c) {
    sapi('mod.queue').then(function (q) {
      Staff.badge('moderasi', q.length);
      c.innerHTML = Staff.head('Moderasi ruang sebaya', 'Setujui tulisan yang aman dan suportif. Tolak yang memuat identitas, nomor kontak, ujaran kebencian, atau saran medis berbahaya.') +
        (q.length ? '<div class="grid-auto">' + q.map(function (p) {
          return '<div class="card stack-sm"><div class="row"><b class="grow">' + esc(p.alias) + '</b><span class="tag muted">' + lab('room', p.room) + '</span></div><p class="pre">' + esc(p.text) + '</p><span class="tiny muted">' + T.fmtDateTime(p.created_at) + '</span>' +
            '<div class="row" style="margin-top:4px"><button class="btn sm primary" data-act="modDecide" data-id="' + esc(p.post_id) + '" data-ok="1">Setujui</button><button class="btn sm light" data-act="modDecide" data-id="' + esc(p.post_id) + '" data-ok="0">Tolak</button></div></div>';
        }).join('') + '</div>' : '<div class="card empty"><b>Tidak ada tulisan menunggu</b>Tulisan baru dari ruang sebaya akan muncul di sini.</div>');
    }, T.err);
  };

  /* ---------- pemindai QR (kamera) ---------- */
  var scanner = null;
  Staff.startScanner = function (elId, onCode) {
    if (!window.Html5Qrcode) { T.toast('Pemindai tidak tersedia. Ketik kode secara manual.', true); return; }
    Staff.stopScanner();
    scanner = new window.Html5Qrcode(elId);
    scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: 220 }, function (text) {
      Staff.stopScanner();
      onCode(text);
    }, function () {}).catch(function () { T.toast('Kamera tidak bisa dibuka. Izinkan akses kamera atau ketik kode.', true); scanner = null; });
  };
  Staff.stopScanner = function () {
    if (scanner) { var s = scanner; scanner = null; s.stop().then(function () { s.clear(); }).catch(function () {}); }
  };

  /* ---------- aksi bersama ---------- */
  Staff.actions = {
    nav: function (el) { Staff.stopScanner(); Staff.go(el.dataset.id); },
    openDrawer: openDrawer,
    staffLogout: function () { sapi('staff.logout').catch(function () {}).then(function () { Store.setStaffToken(''); location.href = 'staf.html'; }); },
    staffNotifs: function () {
      closeDrawer();
      var body = T.modal('Pemberitahuan', '<div class="skel" style="height:120px"></div>', { noFocus: true });
      sapi('staff.notifs').then(function (l) {
        body.innerHTML = l.length ? '<div class="list">' + l.map(function (n) {
          return '<div class="item"><span class="dot ' + (n.read ? 'muted' : 'warn') + '" style="margin-top:7px"></span><div class="grow"><b class="small">' + esc(n.title) + '</b><p class="small">' + esc(n.body) + '</p><p class="tiny muted">' + T.fmtDateTime(n.created_at) + '</p></div></div>'; }).join('') + '</div>'
          : '<div class="empty"><b>Belum ada pemberitahuan</b>Mandat, jadwal terlewat, dan sinyal klien akan muncul di sini.</div>';
        if (l.some(function (n) { return !n.read; })) sapi('staff.notifsRead').then(function () { Staff.badge('notif', 0); });
      }, T.err);
    },
    openTicket: function (el) { Staff.openTicket(el.dataset.id); },
    closeTicket: function (el) { T.busy(el, sapi('counsel.close', { ticket_id: el.dataset.id })).then(function () { T.toast('Percakapan ditutup.'); Staff.go(Staff.current); }); },
    modDecide: function (el) { T.busy(el, sapi('mod.decide', { post_id: el.dataset.id, approve: el.dataset.ok === '1' })).then(function () { Staff.go(Staff.current); }); }
  };
  Staff.forms = {
    counselReply: function (f, d, btn) { T.busy(btn, sapi('counsel.reply', d)).then(function () { T.toast('Balasan terkirim.'); Staff.openTicket(d.ticket_id); }); }
  };

  /** Gabungkan aksi halaman dengan aksi bersama lalu pasang. */
  Staff.bind = function (actions, forms) {
    var a = {}, f = {}, k;
    for (k in Staff.actions) a[k] = Staff.actions[k];
    for (k in actions || {}) a[k] = actions[k];
    for (k in Staff.forms) f[k] = Staff.forms[k];
    for (k in forms || {}) f[k] = forms[k];
    T.bindActions(a, f);
  };

  /* ---------- komponen tampilan bersama ---------- */
  Staff.weekHtml = function (week) {
    return '<div class="week" aria-label="Catatan dosis 7 hari dari klien">' + week.map(function (d) {
      return '<span><span class="c ' + (d.taken === true ? 'on' : d.taken === false ? 'miss' : '') + '">' + (d.taken ? ICON.check : '') + '</span>' + T.dayName(d.date) + '</span>';
    }).join('') + '</div>';
  };
  Staff.empty = function (title, text) { return '<div class="card empty"><b>' + title + '</b>' + (text || '') + '</div>'; };

  window.Staff = Staff;
})();
