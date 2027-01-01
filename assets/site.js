(function () {
  var nav = document.querySelector('.nav');
  var btn = nav && nav.querySelector('.nav-toggle');
  if (!btn) return;

  function setOpen(open) {
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  btn.addEventListener('click', function () {
    setOpen(!nav.classList.contains('open'));
  });
  nav.querySelector('.nav-links').addEventListener('click', function (e) {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('click', function (e) {
    if (!nav.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !nav.classList.contains('open')) return;
    setOpen(false);
    btn.focus();
  });
})();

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
      els[i].setAttribute('role', 'img');
      els[i].setAttribute('aria-label', n + ' GitHub stars');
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

(function () {
  var containers = document.querySelectorAll('.docs-sidebar, .docs-mobile-body');
  if (!containers.length) return;

  var STORE_KEY = 'bloodchat_side_groups_v1';
  var savedState = {};
  try {
    var raw = sessionStorage.getItem(STORE_KEY);
    if (raw) savedState = JSON.parse(raw) || {};
  } catch (e) {}

  function saveState() {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(savedState));
    } catch (e) {}
  }

  var desktopInput = null;

  for (var c = 0; c < containers.length; c++) {
    (function (container, idx) {
      var groups = Array.prototype.slice.call(container.querySelectorAll('.side-group'));
      if (!groups.length) return;

      var searchWrap = document.createElement('div');
      searchWrap.className = 'side-search-wrap';
      searchWrap.innerHTML =
        '<div class="side-search-box">' +
          '<input type="search" class="side-search-input" placeholder="Filter docs & modules..." aria-label="Filter documentation menu" autocomplete="off" spellcheck="false" />' +
          '<span class="side-search-kbd" aria-hidden="true">/</span>' +
          '<button type="button" class="side-search-clear" aria-label="Clear filter">&times;</button>' +
        '</div>';
      container.insertBefore(searchWrap, container.firstChild);

      var emptyMsg = document.createElement('div');
      emptyMsg.className = 'side-empty';
      emptyMsg.textContent = 'No matching docs or modules.';
      container.appendChild(emptyMsg);

      var input = searchWrap.querySelector('.side-search-input');
      var kbd = searchWrap.querySelector('.side-search-kbd');
      var clearBtn = searchWrap.querySelector('.side-search-clear');
      if (container.classList.contains('docs-sidebar')) {
        desktopInput = input;
      }

      var items = [];

      for (var g = 0; g < groups.length; g++) {
        (function (group, gIdx) {
          var titleEl = group.querySelector('.side-title');
          var navEl = group.querySelector('.side-nav');
          if (!titleEl || !navEl) return;

          var titleText = titleEl.textContent.trim();
          var links = Array.prototype.slice.call(navEl.querySelectorAll('a'));
          var count = links.length;
          var hasActive = !!navEl.querySelector('a[aria-current="page"]');

          if (hasActive) group.classList.add('has-active');

          var isModulesGroup = /modules/i.test(titleText);
          if (isModulesGroup || count >= 7) {
            navEl.classList.add('side-nav-scroll');
          }
          for (var l = 0; l < links.length; l++) {
            if (/^(ext-|pkg\/)/.test(links[l].textContent.trim())) {
              links[l].classList.add('is-module');
            }
          }

          var navId = 'side-nav-' + idx + '-' + gIdx;
          navEl.id = navId;

          var defaultOpen = hasActive || titleText === 'Overview';
          var open = hasActive
            ? true
            : (typeof savedState[titleText] === 'boolean' ? savedState[titleText] : defaultOpen);

          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'side-toggle';
          btn.setAttribute('aria-controls', navId);
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
          btn.innerHTML =
            '<span></span>' +
            '<span class="side-toggle-meta">' +
              '<span class="side-count">' + count + '</span>' +
              '<span class="side-chev" aria-hidden="true">&#9656;</span>' +
            '</span>';

          btn.firstChild.textContent = titleText;
          titleEl.parentNode.replaceChild(btn, titleEl);
          navEl.hidden = !open;

          btn.addEventListener('click', function () {
            var next = btn.getAttribute('aria-expanded') !== 'true';
            btn.setAttribute('aria-expanded', next ? 'true' : 'false');
            navEl.hidden = !next;
            savedState[titleText] = next;
            saveState();
          });

          items.push({
            group: group,
            title: titleText,
            btn: btn,
            nav: navEl,
            lis: Array.prototype.slice.call(navEl.querySelectorAll('li')),
            countEl: btn.querySelector('.side-count'),
            total: count
          });
        })(groups[g], g);
      }

      function applyFilter() {
        var q = input.value.trim().toLowerCase();
        var hasQ = q.length > 0;
        clearBtn.classList.toggle('show', hasQ);
        if (kbd) kbd.style.display = hasQ ? 'none' : '';

        var totalMatches = 0;
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          if (!hasQ) {
            it.group.hidden = false;
            for (var j = 0; j < it.lis.length; j++) it.lis[j].hidden = false;
            it.countEl.textContent = String(it.total);
            var isOpen = it.btn.getAttribute('aria-expanded') === 'true';
            it.nav.hidden = !isOpen;
            continue;
          }

          var groupMatches = 0;
          var titleMatch = it.title.toLowerCase().indexOf(q) !== -1;
          for (var k = 0; k < it.lis.length; k++) {
            var li = it.lis[k];
            var txt = li.textContent.toLowerCase();
            var match = titleMatch || txt.indexOf(q) !== -1;
            li.hidden = !match;
            if (match) groupMatches++;
          }

          it.group.hidden = groupMatches === 0;
          it.nav.hidden = groupMatches === 0;
          it.countEl.textContent = groupMatches + '/' + it.total;
          totalMatches += groupMatches;
        }

        emptyMsg.classList.toggle('show', hasQ && totalMatches === 0);
      }

      input.addEventListener('input', applyFilter);
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          input.value = '';
          applyFilter();
          input.blur();
        }
      });
      clearBtn.addEventListener('click', function () {
        input.value = '';
        applyFilter();
        input.focus();
      });
    })(containers[c], c);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || !desktopInput) return;
    var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
    if (window.innerWidth <= 900) return;
    e.preventDefault();
    desktopInput.focus();
    desktopInput.select();
  });
})();

(function () {
  var frame = document.querySelector('.phone-embed-frame');
  if (!frame) return;
  window.addEventListener('message', function (e) {
    if (e.source !== frame.contentWindow || !e.data || e.data.type !== 'bc-phone-height') return;
    var h = Number(e.data.height);
    if (h >= 600 && h <= 2400) {
      frame.style.height = h + 'px';
    }
  });
})();

(function () {
  function openLinkedFaq() {
    var el = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (!el || !el.matches('details.faq')) return;
    el.open = true;
    el.scrollIntoView();
  }
  openLinkedFaq();
  window.addEventListener('hashchange', openLinkedFaq);
})();
