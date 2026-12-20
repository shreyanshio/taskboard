(function () {
  try {
    var saved = localStorage.getItem('tb_theme');
    var pref = saved === 'dark' || saved === 'system' ? saved : 'light';
    var resolved =
      pref === 'system'
        ? window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light'
        : pref;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.style.colorScheme = resolved;
    var color = resolved === 'dark' ? '#0C1012' : '#F1F3ED';
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      metas[i].setAttribute('content', color);
    }
  } catch (e) {
    // Storage unavailable; keep default light theme attribute.
  }
})();
