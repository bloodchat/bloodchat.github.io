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
            '<span>' + titleText + '</span>' +
            '<span class="side-toggle-meta">' +
              '<span class="side-count">' + count + '</span>' +
              '<span class="side-chev" aria-hidden="true">&#9656;</span>' +
            '</span>';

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
  var root = document.querySelector('[data-bc-composer]');
  if (!root) return;

  var state = {
    lang: 'blood',
    crypto: 'audited',
    transport: 'compose',
    exts: {
      identity: true,
      dm: false,
      rooms: true,
      directory: false,
      sync: true,
      files: false,
      media: true
    }
  };

  var EXT_ORDER = ['identity', 'dm', 'rooms', 'directory', 'sync', 'files', 'media'];
  var EXT_META = {
    identity:  { blood: 'ext.Identity.default()',           c: 'BC_EXT_IDENTITY',  rust: 'Ext::Identity',  proto: 'bc/identity/1' },
    dm:        { blood: 'ext.Dm.default()',                 c: 'BC_EXT_DM',        rust: 'Ext::Dm',        proto: 'bc/dm/1' },
    rooms:     { blood: 'ext.Rooms.with_mls()',             c: 'BC_EXT_ROOMS_MLS', rust: 'Ext::RoomsMls',  proto: 'bc/rooms/1' },
    directory: { blood: 'ext.Directory.signed_only()',      c: 'BC_EXT_DIRECTORY', rust: 'Ext::Directory', proto: 'bc/directory/1' },
    sync:      { blood: 'ext.Sync.bsqlite("app.db")',       c: 'BC_EXT_SYNC',      rust: 'Ext::Sync',      proto: 'bc/sync/1' },
    files:     { blood: 'ext.Files.blake2b_chunked()',      c: 'BC_EXT_FILES',     rust: 'Ext::Files',     proto: 'bc/files/1' },
    media:     { blood: 'ext.Media.sframe()',               c: 'BC_EXT_MEDIA',     rust: 'Ext::Media',     proto: 'bc/media/1' }
  };

  var PRESETS = {
    default: {
      crypto: 'audited',
      transport: 'compose',
      exts: { identity: true, dm: false, rooms: true, directory: false, sync: true, files: false, media: true }
    },
    journalist: {
      crypto: 'audited',
      transport: 'i2p',
      exts: { identity: true, dm: true, rooms: true, directory: false, sync: true, files: true, media: false }
    },
    simnet: {
      crypto: 'sim',
      transport: 'simnet',
      exts: { identity: true, dm: true, rooms: true, directory: false, sync: true, files: false, media: false }
    }
  };

  var codeEl = root.querySelector('[data-composer-code]');
  var gClearnet = root.querySelector('[data-g-clearnet]');
  var gPq = root.querySelector('[data-g-pq]');
  var gProtos = root.querySelector('[data-g-protos]');
  var copyBtn = root.querySelector('[data-copy-code]');
  var runBtn = root.querySelector('[data-sim-run]');
  var traceBox = root.querySelector('[data-composer-trace]');
  var traceOut = root.querySelector('[data-trace-out]');

  function activeExts() {
    return EXT_ORDER.filter(function (k) { return !!state.exts[k]; });
  }

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function genPlainCode() {
    var exts = activeExts();
    if (state.lang === 'blood') {
      var cryptoLine = state.crypto === 'audited'
        ? '    bloodchat.Crypto.Audited,'
        : (state.crypto === 'std' ? '    bloodchat.Crypto.Std,' : '    bloodchat.Crypto.Sim(seed: 0xB100D),');

      var transportBlock = '';
      if (state.transport === 'compose') {
        transportBlock =
          '    bloodchat.Transport.Compose(\n' +
          '        p2p: bloodchat.P2p.direct(),\n' +
          '        relay: bloodchat.I2pRelay.sam("127.0.0.1:7656"),\n' +
          '    ),';
      } else if (state.transport === 'i2p') {
        transportBlock = '    bloodchat.Transport.I2pRelayOnly(sam: "127.0.0.1:7656"),';
      } else if (state.transport === 'p2p') {
        transportBlock = '    bloodchat.Transport.DirectOnly(bind: "0.0.0.0:0"),';
      } else {
        transportBlock = '    bloodchat.Transport.SimNet(latency_ms: 12, drop_rate: 0.01),';
      }

      var extLines = exts.length
        ? exts.map(function (k) { return '        .with_extension(' + EXT_META[k].blood + ')'; }).join('\n') + '\n'
        : '        // core transport only (no extensions enabled)\n';

      return (
        'provide {\n' +
        cryptoLine + '\n' +
        transportBlock + '\n' +
        '} {\n' +
        '    let node = bloodchat.Core.new(cfg)\n' +
        extLines +
        '        .start()?\n' +
        '}'
      );
    }

    if (state.lang === 'c') {
      var cCrypto = state.crypto === 'audited'
        ? 'BC_CRYPTO_OPENSSL35_FIPS'
        : (state.crypto === 'std' ? 'BC_CRYPTO_STD_DEV' : 'BC_CRYPTO_SIM');
      var cRouting = state.transport === 'compose'
        ? 'BC_ROUTE_DIRECT_THEN_I2P'
        : (state.transport === 'i2p' ? 'BC_ROUTE_I2P_ONLY' : (state.transport === 'p2p' ? 'BC_ROUTE_DIRECT_ONLY' : 'BC_ROUTE_SIMNET'));
      var cFlags = exts.length
        ? exts.map(function (k) { return EXT_META[k].c; }).join(' | ')
        : '0';

      return (
        '#include "bloodchat.h"\n\n' +
        'bc_config_t cfg = bc_config_default();\n' +
        'cfg.crypto_provider = ' + cCrypto + ';\n' +
        'cfg.routing_policy  = ' + cRouting + ';\n' +
        (state.transport === 'compose' || state.transport === 'i2p'
          ? 'cfg.i2p_sam_addr    = "127.0.0.1:7656";\n'
          : '') +
        'cfg.extensions_mask = ' + cFlags + ';\n\n' +
        'bc_node_t *node = NULL;\n' +
        'if (bc_node_start(&cfg, &node) != BC_OK) {\n' +
        '    return 1;\n' +
        '}'
      );
    }

    var rCrypto = state.crypto === 'audited'
      ? 'CryptoProvider::AuditedOpenSsl35'
      : (state.crypto === 'std' ? 'CryptoProvider::StdDev' : 'CryptoProvider::SimDeterministic');
    var rRouting = state.transport === 'compose'
      ? 'RoutingPolicy::DirectThenI2p("127.0.0.1:7656")'
      : (state.transport === 'i2p' ? 'RoutingPolicy::I2pRelayOnly("127.0.0.1:7656")' : (state.transport === 'p2p' ? 'RoutingPolicy::DirectOnly' : 'RoutingPolicy::SimNet'));
    var rExts = exts.length
      ? exts.map(function (k) { return '    .extension(' + EXT_META[k].rust + ')'; }).join('\n') + '\n'
      : '';

    return (
      'use bloodchat_ffi::{NodeBuilder, CryptoProvider, RoutingPolicy, Ext};\n\n' +
      'let node = NodeBuilder::new()\n' +
      '    .crypto(' + rCrypto + ')\n' +
      '    .routing(' + rRouting + ')\n' +
      rExts +
      '    .start()?;'
    );
  }

  function highlight(code) {
    var html = escHtml(code);
    html = html.replace(/(\/\/[^\n]*)/g, '<span class="tok-cm">$1</span>');
    html = html.replace(/(&quot;[^&]*&quot;|"[^"]*")/g, '<span class="tok-str">$1</span>');
    html = html.replace(/\b(provide|let|use|if|return|#include|NULL)\b/g, '<span class="tok-kw">$1</span>');
    return html;
  }

  function syncButtons() {
    root.querySelectorAll('[data-crypto]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-crypto') === state.crypto ? 'true' : 'false');
    });
    root.querySelectorAll('[data-transport]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-transport') === state.transport ? 'true' : 'false');
    });
    root.querySelectorAll('[data-ext]').forEach(function (b) {
      var k = b.getAttribute('data-ext');
      b.setAttribute('aria-pressed', state.exts[k] ? 'true' : 'false');
    });
    root.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-lang') === state.lang ? 'true' : 'false');
    });
  }

  function render() {
    syncButtons();
    var plain = genPlainCode();
    codeEl.innerHTML = highlight(plain);

    if (state.transport === 'i2p') {
      gClearnet.textContent = '0 clearnet sockets (DNS blocked)';
      gClearnet.className = 'guarantee-v accent';
    } else if (state.transport === 'simnet') {
      gClearnet.textContent = '0 OS I/O (in-memory SimNet)';
      gClearnet.className = 'guarantee-v accent';
    } else if (state.transport === 'p2p') {
      gClearnet.textContent = 'Direct LAN / TCP+UDP only';
      gClearnet.className = 'guarantee-v';
    } else {
      gClearnet.textContent = 'Direct P2P + I2P fallback';
      gClearnet.className = 'guarantee-v';
    }

    gPq.textContent = state.crypto === 'audited'
      ? 'PQNoise_XX (OpenSSL 3.5+ FIPS)'
      : (state.crypto === 'std' ? 'PQNoise_XX (std.crypto dev)' : 'PQNoise_XX (SimCrypto seed)');

    var exts = activeExts();
    gProtos.textContent = exts.length
      ? exts.length + ' active (' + exts.map(function (k) { return k; }).join(', ') + ')'
      : '0 extensions (core only)';

    if (!traceBox.hidden) renderTrace();
  }

  function renderTrace() {
    var exts = activeExts();
    var cryptoName = state.crypto === 'audited'
      ? 'OpenSSL 3.5+ FIPS 140-3 (X25519MLKEM768 + ChaCha20-Poly1305)'
      : (state.crypto === 'std' ? 'std.crypto (dev build)' : 'SimCrypto (seed=0xB100D, deterministic)');
    var transportLine = state.transport === 'i2p'
      ? '[transport] SAMv3.3 -> 127.0.0.1:7656 | I2pRelayOnly | std.sys.Dns: DENIED'
      : (state.transport === 'compose'
        ? '[transport] pkg/p2p TCP+UDP bound + SAMv3.3 -> 127.0.0.1:7656 (fallback ready)'
        : (state.transport === 'p2p'
          ? '[transport] pkg/p2p DirectOnly bound 0.0.0.0:0 (LAN/P2P mode)'
          : '[transport] SimNet virtual switch ready (0 OS sockets opened)'));
    var protoList = exts.length
      ? exts.map(function (k) { return EXT_META[k].proto; }).join(', ')
      : '(none)';

    traceOut.textContent =
      '[effects]   service Crypto -> ' + cryptoName + '\n' +
      transportLine + '\n' +
      '[linear]    Fd & SecretKeyBuf zeroize contracts verified at compile time\n' +
      '[registry]  mounted protocols: ' + protoList + '\n' +
      '[ready]     node listening · PQNoise_XX handshake armed';
  }

  root.querySelectorAll('[data-crypto]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.crypto = b.getAttribute('data-crypto');
      clearPresetHighlight();
      render();
    });
  });

  root.querySelectorAll('[data-transport]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.transport = b.getAttribute('data-transport');
      clearPresetHighlight();
      render();
    });
  });

  root.querySelectorAll('[data-ext]').forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-ext');
      state.exts[k] = !state.exts[k];
      clearPresetHighlight();
      render();
    });
  });

  root.querySelectorAll('[data-lang]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.lang = b.getAttribute('data-lang');
      render();
    });
  });

  function clearPresetHighlight() {
    root.querySelectorAll('[data-preset]').forEach(function (p) {
      p.setAttribute('aria-pressed', 'false');
    });
  }

  root.querySelectorAll('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () {
      var key = b.getAttribute('data-preset');
      var preset = PRESETS[key];
      if (!preset) return;
      state.crypto = preset.crypto;
      state.transport = preset.transport;
      EXT_ORDER.forEach(function (k) { state.exts[k] = !!preset.exts[k]; });
      root.querySelectorAll('[data-preset]').forEach(function (p) {
        p.setAttribute('aria-pressed', p === b ? 'true' : 'false');
      });
      render();
    });
  });

  copyBtn.addEventListener('click', function () {
    var txt = genPlainCode();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        copyBtn.textContent = 'Copied';
        setTimeout(function () { copyBtn.textContent = 'Copy'; }, 1500);
      }).catch(function () {});
    }
  });

  runBtn.addEventListener('click', function () {
    traceBox.hidden = false;
    renderTrace();
    runBtn.textContent = 'Re-simulate';
  });

  render();
})();
