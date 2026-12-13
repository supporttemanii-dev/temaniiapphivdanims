/* Temanii — halaman masuk staf & ganti kata sandi pertama kali. */
(function () {
  'use strict';
  var T = window.TM, Store = T.Store, $ = T.$;
  var root = $('#root');
  var force = /ganti=1/.test(location.search) && Store.staffToken();

  function render() {
    root.innerHTML = '<div class="center-screen"><div class="auth-card stack">' +
      '<div class="row"><div class="logo">' + T.ICON.logo + '</div><div><div class="app-name">Temanii · Portal staf</div><div class="tiny muted">Tenaga kesehatan, pendamping, konselor, koordinator</div></div></div>' +
      (force ?
        '<form class="card stack" data-form="change"><h2>Ganti kata sandi</h2><p class="small muted">Wajib saat pertama masuk atau setelah direset admin. Minimal 10 karakter.</p>' +
        '<label class="field"><span>Kata sandi sementara</span><input class="input" type="password" name="old_password" autocomplete="current-password" required></label>' +
        '<label class="field"><span>Kata sandi baru</span><input class="input" type="password" name="new_password" minlength="10" autocomplete="new-password" required></label>' +
        '<label class="field"><span>Ulangi kata sandi baru</span><input class="input" type="password" name="new_password2" minlength="10" autocomplete="new-password" required></label>' +
        '<button class="btn primary" type="submit">Simpan &amp; lanjut</button></form>'
        :
        '<form class="card stack" data-form="login"><h2>Masuk</h2>' +
        '<label class="field"><span>Email</span><input class="input" type="email" name="email" autocomplete="username" required></label>' +
        '<label class="field"><span>Kata sandi</span><input class="input" type="password" name="password" autocomplete="current-password" required></label>' +
        '<button class="btn primary" type="submit">Masuk</button>' +
        '<p class="tiny muted">Lupa kata sandi? Hubungi admin program untuk reset. Sesi berakhir saat browser ditutup.</p></form>') +
      '<p class="tiny muted" style="text-align:center"><a href="index.html">Kembali ke beranda</a></p></div></div>';
  }

  T.bindActions({}, {
    login: function (f, d, btn) {
      T.busy(btn, T.api('staff.login', d)).then(function (r) {
        Store.setStaffToken(r.token);
        if (r.user.must_change) { force = true; history.replaceState(null, '', 'staf.html?ganti=1'); render(); return; }
        location.href = ({ nakes: 'nakes.html', pendamping: 'pendamping.html', konselor: 'konselor.html' })[r.user.role] || 'koordinator.html';
      });
    },
    change: function (f, d, btn) {
      if (d.new_password !== d.new_password2) return T.toast('Kata sandi baru tidak sama.', true);
      T.busy(btn, T.api('staff.password', { old_password: d.old_password, new_password: d.new_password }, Store.staffToken())).then(function () {
        return T.api('staff.me', {}, Store.staffToken());
      }).then(function (me) {
        location.href = ({ nakes: 'nakes.html', pendamping: 'pendamping.html', konselor: 'konselor.html' })[me.role] || 'koordinator.html';
      });
    }
  });
  T.onSessionExpired(function () { Store.setStaffToken(''); force = false; render(); });
  render();
})();
