/**
 * 相对 aidc 站点根的路径前缀（根页 ''，room-planning/ 下为 '../'）
 */
(function (global) {
  'use strict';

  function siteRootPrefix() {
    const parts = global.location.pathname.split('/').filter(Boolean);
    if (parts.length && parts[parts.length - 1].includes('.')) parts.pop();
    let depth = parts.length;
    if (parts[0] === 'aidc') depth -= 1;
    return depth > 0 ? '../'.repeat(depth) : '';
  }

  function fromSiteRoot(rel) {
    return `${siteRootPrefix()}${String(rel || '').replace(/^\//, '')}`;
  }

  global.AidcRpPath = { siteRootPrefix, fromSiteRoot };
})(typeof window !== 'undefined' ? window : globalThis);
