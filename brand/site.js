/*
  أُنيب — سلوك صفحات الموقع: الترويسة وقائمة الهاتف، ونموذج التحقق من الوثائق،
  وأزرار الحساب لمن بقي مسجلاً. لا يعمل شيء هنا داخل التطبيق نفسه: إن فُتح
  التطبيق (Flutter) أُزيلت الصفحة ولم يعد عنصر .site موجوداً.
*/
(function () {
  'use strict';
  var root = document.querySelector('.site');
  if (!root) return;
  function alive() { return document.documentElement.contains(root); }

  // ── الترويسة: خلفية أوضح بعد التمرير ──
  var header = root.querySelector('.site-header');
  function onScroll() {
    if (header && alive()) header.classList.toggle('is-scrolled', window.scrollY > 12);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ── قائمة الهاتف ──
  var menuBtn = root.querySelector('[data-menu-toggle]');
  function setMenu(open) {
    if (!header || !menuBtn) return;
    header.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (header && menuBtn) {
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      setMenu(!header.classList.contains('menu-open'));
    });
    header.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.nav a')) setMenu(false);
    });
    document.addEventListener('click', function (e) {
      if (alive() && header.classList.contains('menu-open') && !header.contains(e.target)) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && alive()) setMenu(false);
    });
  }

  // ── التحقق من الوثائق ──
  // رقم الطلب ثم نوع الوثيقة: تفتح صفحة التحقق في التطبيق وتتحقق مباشرة
  // (الرابط نفسه الذي يحمله رمز QR المطبوع على الوثيقة)
  var TYPES = { delegation: true, undertaking: true };
  function latinDigits(s) {
    return s
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  // من لصق رابط رمز QR كاملاً بدل الرقم
  function fromLink(value) {
    var marker = 'verify-document?';
    var i = value.indexOf(marker);
    if (i < 0) return null;
    var query = value.slice(i + marker.length).split('#')[0];
    var id = '';
    var type = '';
    query.split('&').forEach(function (pair) {
      var kv = pair.split('=');
      var key = kv[0];
      var val = '';
      try { val = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); } catch (e) { val = kv[1] || ''; }
      if (key === 'requestId') id = val.trim();
      if (key === 'type') type = val;
    });
    return id ? { id: id, type: TYPES[type] ? type : '' } : null;
  }
  function openVerification(id, type) {
    window.location.href = '/#/verify-document?requestId=' + encodeURIComponent(id) + '&type=' + type;
  }
  Array.prototype.forEach.call(root.querySelectorAll('form[data-verify]'), function (form) {
    var input = form.querySelector('input[name="requestId"]');
    var error = form.querySelector('[data-verify-error]');
    if (!input) return;
    function showError(message) {
      if (error) {
        error.textContent = message;
        error.hidden = !message;
      }
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
    input.addEventListener('input', function () { showError(''); });
    function go(type) {
      var raw = latinDigits(input.value.trim());
      var link = fromLink(raw);
      if (link) {
        openVerification(link.id, link.type || type);
        return;
      }
      var id = raw.replace(/\s+/g, '');
      if (!id) {
        showError('اكتب رقم الطلب المطبوع على الوثيقة أولاً');
        input.focus();
        return;
      }
      openVerification(id, type);
    }
    Array.prototype.forEach.call(form.querySelectorAll('button[data-type]'), function (button) {
      button.addEventListener('click', function (e) {
        e.preventDefault();
        var type = button.getAttribute('data-type');
        if (TYPES[type]) go(type);
      });
    });
    // زر Enter: الرقم وحده لا يكفي، فنوع الوثيقة يُختار بأحد الزرين
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var raw = latinDigits(input.value.trim());
      var link = fromLink(raw);
      if (link && link.type) { openVerification(link.id, link.type); return; }
      if (!raw) { showError('اكتب رقم الطلب المطبوع على الوثيقة أولاً'); return; }
      showError('اختر نوع الوثيقة: ورقة الإنابة أو التعهد والإقرار');
    });
  });

  // ── من بقي مسجلاً على هذا المتصفح ──
  // قراءة فقط لمعرفة وجود جلسة دخول محفوظة (لا تُنشأ أي قاعدة بيانات ولا يُكتب شيء)
  function markSignedIn() { root.classList.add('is-signed-in'); }
  var KEY = 'firebase:authUser:';
  try {
    for (var i = 0; i < window.localStorage.length; i++) {
      if ((window.localStorage.key(i) || '').indexOf(KEY) === 0) { markSignedIn(); break; }
    }
  } catch (e) {}
  try {
    if (!root.classList.contains('is-signed-in') && window.indexedDB && typeof window.indexedDB.databases === 'function') {
      window.indexedDB.databases().then(function (list) {
        var exists = (list || []).some(function (d) { return d && d.name === 'firebaseLocalStorageDb'; });
        if (!exists) return;
        var request = window.indexedDB.open('firebaseLocalStorageDb');
        request.onupgradeneeded = function () {
          // لم تكن موجودة: لا تُنشأ
          try { request.transaction.abort(); } catch (e) {}
        };
        request.onsuccess = function () {
          var db = request.result;
          try {
            if (!db.objectStoreNames.contains('firebaseLocalStorage')) { db.close(); return; }
            var keys = db.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').getAllKeys();
            keys.onsuccess = function () {
              var found = (keys.result || []).some(function (k) { return String(k).indexOf(KEY) === 0; });
              db.close();
              if (found && alive()) markSignedIn();
            };
            keys.onerror = function () { db.close(); };
          } catch (e) {
            try { db.close(); } catch (e2) {}
          }
        };
        request.onerror = function () {};
      }).catch(function () {});
    }
  } catch (e) {}

  // ── السنة في التذييل ──
  Array.prototype.forEach.call(root.querySelectorAll('[data-year]'), function (el) {
    el.textContent = String(new Date().getFullYear());
  });
})();
