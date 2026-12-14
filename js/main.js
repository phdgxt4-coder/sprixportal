/* SPRIX portal — home page behaviour.
   1. i18n (assets/i18n/text.json; dotted-path keys)
   2. notices: rendered from assets/i18n/notice.json, grade filter / accordion
   3. grade x education-type filters
   4. lightbox modal
   5. announcement link tooltip
*/
(function () {
  var I18N_DIR = (document.currentScript && document.currentScript.src)
    ? new URL('../assets/i18n/', document.currentScript.src).href
    : 'assets/i18n/';
  var TEXT_URL = I18N_DIR + 'text.json';
  var NOTICE_URL = I18N_DIR + 'notice.json';
  var I18N = {};

  function t(path, lang) {
    var node = I18N, parts = path.split('.');
    for (var i = 0; i < parts.length; i++) {
      if (!node || typeof node !== 'object') return null;
      node = node[parts[i]];
    }
    return (node && typeof node[lang] === 'string') ? node[lang] : null;
  }

  /* deep merge into the i18n tree */
  function mergeInto(target, source) {
    Object.keys(source).forEach(function (key) {
      var value = source[key];
      if (value && typeof value === 'object' && !Array.isArray(value) &&
          target[key] && typeof target[key] === 'object') {
        mergeInto(target[key], value);
      } else {
        target[key] = value;
      }
    });
  }

  var langToggle = document.getElementById('langToggle');
  var langMenu = document.getElementById('langMenu');
  var langValueEl = document.getElementById('langValue');
  var langOptions = Array.prototype.slice.call(langMenu.querySelectorAll('.lang-switch__opt'));
  var currentLang = 'ar';

  /* ---------- Notices ---------- */
  var noticeBtn = document.getElementById('noticeToggle');
  var noticeToggleTextEl = document.getElementById('noticeToggleText');
  var noticeFrame = document.getElementById('noticeFrame');
  var noticeEmptyEl = document.getElementById('noticeEmpty');
  var posts = [];
  var noticeOpen = false;
  var notices = [];
  var noticesLoaded = false;

  /* data-notice-tag -> i18n key of its label; the tag "none" has no label
     because such an entry is never rendered at all (see renderNotices) */
  var TAG_LABEL_KEYS = {
    all: 'body.main.notice.tag.all',
    g10: 'body.header.grade.g10',
    g11: 'body.header.grade.g11'
  };

  /* one <article class="post"> per entry in notice.json, newest first */
  function buildNotices() {
    posts.forEach(function (post) { post.remove(); });
    posts = notices.map(function (notice) {
      var post = document.createElement('article');
      post.className = 'post';
      post.setAttribute('data-notice-tag', notice.tag || 'all');

      var meta = document.createElement('div');
      meta.className = 'post__meta';
      var date = document.createElement('span');
      date.className = 'post__date';
      date.textContent = notice.date || '';
      meta.appendChild(date);
      var tagKey = TAG_LABEL_KEYS[notice.tag || 'all'];
      if (tagKey) {
        var tag = document.createElement('span');
        tag.className = 'post__tag';
        tag.setAttribute('data-i18n', tagKey);
        meta.appendChild(tag);
      }

      var title = document.createElement('h3');
      title.className = 'post__title';
      var text = document.createElement('p');
      text.className = 'post__text';

      post.appendChild(meta);
      post.appendChild(title);
      post.appendChild(text);
      noticeFrame.insertBefore(post, noticeEmptyEl);
      return post;
    });
    noticesLoaded = true;
  }

  /* posts[i] mirrors notices[i]; body carries markup, so it goes in as HTML */
  function applyNoticeLang(lang) {
    posts.forEach(function (post, i) {
      var notice = notices[i] || {};
      var title = notice.title || {};
      var body = notice.body || {};
      post.querySelector('.post__title').textContent = title[lang] || title.ar || '';
      post.querySelector('.post__text').innerHTML = body[lang] || body.ar || '';
    });
  }

  /* keep the original href before GTM rewrites it */
  function captureNoticeHrefs() {
    document.querySelectorAll('.post__text a').forEach(function (link) {
      if (!link.dataset.originalHref) link.dataset.originalHref = link.getAttribute('href');
    });
  }

  /* a newest entry tagged "none" silences the collapsed preview: nothing is
     shown instead of falling back to the notice below it */
  function previewOff() {
    return !!(notices[0] && notices[0].tag === 'none');
  }

  function renderNotices() {
    var quiet = previewOff();
    var shown = 0;
    posts.forEach(function (post) {
      var tag = post.getAttribute('data-notice-tag');
      /* "none" is a switch, never a post: it stays out of the open list too */
      var matches = tag !== 'none' && (tag === 'all' || tag === currentGrade);
      var visible = matches && (noticeOpen || (!quiet && shown === 0));
      post.hidden = !visible;
      if (visible) shown++;
    });
    if (noticeEmptyEl) noticeEmptyEl.hidden = !noticesLoaded || shown > 0;
    noticeFrame.classList.toggle('is-open', noticeOpen);
    noticeBtn.setAttribute('aria-expanded', String(noticeOpen));
    var label = t(noticeOpen ? 'body.main.notice.toggle.hide' : 'body.main.notice.toggle.show', currentLang);
    if (label) noticeToggleTextEl.textContent = label;
  }

  noticeBtn.addEventListener('click', function () {
    noticeOpen = !noticeOpen;
    renderNotices();
  });

  /* ---------- Language ---------- */
  function applyLang(lang) {
    document.documentElement.setAttribute('lang', lang);
    document.documentElement.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    var pageTitle = t('head.page-title', lang);
    if (pageTitle) document.title = pageTitle;

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var value = t(el.getAttribute('data-i18n'), lang);
      if (value !== null) el.textContent = value;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var value = t(el.getAttribute('data-i18n-html'), lang);
      if (value !== null) el.innerHTML = value;
    });
    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(';').forEach(function (pair) {
        var parts = pair.split(':');
        var value = t(parts[1], lang);
        if (value !== null) el.setAttribute(parts[0], value);
      });
    });

    langOptions.forEach(function (opt) {
      var on = opt.getAttribute('data-lang') === lang;
      opt.setAttribute('aria-selected', String(on));
      if (on) langValueEl.textContent = opt.textContent.trim();
    });
    currentLang = lang;
    applyNoticeLang(lang);
    renderNotices();
    updateFilterStatus();
    captureNoticeHrefs();
    try { localStorage.setItem('sprixLang', lang); } catch (e) {}
  }

  /* floating listbox: the panel is ours, so open/close and keyboard moves are handled here */
  function langMenuOpen() {
    return langToggle.getAttribute('aria-expanded') === 'true';
  }

  function setLangMenu(open, focusOption) {
    langToggle.setAttribute('aria-expanded', String(open));
    langMenu.classList.toggle('is-open', open);
    if (!open) return;
    var target = langOptions.filter(function (o) { return o.getAttribute('aria-selected') === 'true'; })[0] || langOptions[0];
    if (focusOption && target) target.focus();
  }

  function moveLangFocus(from, step) {
    var idx = langOptions.indexOf(from);
    var next = (idx + step + langOptions.length) % langOptions.length;
    langOptions[next].focus();
  }

  function chooseLang(opt) {
    applyLang(opt.getAttribute('data-lang'));
    setLangMenu(false);
    langToggle.focus();
  }

  langToggle.addEventListener('click', function () {
    setLangMenu(!langMenuOpen(), true);
  });

  langToggle.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    setLangMenu(true, true);
  });

  langOptions.forEach(function (opt) {
    opt.addEventListener('click', function () { chooseLang(opt); });
    opt.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveLangFocus(opt, 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveLangFocus(opt, -1); }
      else if (e.key === 'Home') { e.preventDefault(); langOptions[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); langOptions[langOptions.length - 1].focus(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chooseLang(opt); }
      else if (e.key === 'Escape') { setLangMenu(false); langToggle.focus(); }
      else if (e.key === 'Tab') { setLangMenu(false); }
    });
  });

  document.addEventListener('click', function (e) {
    if (langMenuOpen() && !document.getElementById('langSwitch').contains(e.target)) setLangMenu(false);
  });

  /* ---------- Grade / type filters ---------- */
  var gradeButtons = Array.prototype.slice.call(document.querySelectorAll('#grade-g10, #grade-g11'));
  var typeButtons = Array.prototype.slice.call(document.querySelectorAll('#type-public, #type-technical, #type-azhar'));
  var typeValues = typeButtons.map(function (b) { return b.getAttribute('data-type'); });
  var statusEl = document.getElementById('filterStatus');
  var currentGrade = 'g10', currentType = 'public';

  function typeAvailable(grade, type) {
    return !(grade === 'g11' && type === 'technical');
  }

  function showPanel() {
    var targetId = 'panel-' + currentGrade + '-' + currentType;
    document.querySelectorAll('.panel').forEach(function (p) {
      p.hidden = (p.id !== targetId);
    });
  }

  function updateFilterStatus() {
    if (!statusEl) return;
    var label = t('body.header.filter-status', currentLang) || '';
    var grade = t('body.header.grade.' + currentGrade, currentLang) ||
      document.getElementById('grade-' + currentGrade).textContent.trim();
    var type = t('body.header.type.' + currentType, currentLang) ||
      document.getElementById('type-' + currentType).textContent.trim();
    statusEl.textContent = (label ? label + ' ' : '') + grade + ' — ' + type;
  }

  function refreshAvailability() {
    typeButtons.forEach(function (b) {
      b.disabled = !typeAvailable(currentGrade, b.getAttribute('data-type'));
    });
    if (!typeAvailable(currentGrade, currentType)) currentType = 'public';
    typeButtons.forEach(function (b) {
      var on = b.getAttribute('data-type') === currentType;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }

  function persist() {
    try {
      sessionStorage.setItem('sprixGrade', currentGrade);
      sessionStorage.setItem('sprixType', currentType);
    } catch (e) {}
  }

  function setGrade(g) {
    currentGrade = g;
    gradeButtons.forEach(function (b) {
      var on = b.getAttribute('data-grade') === g;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    refreshAvailability();
    showPanel();
    renderNotices();
    updateFilterStatus();
    persist();
  }

  function setType(type) {
    if (!typeAvailable(currentGrade, type)) return;
    currentType = type;
    typeButtons.forEach(function (b) {
      var on = b.getAttribute('data-type') === type;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    showPanel();
    updateFilterStatus();
    persist();
  }

  function bindRadioGroup(buttons, onSelect) {
    function moveTo(idx) {
      if (buttons[idx].disabled) return;
      buttons.forEach(function (b, j) { b.tabIndex = j === idx ? 0 : -1; });
      buttons[idx].focus();
      onSelect(buttons[idx]);
    }
    buttons.forEach(function (btn, i) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        buttons.forEach(function (b) { b.tabIndex = -1; });
        btn.tabIndex = 0;
        btn.focus();
        onSelect(btn);
      });
      btn.addEventListener('keydown', function (e) {
        var dir = document.documentElement.getAttribute('dir');
        var k = e.key, delta = 0;
        if (k === 'ArrowRight') delta = dir === 'rtl' ? -1 : 1;
        if (k === 'ArrowLeft') delta = dir === 'rtl' ? 1 : -1;
        if (k === 'Home') { moveTo(0); e.preventDefault(); return; }
        if (k === 'End') { moveTo(buttons.length - 1); e.preventDefault(); return; }
        if (delta !== 0) {
          e.preventDefault();
          var idx = i, tries = 0;
          do { idx = (idx + delta + buttons.length) % buttons.length; tries++; } while (buttons[idx].disabled && tries <= buttons.length);
          if (!buttons[idx].disabled) moveTo(idx);
        }
      });
    });
  }

  bindRadioGroup(gradeButtons, function (btn) { setGrade(btn.getAttribute('data-grade')); });
  bindRadioGroup(typeButtons, function (btn) { setType(btn.getAttribute('data-type')); });

  /* ---------- Restore saved grade / type ---------- */
  try {
    var savedGrade = sessionStorage.getItem('sprixGrade');
    var savedType = sessionStorage.getItem('sprixType');
    if (savedGrade === 'g10' || savedGrade === 'g11') currentGrade = savedGrade;
    if (typeValues.indexOf(savedType) !== -1) currentType = savedType;
  } catch (e) {}

  gradeButtons.forEach(function (b) {
    var on = b.getAttribute('data-grade') === currentGrade;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  refreshAvailability();
  typeButtons.forEach(function (b) {
    var on = b.getAttribute('data-type') === currentType;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  showPanel();
  renderNotices();
  updateFilterStatus();

  /* ---------- Text resources ---------- */
  var savedLang = 'ar';
  try { savedLang = localStorage.getItem('sprixLang') || 'ar'; } catch (e) {}

  langToggle.disabled = true;

  function loadJSON(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error(url + ' -> HTTP ' + res.status);
      return res.json();
    });
  }

  Promise.all([loadJSON(TEXT_URL), loadJSON(NOTICE_URL)]).then(function (parts) {
    mergeInto(I18N, parts[0]);
    notices = (parts[1] && parts[1].notices) || [];
    buildNotices();
    langToggle.disabled = false;
    applyLang(savedLang);
  }).catch(function (err) {
    console.error('[SPRIX] text resources failed to load:', err);
    noticesLoaded = true;
    renderNotices();
    langToggle.disabled = true;
    langToggle.title = 'Translations unavailable';
  });

  /* ---------- Lightbox modal for tutorial videos / screenshots ---------- */
  var modal = document.getElementById('mediaModal');
  var modalVideo = document.getElementById('modalVideo');
  var modalVideoSource = document.getElementById('modalVideoSource');
  var modalImage = document.getElementById('modalImage');
  var modalClose = document.getElementById('modalClose');
  var tutorialVideos = Array.prototype.slice.call(document.querySelectorAll('.tutorial-video-player'));
  var tutorialImages = Array.prototype.slice.call(document.querySelectorAll('.interface-screenshot'));
  var lastFocused = null;

  function openModal() {
    lastFocused = document.activeElement;
    modal.classList.add('is-open');
    modalClose.focus();
  }

  function openVideoModal(videoSrc, originalVideo) {
    modalVideoSource.src = videoSrc;
    modalVideo.load();
    modalVideo.hidden = false;
    modalImage.hidden = true;
    if (originalVideo) originalVideo.pause();
    openModal();
  }

  function openImageModal(imageSrc, imageAlt) {
    modalImage.src = imageSrc;
    modalImage.alt = imageAlt;
    modalImage.hidden = false;
    modalVideo.hidden = true;
    openModal();
  }

  function closeModal() {
    modal.classList.remove('is-open');
    modalVideo.pause();
    modalVideo.hidden = true;
    modalImage.hidden = true;
    if (lastFocused) lastFocused.focus();
  }

  tutorialVideos.forEach(function (video) {
    ['click', 'touchend'].forEach(function (eventType) {
      video.addEventListener(eventType, function (e) {
        e.preventDefault();
        e.stopPropagation();
        var self = this;
        setTimeout(function () {
          openVideoModal(self.querySelector('source').src, self);
        }, 100);
      });
    });
    video.addEventListener('play', function () {
      var self = this;
      tutorialVideos.forEach(function (other) {
        if (other !== self && !other.paused) other.pause();
      });
      if (!modalVideo.paused) modalVideo.pause();
    });
    video.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  modalVideo.addEventListener('play', function () {
    tutorialVideos.forEach(function (video) { if (!video.paused) video.pause(); });
  });

  tutorialImages.forEach(function (image) {
    ['click', 'touchend'].forEach(function (eventType) {
      image.addEventListener(eventType, function (e) {
        e.preventDefault();
        e.stopPropagation();
        openImageModal(this.src, this.alt);
      });
    });
  });

  modalClose.addEventListener('click', closeModal);
  modalClose.addEventListener('touchend', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
  });
  modalVideo.addEventListener('click', function (e) { e.stopPropagation(); });
  modalImage.addEventListener('click', function (e) { e.stopPropagation(); });

  /* ---------- Hover tooltip on announcement links (delegated) ---------- */
  (function () {
    var tooltip = document.createElement('div');
    tooltip.className = 'notice-tooltip';
    document.body.appendChild(tooltip);

    function positionTooltip(e) {
      var tw = tooltip.offsetWidth, th = tooltip.offsetHeight, vw = window.innerWidth;
      var left = e.clientX - tw / 2;
      if (left + tw > vw - 10) left = vw - tw - 10;
      if (left < 10) left = 10;
      var top = e.clientY - th - 12;
      if (top < 10) top = e.clientY + 20;
      tooltip.style.left = left + 'px';
      tooltip.style.top = top + 'px';
    }

    document.addEventListener('mouseover', function (e) {
      var link = e.target.closest ? e.target.closest('.post__text a') : null;
      if (!link) return;
      var href = link.dataset.originalHref || link.getAttribute('href');
      tooltip.textContent = /\.pdf($|[?#])/i.test(href) ? 'This file will open in a new tab.' : href;
      tooltip.style.opacity = '1';
      positionTooltip(e);
    });
    document.addEventListener('mousemove', function (e) {
      if (tooltip.style.opacity !== '1') return;
      if (e.target.closest && e.target.closest('.post__text a')) positionTooltip(e);
    });
    document.addEventListener('mouseout', function (e) {
      if (e.target.closest && e.target.closest('.post__text a')) tooltip.style.opacity = '0';
    });
  })();
})();
