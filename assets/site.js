// parseh.io -- the curtain's progress, and what GitHub says the releases are.
// The pages work without this file: the curtain scrolls and sticks by CSS
// alone, and the download links then lead to the releases page on GitHub.
(function () {
  'use strict';

  // WHERE PARSEH'S RELEASES ARE.  The one place to change when a repository
  // moves (and the plain links in index.html, downloads/index.html, 404.html).
  var REPO = 'parseh-io/Parseh';
  var ANDROID_REPO = 'parseh-io/Parseh-android';
  var api = function (repo) { return 'https://api.github.com/repos/' + repo + '/releases?per_page=100'; };

  var root = document.documentElement;
  root.classList.add('js');

  // Hide separators at line ends, retaining their space so wrapping stays stable.
  var languages = document.querySelector('.supported-languages');
  if (languages) {
    var languageItems = Array.from(languages.children);
    var updateSeparators = function () {
      var tops = languageItems.map(function (item) { return item.offsetTop; });
      languageItems.forEach(function (item, i) {
        var separator = item.querySelector('span');
        if (separator) separator.style.visibility =
          i === languageItems.length - 1 || tops[i] !== tops[i + 1] ? 'hidden' : '';
      });
    };
    var languageObserver = new ResizeObserver(updateSeparators);
    languageObserver.observe(languages);
    languageItems.forEach(function (item) { languageObserver.observe(item); });
    updateSeparators();
  }

  // ── the curtain ──────────────────────────────────────────────────────
  // It is either down or up.  One turn of the wheel, one key, one swipe sends
  // it all the way; nothing leaves it half open.
  var curtain = document.querySelector('.curtain');
  if (curtain) {
    var bar = curtain.querySelector('.bar');
    var hero = curtain.querySelector('.hero');
    var run = function () { return curtain.offsetHeight - bar.offsetHeight; };
    var set = function () {
      var r = run();
      var p = r > 0 ? Math.min(1, Math.max(0, window.scrollY / r)) : 1;
      root.style.setProperty('--p', p.toFixed(4));
      curtain.classList.toggle('rising', p > .5 && p < .98);
      curtain.classList.toggle('up', p >= .98);
      // what cannot be seen cannot be tabbed to
      if (hero) hero.inert = p >= .98;
      bar.inert = p <= .5;
    };

    var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var moving = false;     // the curtain is on its way
    var from = 0, to = 0, t0 = 0;
    var ease = function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
    var step = function (now) {
      var x = Math.min(1, (now - t0) / 620);
      window.scrollTo(0, from + (to - from) * ease(x));
      set();
      if (x < 1) requestAnimationFrame(step); else moving = false;
    };
    var send = function (up) {          // up: the curtain goes up
      if (moving) return;
      to = up ? run() : 0;
      from = window.scrollY;
      if (Math.abs(to - from) < 1) return;
      if (calm) { window.scrollTo(0, to); set(); return; }
      moving = true; t0 = performance.now();
      requestAnimationFrame(step);
    };
    var isDown = function () { return window.scrollY < 1; };
    var atSeam = function () { return window.scrollY <= run() + 1; };   // up, and the paper at its top

    // the wheel: a touchpad keeps sending turns long after the fingers have
    // left, so one gesture is every turn until a pause
    var lastTurn = 0, spent = false;
    window.addEventListener('wheel', function (e) {
      if (e.ctrlKey) return;                       // a pinch to zoom
      var now = performance.now();
      if (now - lastTurn > 140) spent = false;
      lastTurn = now;
      if (moving || spent) { e.preventDefault(); return; }
      if (e.deltaY > 0 && window.scrollY < run() - 1) { e.preventDefault(); spent = true; send(true); }
      else if (e.deltaY < 0 && atSeam() && !isDown()) { e.preventDefault(); spent = true; send(false); }
    }, {passive: false});

    window.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      var el = document.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      var down = e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey && !(el && /^(A|BUTTON)$/.test(el.tagName)));
      var up = e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Home' || (e.key === ' ' && e.shiftKey);
      if (down && window.scrollY < run() - 1) { e.preventDefault(); send(true); }
      else if (up && atSeam() && !isDown()) { e.preventDefault(); send(false); }
    });

    // a finger: the page follows it, and when it lets go between the two
    // states the curtain finishes the way it was going
    var touching = false, lastY = 0, dir = 0, settle = 0;
    var finish = function () {
      clearTimeout(settle);
      settle = setTimeout(function () {
        if (touching || moving) return;
        var y = window.scrollY;
        if (y > 1 && y < run() - 1) send(dir >= 0);
      }, 90);
    };
    window.addEventListener('touchstart', function () { touching = true; }, {passive: true});
    window.addEventListener('touchend', function () { touching = false; finish(); }, {passive: true});
    window.addEventListener('touchcancel', function () { touching = false; finish(); }, {passive: true});

    var waiting = false;
    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      if (y !== lastY) { dir = y > lastY ? 1 : -1; lastY = y; }
      if (!moving) finish();
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(function () { waiting = false; set(); });
    }, {passive: true});
    window.addEventListener('resize', set);
    set();

    var more = curtain.querySelector('.more');
    if (more) more.addEventListener('click', function () { send(true); });
    // the logo of the bar lets the curtain down again
    var home = bar.querySelector('.home');
    if (home) home.addEventListener('click', function (e) { e.preventDefault(); send(false); });
  }

  // ── the exported exercise ────────────────────────────────────────────
  // The same-origin frame keeps Parseh's CSS and exercise runtime intact.
  // Follow its content height as words move and the explanation appears.
  var exerciseFrame = document.querySelector('.exercise-demo');
  if (exerciseFrame) {
    var exerciseObserver;
    function fitExercise() {
      var body = exerciseFrame.contentDocument && exerciseFrame.contentDocument.body;
      if (!body || !body.querySelector('.exercise')) return;
      if (exerciseObserver) exerciseObserver.disconnect();
      var fit = function () {
        exerciseFrame.style.height = Math.ceil(body.getBoundingClientRect().height) + 'px';
      };
      fit();
      exerciseObserver = new ResizeObserver(fit);
      exerciseObserver.observe(body);
    }
    exerciseFrame.addEventListener('load', fitExercise);
    if (exerciseFrame.contentDocument && exerciseFrame.contentDocument.readyState === 'complete') fitExercise();
  }

  // ── the reading sample ───────────────────────────────────────────────
  // Static, local phrase glosses; no reader runtime, audio or network needed.
  var reader = document.querySelector('.reader-demo');
  if (reader) {
    var cloud = reader.querySelector('.reader-gloss');
    var cloudBody = reader.querySelector('#reader-gloss-body');
    var phrase = null, pinned = false, leaving = 0, suppressFocus = false;

    function placeGloss() {
      if (!phrase || cloud.hidden) return;
      var rect = phrase.getBoundingClientRect();
      var topBar = parseFloat(getComputedStyle(root).getPropertyValue('--bar')) || 56;
      var edge = 12, height = cloud.offsetHeight, width = cloud.offsetWidth;
      var left = Math.max(edge, Math.min(rect.left + (rect.width - width) / 2,
        window.innerWidth - width - edge));
      var top = rect.top - height - 10;
      if (top < topBar + edge) top = rect.bottom + 10;
      top = Math.max(topBar + edge, Math.min(top, window.innerHeight - height - edge));
      cloud.style.left = left + 'px';
      cloud.style.top = top + 'px';
    }
    function hideGloss() {
      clearTimeout(leaving);
      if (phrase) {
        phrase.setAttribute('aria-expanded', 'false');
        phrase.removeAttribute('aria-describedby');
      }
      phrase = null; pinned = false; cloud.hidden = true;
    }
    function showGloss(target, pin) {
      clearTimeout(leaving);
      if (phrase !== target) {
        hideGloss();
        var template = document.getElementById(target.getAttribute('data-gloss'));
        if (!template) return;
        cloudBody.replaceChildren(template.content.cloneNode(true));
        phrase = target;
        phrase.setAttribute('aria-expanded', 'true');
        phrase.setAttribute('aria-describedby', 'reader-gloss-body');
      }
      pinned = pin; cloud.hidden = false; placeGloss();
    }
    function leaveGloss() {
      clearTimeout(leaving);
      leaving = setTimeout(function () {
        if (!pinned && !cloud.matches(':hover') && !cloud.contains(document.activeElement) &&
            (!phrase || document.activeElement !== phrase)) hideGloss();
      }, 160);
    }
    reader.querySelectorAll('.reader-phrase').forEach(function (target) {
      target.addEventListener('pointerenter', function (event) {
        if (event.pointerType !== 'touch') showGloss(target, false);
      });
      target.addEventListener('pointerleave', leaveGloss);
      target.addEventListener('focus', function () {
        if (!suppressFocus) showGloss(target, false);
      });
      target.addEventListener('blur', leaveGloss);
      target.addEventListener('click', function () {
        if (phrase === target && pinned) hideGloss();
        else showGloss(target, true);
      });
    });
    cloud.addEventListener('pointerenter', function () { clearTimeout(leaving); });
    cloud.addEventListener('pointerleave', leaveGloss);
    cloud.addEventListener('focusout', leaveGloss);
    function dismissGloss() {
      var returnTo = phrase, restore = cloud.contains(document.activeElement);
      hideGloss();
      if (restore && returnTo) {
        suppressFocus = true; returnTo.focus({preventScroll: true}); suppressFocus = false;
      }
    }
    cloud.querySelector('.gloss-close').addEventListener('click', dismissGloss);
    document.addEventListener('pointerdown', function (event) {
      if (!cloud.contains(event.target) && !event.target.closest('.reader-phrase')) hideGloss();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !cloud.hidden) { dismissGloss(); event.preventDefault(); }
    });
    window.addEventListener('scroll', hideGloss, {passive: true});
    window.addEventListener('resize', placeGloss);
  }

  // ── the releases ─────────────────────────────────────────────────────
  var button = document.querySelector('[data-latest]');
  var apkButton = document.querySelector('[data-apk]');
  var list = document.querySelector('[data-releases]');
  var apkList = document.querySelector('[data-apks]');

  function size(bytes) { return Math.round(bytes / 1048576) + ' MB'; }
  function assetOf(r, re) {
    return (r.assets || []).filter(function (a) { return re.test(a.name); })[0];
  }
  function zipOf(r) { return assetOf(r, /\.zip$/); }
  function apkOf(r) { return assetOf(r, /\.apk$/); }
  function sumOf(r) { return assetOf(r, /\.sha256$/); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(cls, text, href) { var a = el('a', cls, text); a.href = href; return a; }

  // An Android device is offered the APK and nothing else; an iPhone or an
  // iPad (or another phone) is told Parseh is installed on a computer, and is
  // not handed a zip it can do nothing with
  var ua = navigator.userAgent || '';
  var android = /Android/i.test(ua) ||
    !!(navigator.userAgentData && navigator.userAgentData.platform === 'Android');
  var phone = android || !!(navigator.userAgentData && navigator.userAgentData.mobile) ||
    /iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);   // an iPad says it is a Mac
  var notice = document.querySelector('.dl[data-phone]');
  if (android) {
    root.classList.add('android');
    if (button) button.hidden = true;
    // the Android releases first
    var secs = document.querySelectorAll('.rel');
    if (secs.length === 2 && secs[1].getAttribute('data-rel') === 'android')
      secs[0].parentNode.insertBefore(secs[1], secs[0]);
  } else if (phone) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-phone]'), function (e) { e.hidden = false; });
    if (button && notice) button.hidden = true;
    if (apkButton) apkButton.hidden = true;
  }

  function date(r) {
    return new Date(r.published_at).toLocaleDateString('en-GB',
      {day: 'numeric', month: 'long', year: 'numeric'});
  }
  // one row of a list: the name, the date, what changed, the checksum, the file
  function row(name, newest, r, file) {
    var s = sumOf(r), li = el('li');
    li.appendChild(el('span', 'v', name));
    if (newest) li.appendChild(el('span', 'newest', 'latest'));
    li.appendChild(el('span', 'when', date(r)));
    li.appendChild(link('', 'What changed', r.html_url));
    if (s) li.appendChild(link('', 'Checksum', s.browser_download_url));
    li.appendChild(link('zip', 'Download · ' + size(file.size), file.browser_download_url));
    return li;
  }
  function fill(ul, items, noteSel) {
    ul.textContent = '';
    items.forEach(function (li) { ul.appendChild(li); });
    var note = document.querySelector(noteSel);
    if (note) note.hidden = true;
  }
  // what a person installs: published, not a rehearsal, with its file
  function published(all, fileOf) {
    return all.filter(function (r) { return !r.draft && !r.prerelease && fileOf(r); });
  }

  function show(all) {
    var rs = published(all, zipOf);
    if (!rs.length) return;
    if (button) {
      var z = zipOf(rs[0]);
      button.href = z.browser_download_url;
      button.querySelector('small').textContent =
        'Parseh ' + rs[0].tag_name + ' · zip, ' + size(z.size);
      if (notice) notice.querySelector('small').textContent =
        'Open parseh.io there to download it · the latest version is ' + rs[0].tag_name;
    }
    if (list) fill(list, rs.map(function (r, i) {
      return row('Parseh ' + r.tag_name, i === 0, r, zipOf(r));
    }), '[data-releases-note]');
  }

  // an Android tag is android-<Parseh's version>-<build>
  function androidName(r) {
    var m = /^android-(.+)-(\d+)$/.exec(r.tag_name);
    return m ? 'Parseh ' + m[1] + ' (' + m[2] + ')' : (r.name || r.tag_name);
  }
  function showApks(all) {
    var rs = published(all, apkOf);
    if (!rs.length) return;
    if (apkButton) {
      var a = apkOf(rs[0]);
      apkButton.href = a.browser_download_url;
      var m = /^android-(.+)-\d+$/.exec(rs[0].tag_name);
      apkButton.querySelector('small').textContent =
        'Parseh ' + (m ? m[1] : rs[0].tag_name) + ' · APK, ' + size(a.size);
    }
    if (apkList) fill(apkList, rs.map(function (r, i) {
      return row(androidName(r), i === 0, r, apkOf(r));
    }), '[data-apks-note]');
  }

  // one question to GitHub per repository per visit, not per page
  function releases(repo, key, then) {
    var kept = null;
    try { kept = JSON.parse(sessionStorage.getItem(key)); } catch (e) {}
    if (kept) { then(kept); return; }
    fetch(api(repo), {headers: {Accept: 'application/vnd.github+json'}})
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (all) {
        var slim = all.map(function (r) {
          return {tag_name: r.tag_name, name: r.name, draft: r.draft, prerelease: r.prerelease,
                  published_at: r.published_at, html_url: r.html_url,
                  assets: (r.assets || []).map(function (a) {
                    return {name: a.name, size: a.size, browser_download_url: a.browser_download_url};
                  })};
        });
        try { sessionStorage.setItem(key, JSON.stringify(slim)); } catch (e) {}
        then(slim);
      })
      .catch(function () { /* the plain links of the page stand */ });
  }
  if (button || list) releases(REPO, 'parseh-releases', show);
  if (apkButton || apkList) releases(ANDROID_REPO, 'parseh-android-releases', showApks);
})();
