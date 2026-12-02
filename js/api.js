/* LibraryCraft server provider: reads the dictionary from api/api.php (SQLite, MariaDB or MySQL behind PDO). */
(function () {
  'use strict';
  const LC = window.LC;
  const get = async (url) => {
    const r = await fetch(url, { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('API ' + r.status);
    return r.json();
  };
  LC.useApi = async function (base) {
    const url = (base || 'api/api.php').replace(/\?.*$/, '');
    const q = (action, extra) => url + '?action=' + action + (extra || '');
    const info = await get(q('info'));
    if (!info || !info.ok) throw new Error('Not a LibraryCraft API');
    LC.provider = {
      id: 'api',
      label: 'Server database (' + info.db + ')',
      loadIndex: () => get(q('index')),
      getLists: () => get(q('lists')),
      async getEntry(word) {
        const e = await get(q('entry', '&word=' + encodeURIComponent(word)));
        return e ? Object.assign({ word }, e) : null;
      }
    };
    return info;
  };
})();
