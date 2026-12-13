/* Temanii — Portal Konselor */
(function () {
  'use strict';
  var Staff = window.Staff;
  Staff.boot(['konselor'], 'Portal Konselor', [{ id: 'konseling', label: 'Telekonseling' }, { id: 'moderasi', label: 'Moderasi sebaya' }], function (id, c) {
    if (id === 'konseling') Staff.counselView(c);
    if (id === 'moderasi') Staff.modView(c);
  });
  Staff.bind({}, {});
})();
