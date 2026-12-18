/* AllDrop animated vault ("kasa") UI.
   Written in ES5 on purpose for IE11 (Windows 7), old Safari and Android WebView.
   100% original AllDrop SVG/CSS artwork, zero inline scripts, strict CSP compliant. */
(function (win, doc) {
  'use strict';

  var uid = 0;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function reducedMotion() {
    try {
      return !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function polar(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }

  function arcPath(cx, cy, r, startDeg, endDeg) {
    var s = polar(cx, cy, r, startDeg);
    var e = polar(cx, cy, r, endDeg);
    var large = (endDeg - startDeg) > 180 ? 1 : 0;
    return 'M ' + s.x.toFixed(2) + ' ' + s.y.toFixed(2) +
      ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + e.x.toFixed(2) + ' ' + e.y.toFixed(2);
  }

  function buildTicks() {
    var out = '';
    for (var i = 0; i < 36; i++) {
      var deg = i * 10;
      var major = (i % 3 === 0);
      var r1 = major ? 92 : 95;
      var r2 = 101;
      var p1 = polar(110, 110, r1, deg);
      var p2 = polar(110, 110, r2, deg);
      out += '<line class="ad-v-tick' + (major ? ' major' : '') + '" x1="' + p1.x.toFixed(1) +
        '" y1="' + p1.y.toFixed(1) + '" x2="' + p2.x.toFixed(1) + '" y2="' + p2.y.toFixed(1) + '"/>';
    }
    return out;
  }

  function buildBolts() {
    var out = '';
    for (var i = 0; i < 8; i++) {
      var deg = i * 45;
      out += '<g class="ad-v-bolt-wrap" transform="rotate(' + deg + ' 110 110)">' +
        '<rect class="ad-v-bolt" x="105.5" y="3" width="9" height="15" rx="3"/></g>';
    }
    return out;
  }

  function buildSegments() {
    var out = '';
    for (var i = 0; i < 6; i++) {
      var a0 = i * 60 + 5;
      var a1 = (i + 1) * 60 - 5;
      out += '<path class="ad-v-seg" data-seg="' + i + '" d="' + arcPath(110, 110, 81, a0, a1) + '"/>';
    }
    return out;
  }

  function buildRotorSpokes() {
    var out = '';
    for (var i = 0; i < 4; i++) {
      var deg = i * 90 + 45;
      out += '<g transform="rotate(' + deg + ' 110 110)">' +
        '<rect class="ad-v-spoke" x="106.5" y="47" width="7" height="30" rx="3.5"/>' +
        '<circle class="ad-v-rivet" cx="110" cy="51" r="4.8"/>' +
        '</g>';
    }
    return out;
  }

  function vaultMarkup(sizeClass) {
    uid++;
    var id = 'adv' + uid;
    var cls = 'ad-vault ' + (sizeClass || 'ad-vault-md');
    return '<div class="' + cls + '" data-vid="' + id + '">' +
      '<div class="ad-v-aura"></div>' +
      '<div class="ad-v-portal">' +
        '<div class="ad-v-portal-core"></div>' +
        '<div class="ad-v-portal-ring r1"></div>' +
        '<div class="ad-v-portal-ring r2"></div>' +
        '<div class="ad-v-portal-rays"></div>' +
      '</div>' +
      '<div class="ad-v-doors">' +
        '<div class="ad-v-door ad-v-door-l"></div>' +
        '<div class="ad-v-door ad-v-door-r"></div>' +
      '</div>' +
      '<svg class="ad-v-svg" viewBox="0 0 220 220" aria-hidden="true">' +
        '<defs>' +
          '<radialGradient id="' + id + '_bezel" cx="35%" cy="28%" r="72%">' +
            '<stop offset="0%" stop-color="#2c3a52"/>' +
            '<stop offset="55%" stop-color="#141c2c"/>' +
            '<stop offset="100%" stop-color="#090e18"/>' +
          '</radialGradient>' +
          '<radialGradient id="' + id + '_hub" cx="35%" cy="30%" r="70%">' +
            '<stop offset="0%" stop-color="#28354a"/>' +
            '<stop offset="100%" stop-color="#0d1320"/>' +
          '</radialGradient>' +
          '<linearGradient id="' + id + '_brand" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#38a0ff"/>' +
            '<stop offset="100%" stop-color="#0a62d8"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<g class="ad-v-bolts">' + buildBolts() + '</g>' +
        '<circle class="ad-v-chassis" cx="110" cy="110" r="97" fill="url(#' + id + '_bezel)"/>' +
        '<circle class="ad-v-rim" cx="110" cy="110" r="91"/>' +
        '<g class="ad-v-orbit">' + buildTicks() + '</g>' +
        '<circle class="ad-v-track" cx="110" cy="110" r="81"/>' +
        '<g class="ad-v-segs">' + buildSegments() + '</g>' +
        '<g class="ad-v-rotor-wrap">' +
          '<g class="ad-v-rotor">' +
            '<circle class="ad-v-inner-ring" cx="110" cy="110" r="64"/>' +
            '<circle class="ad-v-inner-dash" cx="110" cy="110" r="57"/>' +
            buildRotorSpokes() +
          '</g>' +
        '</g>' +
        '<g class="ad-v-hub">' +
          '<circle class="ad-v-hub-bg" cx="110" cy="110" r="34" fill="url(#' + id + '_hub)"/>' +
          '<circle class="ad-v-hub-glow" cx="110" cy="110" r="31"/>' +
          '<rect class="ad-v-logo-bg" x="89" y="89" width="42" height="42" rx="11" fill="url(#' + id + '_brand)"/>' +
          '<g class="ad-v-logo-arrows" fill="#ffffff">' +
            '<path d="M97.5 101.6h14.8v-3.5l8.2 5.4-8.2 5.4v-3.5H97.5c-1.05 0-1.9-.85-1.9-1.9s.85-1.9 1.9-1.9z"/>' +
            '<path d="M122.5 114.6h-14.8v-3.5l-8.2 5.4 8.2 5.4v-3.5h14.8c1.05 0 1.9-.85 1.9-1.9s-.85-1.9-1.9-1.9z"/>' +
          '</g>' +
        '</g>' +
      '</svg>' +
    '</div>';
  }

  function addClass(el, c) {
    if (!el) return;
    if (el.classList) el.classList.add(c);
    else if ((' ' + el.className + ' ').indexOf(' ' + c + ' ') === -1) el.className += ' ' + c;
  }

  function remClass(el, c) {
    if (!el) return;
    if (el.classList) el.classList.remove(c);
    else el.className = (' ' + el.className + ' ').replace(' ' + c + ' ', ' ').replace(/^\s+|\s+$/g, '');
  }

  function setRotorAngle(vaultEl, rotorDeg, orbitDeg) {
    if (!vaultEl) return;
    var rotor = vaultEl.querySelector('.ad-v-rotor-wrap');
    var orbit = vaultEl.querySelector('.ad-v-orbit');
    if (rotor) {
      rotor.style.webkitTransform = 'rotate(' + rotorDeg + 'deg)';
      rotor.style.transform = 'rotate(' + rotorDeg + 'deg)';
    }
    if (orbit && typeof orbitDeg === 'number') {
      orbit.style.webkitTransform = 'rotate(' + orbitDeg + 'deg)';
      orbit.style.transform = 'rotate(' + orbitDeg + 'deg)';
    }
  }

  function setSegments(vaultEl, count) {
    if (!vaultEl) return;
    var segs = vaultEl.querySelectorAll('.ad-v-seg');
    for (var i = 0; i < segs.length; i++) {
      if (i < count) addClass(segs[i], 'on');
      else remClass(segs[i], 'on');
    }
  }

  function pulseHub(vaultEl) {
    if (!vaultEl) return;
    var hub = vaultEl.querySelector('.ad-v-hub');
    if (!hub) return;
    remClass(hub, 'pulse');
    void hub.offsetWidth;
    addClass(hub, 'pulse');
  }

  // ---------- 1. Launch Vault Portal ----------
  function launchPortal(labels) {
    var root = doc.getElementById('vaultSplash');
    if (!root) return;
    if (reducedMotion()) {
      root.style.display = 'none';
      return;
    }
    var txtReady = (labels && labels.ready) || 'Unlocking encrypted vault…';
    var txtOpen = (labels && labels.open) || 'Vault unlocked';
    var txtSkip = (labels && labels.skip) || 'Tap to skip';

    root.innerHTML =
      '<div class="vs-backdrop"></div>' +
      '<div class="vs-stage">' +
        '<div class="vs-brand">AllDrop</div>' +
        vaultMarkup('ad-vault-lg') +
        '<div class="vs-status" id="vsStatus">' + esc(txtReady) + '</div>' +
        '<div class="vs-skip">' + esc(txtSkip) + '</div>' +
      '</div>';

    root.style.display = 'flex';
    addClass(root, 'is-active');

    var vaultEl = root.querySelector('.ad-vault');
    var statusEl = doc.getElementById('vsStatus');
    var timers = [];
    var done = false;

    function finish() {
      if (done) return;
      done = true;
      for (var i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      addClass(root, 'is-done');
      setTimeout(function () {
        root.style.display = 'none';
        root.innerHTML = '';
        remClass(root, 'is-active');
        remClass(root, 'is-unlocked');
        remClass(root, 'is-opening');
        remClass(root, 'is-done');
      }, 260);
    }

    root.onclick = finish;
    var onKey = function (e) {
      if (e.keyCode === 27 || e.keyCode === 13 || e.keyCode === 32) {
        doc.removeEventListener('keydown', onKey);
        finish();
      }
    };
    doc.addEventListener('keydown', onKey);

    // Step 1: Crisp mechanical dial sweep & segment fill
    timers.push(setTimeout(function () {
      if (done) return;
      setRotorAngle(vaultEl, 120, -40);
      setSegments(vaultEl, 3);
      pulseHub(vaultEl);
    }, 150));

    timers.push(setTimeout(function () {
      if (done) return;
      setRotorAngle(vaultEl, 300, -95);
      setSegments(vaultEl, 6);
      pulseHub(vaultEl);
    }, 390));

    // Step 2: Emerald green unlock ignition & bolt retraction
    timers.push(setTimeout(function () {
      if (done) return;
      addClass(vaultEl, 'is-unlocked');
      addClass(root, 'is-unlocked');
      setRotorAngle(vaultEl, 420, -135);
      if (statusEl) statusEl.innerHTML = esc(txtOpen);
    }, 620));

    // Step 3: Double vault doors split open + 3D zoom-through into the app
    timers.push(setTimeout(function () {
      if (done) return;
      addClass(vaultEl, 'is-opening');
      addClass(root, 'is-opening');
    }, 840));

    timers.push(setTimeout(function () {
      doc.removeEventListener('keydown', onKey);
      finish();
    }, 1380));
  }

  // ---------- 2. Interactive 6-Digit Code Vault Widget ----------
  function codeWidgetMarkup() {
    var boxes = '';
    for (var i = 0; i < 6; i++) {
      boxes += '<div class="ad-otp-box" data-idx="' + i + '"><span class="ad-otp-char"></span></div>';
    }
    return '<div class="ad-otp-wrap" dir="ltr">' +
      '<div class="ad-otp-boxes" id="otpBoxes">' + boxes + '</div>' +
      '<input type="text" id="codeInput" class="ad-otp-real" inputmode="numeric" pattern="[0-9 ]*" autocomplete="one-time-code" maxlength="7" aria-label="6-digit code">' +
      '</div>' +
      '<div class="ad-vault-stage">' + vaultMarkup('ad-vault-md') + '</div>';
  }

  function createCodeController(sheetEl, labels) {
    if (!sheetEl) return null;
    var vaultEl = sheetEl.querySelector('.ad-vault');
    var boxes = sheetEl.querySelectorAll('.ad-otp-box');
    var inp = sheetEl.querySelector('#codeInput');
    var wrap = sheetEl.querySelector('.ad-otp-wrap');
    var prevLen = 0;
    var errTimer = null;
    var unlocked = false;

    function syncBoxes(digits) {
      var len = digits.length;
      for (var i = 0; i < 6; i++) {
        var b = boxes[i];
        if (!b) continue;
        var ch = b.querySelector('.ad-otp-char');
        var val = i < len ? digits.charAt(i) : '';
        if (ch) ch.innerHTML = esc(val);
        if (val) addClass(b, 'filled'); else remClass(b, 'filled');
        if (!unlocked && (i === len || (len === 6 && i === 5))) addClass(b, 'active');
        else remClass(b, 'active');
      }
    }

    function setDigits(raw) {
      if (unlocked) return;
      var digits = String(raw || '').replace(/[^0-9]/g, '').substring(0, 6);
      remClass(vaultEl, 'is-error');
      remClass(wrap, 'is-error');
      syncBoxes(digits);
      setSegments(vaultEl, digits.length);
      // Each digit spins the mechanical dial +60 deg and counter-rotates outer ring -22 deg
      setRotorAngle(vaultEl, digits.length * 60, -digits.length * 22);
      if (digits.length > prevLen) pulseHub(vaultEl);
      prevLen = digits.length;
    }

    function setChecking(on) {
      if (on) addClass(vaultEl, 'is-checking');
      else remClass(vaultEl, 'is-checking');
    }

    function triggerError() {
      if (unlocked) return;
      clearTimeout(errTimer);
      setChecking(false);
      addClass(vaultEl, 'is-error');
      addClass(wrap, 'is-error');
      // Mechanical jam jolt
      setRotorAngle(vaultEl, prevLen * 60 - 18, -prevLen * 22 + 12);
      errTimer = setTimeout(function () {
        remClass(vaultEl, 'is-error');
        remClass(wrap, 'is-error');
        prevLen = 0;
        if (inp) { inp.value = ''; try { inp.focus(); } catch (e) {} }
        syncBoxes('');
        setSegments(vaultEl, 0);
        setRotorAngle(vaultEl, 0, 0);
      }, 620);
    }

    function triggerUnlock(onDone) {
      if (unlocked) return;
      unlocked = true;
      clearTimeout(errTimer);
      setChecking(false);
      remClass(vaultEl, 'is-error');
      remClass(wrap, 'is-error');
      addClass(vaultEl, 'is-unlocked');
      addClass(wrap, 'is-unlocked');
      setSegments(vaultEl, 6);
      setRotorAngle(vaultEl, 540, -180);
      pulseHub(vaultEl);

      var titleEl = sheetEl.querySelector('h3');
      if (titleEl && labels && labels.open) titleEl.innerHTML = esc(labels.open);

      if (reducedMotion()) {
        if (onDone) onDone();
        return;
      }

      setTimeout(function () {
        addClass(vaultEl, 'is-opening');
        addClass(sheetEl, 'vault-zoom-out');
      }, 280);

      setTimeout(function () {
        if (onDone) onDone();
      }, 940);
    }

    // Initial active state on first box
    syncBoxes('');
    if (wrap && inp) {
      wrap.onclick = function () { try { inp.focus(); } catch (e) {} };
    }

    return {
      setDigits: setDigits,
      setChecking: setChecking,
      triggerError: triggerError,
      triggerUnlock: triggerUnlock
    };
  }

  // ---------- 3. Guest Lock Card Emblem ----------
  function lockVaultMarkup() {
    return '<div class="ad-lock-vault">' + vaultMarkup('ad-vault-sm') + '</div>';
  }

  win.AllDropVault = {
    launchPortal: launchPortal,
    codeWidgetMarkup: codeWidgetMarkup,
    createCodeController: createCodeController,
    lockVaultMarkup: lockVaultMarkup,
    pad: pad
  };
})(window, document);
