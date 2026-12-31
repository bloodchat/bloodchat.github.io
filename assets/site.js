(function () {
  var els = document.querySelectorAll('[data-gh-stars]');
  if (!els.length) return;

  var KEY = 'bloodchat_gh_stars_v1';
  var TTL = 10 * 60 * 1000;

  function fmt(n) {
    if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(n);
  }

  function paint(n) {
    var txt = '\u2605 ' + fmt(n);
    for (var i = 0; i < els.length; i++) {
      els[i].textContent = txt;
      els[i].classList.add('ready');
    }
  }

  try {
    var raw = sessionStorage.getItem(KEY);
    if (raw) {
      var cached = JSON.parse(raw);
      if (cached && typeof cached.count === 'number' && (Date.now() - cached.ts) < TTL) {
        paint(cached.count);
        return;
      }
    }
  } catch (e) {}

  fetch('https://api.github.com/repos/bloodchat/core', {
    headers: { Accept: 'application/vnd.github+json' }
  })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || typeof d.stargazers_count !== 'number') return;
      paint(d.stargazers_count);
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ count: d.stargazers_count, ts: Date.now() }));
      } catch (e) {}
    })
    .catch(function () {});
})();
