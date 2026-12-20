/* Wheel Pilots — interactions */
(function () {
  'use strict';

  const nav        = document.getElementById('nav');
  const burger     = document.getElementById('navBurger');
  const mobileNav  = document.getElementById('mobileNav');
  const dialSvg    = document.querySelector('.dial__progress');
  const dialNum    = document.querySelector('.dial__number');
  const stickyCta  = document.getElementById('stickyCta');

  /* ---------- nav: appear on scroll ---------- */
  const onScroll = () => {
    if (window.scrollY > 40) nav.classList.add('is-scrolled');
    else nav.classList.remove('is-scrolled');

    /* Sticky CTA visibility — показываем после hero, скрываем у секции контактов */
    if (stickyCta) {
      const heroH = nav.offsetHeight + 480; /* после hero-секции */
      const contactsTop = document.getElementById('contacts');
      const inOrderZone = contactsTop ? window.scrollY + window.innerHeight > contactsTop.offsetTop + 100 : false;
      const shouldShow = window.scrollY > heroH && !inOrderZone;
      stickyCta.classList.toggle('is-visible', shouldShow);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Gallery: sticky tab-list with blur background ----------
     При скролле табы приклеиваются к верхней границе (под nav) и
     остаются на виду, пока видна секция #gallery. Когда пользователь
     доскролливает до конца секции — табы естественно «уезжают» с
     остальным контентом (sticky внутри секции).

     Раннее решение через IntersectionObserver страдало от классического
     бага: при первом скролле вниз браузер пропускает промежуточные
     состояния (ratio прыгает с 0 на 1 за один кадр), и callback с
     `isPinned=true` не успевает выставиться. При обратном скролле
     вверх секция полностью видна (ratio=1), observer срабатывает,
     и класс наконец-то навешивается. Это и было «подложка появляется
     только после скролла вниз-вверх».

     Решение — rAF-throttled scroll-handler с прямым getBoundingClientRect.
     Запрашиваем rect на каждом animation frame, и нет зависимости
     от того, какие threshold'ы прошёл IO. */
  const gallery = document.getElementById('gallery');
  const pinTabs = gallery ? gallery.querySelector('.gallery__tabs') : null;
  if (gallery && pinTabs) {
    let rafQueued = false;
    let lastPinned = null;
    const updateGalleryPin = () => {
      rafQueued = false;
      const navH = nav ? nav.offsetHeight : 64;
      const rect = gallery.getBoundingClientRect();
      // pin = верх секции ушёл за nav. Sticky-position сам обеспечит
      // отлипание у низа секции — табы физически упираются в top.
      const isPinned = rect.top <= navH;
      // Тогглим класс только при реальном изменении — избегаем лишних
      // reflow и срабатывания transition на каждом кадре.
      if (isPinned !== lastPinned) {
        lastPinned = isPinned;
        pinTabs.classList.toggle('is-pinned', isPinned);
      }
    };
    const onScrollGallery = () => {
      if (rafQueued) return;
      rafQueued = true;
      requestAnimationFrame(updateGalleryPin);
    };
    window.addEventListener('scroll', onScrollGallery, { passive: true });
    window.addEventListener('resize', onScrollGallery, { passive: true });
    updateGalleryPin();
  }

  /* ---------- mobile nav toggle ---------- */
  const closeMobileNav = () => {
    if (!mobileNav || !burger) return;
    mobileNav.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Открыть меню');
    document.body.style.overflow = '';
  };
  const openMobileNav = () => {
    if (!mobileNav || !burger) return;
    mobileNav.hidden = false;
    void mobileNav.offsetHeight;
    mobileNav.classList.add('is-open');
    burger.classList.add('is-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Закрыть меню');
    document.body.style.overflow = 'hidden';
  };
  if (burger && mobileNav) {
    burger.addEventListener('click', () => {
      if (mobileNav.classList.contains('is-open')) closeMobileNav();
      else openMobileNav();
    });
    mobileNav.querySelectorAll('a').forEach((a) => a.addEventListener('click', closeMobileNav));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) closeMobileNav();
    });
    window.addEventListener('resize', () => {
      /* Бургер показывается до 1100px — до этого же порога меню и должно жить. */
      if (window.innerWidth > 1100) closeMobileNav();
    });
  }

  /* ---------- smooth anchor offset ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length <= 1) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  });

  /* ---------- reveal on scroll (IntersectionObserver) ---------- */
  const revealTargets = document.querySelectorAll(
    '.section__head, .pick__card, .pick__mount-cta, .pick__help, .pick__gifts, .specs__row, .step, .scenario, .order__head, .contacts, .reviews, .footer__inner, .install__video, .specs__compare'
  );
  revealTargets.forEach((el) => el.classList.add('reveal'));

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -60px 0px' }
  );
  revealTargets.forEach((el) => io.observe(el));

  /* ---------- dial: animate when hero in view ---------- */
  if (dialSvg && dialNum) {
    const targetVal = parseInt(dialNum.textContent, 10) || 45;
    const totalLen = 691;
    dialSvg.style.strokeDashoffset = totalLen;

    const dialObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const pct = targetVal / 60;
          const offset = totalLen * (1 - pct);
          dialSvg.style.strokeDashoffset = offset;

          let current = 0;
          const step = Math.max(1, Math.round(targetVal / 60));
          const tick = () => {
            current += step;
            if (current >= targetVal) {
              dialNum.textContent = targetVal;
              return;
            }
            dialNum.textContent = current;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
          dialObserver.disconnect();
        });
      },
      { threshold: 0.4 }
    );
    dialObserver.observe(document.querySelector('.dial'));
  }


  /* ---------- Model thumbs (галерея) ---------- */
  document.querySelectorAll('.model__thumbs').forEach((group) => {
    const thumbs = group.querySelectorAll('.model__thumb');
    const photo = group.parentElement.querySelector('.model__photo-img');
    if (!photo) return;
    const source = photo.parentElement.querySelector('source');
    const altMap = (() => {
      try { return JSON.parse(group.dataset.thumbAltMap || '{}'); }
      catch (_) { return {}; }
    })();
    thumbs.forEach((thumb) => {
      thumb.addEventListener('click', () => {
        thumbs.forEach((t) => t.classList.remove('is-active'));
        thumb.classList.add('is-active');
        const src = thumb.dataset.thumbSrc;
        if (!src) return;
        const alt = altMap[thumb.dataset.thumbKey || ''];
        /* Меняем source + img — иначе <picture> в некоторых браузерах может не перерендерить */
        if (source) source.srcset = src;
        if (photo.getAttribute('src') === src) return; // уже загружена эта картинка
        photo.style.opacity = '0.55';
        photo.src = src;
        photo.srcset = src;
        if (alt) photo.alt = alt;
        photo.addEventListener('load', () => {
          photo.style.opacity = '';
        }, { once: true });
      });
    });
  });

  /* ---------- Tabs (install — active/passive) ---------- */
  /* Старая bindTabs('.order__variant', 'kit') удалена вместе с разделением
     на летний/зимний комплект — вариантов комплекта больше нет, только
     тип коляски (active/passive), который уже обрабатывается через radio
     в форме заказа. Install-табы (активная/пассивная коляска) реализованы
     отдельно через свой механизм (см. ниже — install__video). */

  /* ---------- Custom video player (gated loading + full controls) ---------- */
  const videoPlayers = new Map();

  const isMobile = () => {
    return window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(max-width: 700px)').matches ||
        'ontouchstart' in window;
  };

  const formatTime = (sec) => {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec % 60);
    const m = Math.floor(sec / 60) % 60;
    const h = Math.floor(sec / 3600);
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  };

  const parseSources = (root) => {
    /* data-player-sources='[{"label":"1080p","src":"…"},{"label":"720p","src":"…"}]' */
    const raw = root.getAttribute('data-player-sources');
    if (!raw) return null;
    try {
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || arr.length === 0) return null;
      return arr.filter((s) => s && s.src && s.label);
    } catch (e) {
      console.warn('video: invalid data-player-sources', e);
      return null;
    }
  };

  const setSeekFill = (player, pct) => {
    const fill = player.seek.querySelector('.vp__seek-fill');
    const thumb = player.seek.querySelector('.vp__seek-thumb');
    const p = Math.max(0, Math.min(100, pct));
    fill.style.width = p + '%';
    thumb.style.left = p + '%';
    player.seek.setAttribute('aria-valuenow', String(Math.round(p)));
  };

  const setVolumeFill = (player, vol) => {
    const v = Math.max(0, Math.min(1, vol));
    player.volume.querySelector('.vp__volume-fill').style.width = (v * 100) + '%';
    player.volume.querySelector('.vp__volume-thumb').style.left = (v * 100) + '%';
    player.volume.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  };

  const updateMuteUI = (player) => {
    const muted = player.video.muted || player.video.volume === 0;
    player.root.classList.toggle('is-muted', muted);
    player.mute.setAttribute(
      'aria-label',
      muted ? 'Включить звук' : 'Выключить звук'
    );
  };

  const updatePlayUI = (player) => {
    /* playing = реально проигрывается. ended считается «остановлен»,
       paused — тоже. readyState не нужен: play/pause events приходят тогда,
       когда состояние уже корректное (video действительно играет или стоит). */
    const playing = !player.video.paused && !player.video.ended;
    player.root.classList.toggle('is-playing', playing);
    player.root.classList.toggle('is-paused', !playing);
    player.play.setAttribute('aria-label', playing ? 'Пауза' : 'Воспроизвести');
  };

  const setStatus = (player, state, msg) => {
    player.root.classList.remove('is-loading', 'is-error');
    const status = player.root.querySelector('.vp__status');
    if (state === 'loading') {
      player.root.classList.add('is-loading');
      status.textContent = 'Загрузка…';
    } else if (state === 'error') {
      player.root.classList.add('is-error');
      status.innerHTML = '<span>Видео недоступно</span><span class="vp__status-msg"></span>';
      const m = status.querySelector('.vp__status-msg');
      if (m) m.textContent = msg || 'Нажмите, чтобы попробовать снова';
    } else {
      status.textContent = '';
    }
  };

  const loadInitialSource = (player) => { ensureSource(player); };

  const tryPlay = (player) => {
    ensureSource(player);
    /* При первом ручном play (user gesture) снимаем mute — у всех плееров.
       Без этого браузер всё равно проигрывает muted, и пользователь
       слышит тишину вместо озвучки ролика. */
    player.video.muted = false;
    updateMuteUI(player);
    const fire = () => {
      const p = player.video.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { setStatus(player, null); }).catch((err) => {
          if (err && err.name === 'AbortError') return;
          /* Если браузер всё-таки отказал — оставляем muted=true, чтобы
             иконка mute-состояния соответствовала реальности (нет звука),
             и не показывали "звук вкл" при фактическом отсутствии. */
          player.video.muted = true;
          updateMuteUI(player);
          const p2 = player.video.play();
          if (p2 && typeof p2.then === 'function') {
            p2.then(() => setStatus(player, null)).catch(() => setStatus(player, 'error'));
          } else {
            setStatus(player, 'error');
          }
        });
      }
    };
    if (player.video.readyState >= 2) {
      fire();
    } else {
      setStatus(player, 'loading');
      const onReady = () => { fire(); };
      player.video.addEventListener('loadeddata', onReady, { once: true });
      player.video.addEventListener('error', () => setStatus(player, 'error'), { once: true });
    }
  };

  const ensureSource = (player) => {
    if (player.video.src) return;
    if (player.sources && player.sources.length > 0) {
      const initial = player.sources.find((s) => s.default) || player.sources[0];
      player.currentQuality = initial.label;
      player.video.src = pickBestSource(player.video, initial.src);
    } else {
      player.video.src = pickBestSource(player.video, player.src);
    }
    /* До явного Play качаем только метаданные (для превью-постера).
       При play() браузер догружает поток и стартует почти мгновенно. */
    try { player.video.preload = 'metadata'; } catch (e) {}
    try { player.video.load(); } catch (e) { /* noop */ }
  };

  /* Возврат src как есть. Раньше здесь был webm/mp4 autoselect через
     canPlayType('video/webm; codecs="vp9, opus"'); отключён, потому что
     в репо только .mp4. Когда появятся .webm рядом — раскомментировать. */
  const pickBestSource = (video, src) => src;
  /* const pickBestSource = (video, src) => {
    if (!src || !/\.mp4(\?|$)/i.test(src)) return src;
    const webm = src.replace(/\.mp4(\?|$)/i, '.webm$1');
    const ok = (() => {
      try { return video.canPlayType('video/webm; codecs="vp9, opus"') !== ''; }
      catch (e) { return false; }
    })();
    return ok ? webm : src;
  }; */

  const captureFirstFrame = (player) => {
    /* Используем первый кадр видео как постер.
       Снимок делаем после loadeddata; рисуем в canvas → toDataURL → <img>.
       Если у плеера data-player-no-snap="true" — оставляем статичный постер
       из data-player-poster как есть (используется для проморолика, где
       заранее выбран конкретный кадр). */
    if (player.root.getAttribute('data-player-no-snap') === 'true') return;
    const v = player.video;
    if (!player.poster) return;
    let done = false;
    const snap = () => {
      if (done) return;
      done = true;
      const rect = player.root.getBoundingClientRect();
      const w = Math.max(64, Math.min(960, Math.round(rect.width || 480)));
      const h = Math.max(64, Math.round((rect.height || w * 9 / 16)));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      try {
        ctx.drawImage(v, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        if (dataUrl && dataUrl.length > 200) player.poster.src = dataUrl;
      } catch (err) {
        /* CORS-tainted video может бросить SecurityException — игнор, оставляем статичный постер */
      }
    };
    v.addEventListener('loadeddata', snap, { once: true });
  };

  const bindSlider = (el, onChange, onCommit) => {
    let dragging = false;
    const setFromEvent = (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      const ratio = Math.max(0, Math.min(1, x / rect.width));
      onChange(ratio);
      return ratio;
    };
    el.addEventListener('mousedown', (e) => {
      dragging = true;
      el.classList.add('is-dragging');
      setFromEvent(e);
      const move = (ev) => { if (dragging) setFromEvent(ev); };
      const up = (ev) => {
        if (dragging) {
          dragging = false;
          el.classList.remove('is-dragging');
          if (onCommit) onCommit(setFromEvent(ev));
        }
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
      e.preventDefault();
    });
    el.addEventListener('touchstart', (e) => {
      el.classList.add('is-dragging');
      setFromEvent(e);
      const move = (ev) => { setFromEvent(ev); };
      const end = (ev) => {
        el.classList.remove('is-dragging');
        const t = (ev.changedTouches && ev.changedTouches[0]) || ev;
        if (onCommit) onCommit(setFromEvent(t));
        el.removeEventListener('touchmove', move);
        el.removeEventListener('touchend', end);
      };
      el.addEventListener('touchmove', move, { passive: true });
      el.addEventListener('touchend', end);
    }, { passive: true });
    el.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.1 : 0.02;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { onChange(Math.max(0, parseFloat(el.getAttribute('aria-valuenow') || '0') / 100 - step)); e.preventDefault(); if (onCommit) onCommit((parseFloat(el.getAttribute('aria-valuenow') || '0')) / 100); }
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { onChange(Math.min(1, (parseFloat(el.getAttribute('aria-valuenow') || '0') + step * 100) / 100)); e.preventDefault(); if (onCommit) onCommit((parseFloat(el.getAttribute('aria-valuenow') || '0')) / 100); }
      if (e.key === 'Home') { onChange(0); e.preventDefault(); if (onCommit) onCommit(0); }
      if (e.key === 'End') { onChange(1); e.preventDefault(); if (onCommit) onCommit(1); }
    });
  };

  const buildQualityMenu = (player) => {
    /* Если источник всего один — кнопка всё равно видна, но меню не открывается
       и показывает текущее качество. Это убирает "Auto" без выбора. */
    if (!player.sources || player.sources.length < 1) {
      player.quality.hidden = true;
      return;
    }
    /* Сразу показываем текущее качество (по умолчанию = sources[0].label или default). */
    const initialLabel = (player.sources.find((s) => s.default) || player.sources[0]).label;
    player.currentQuality = initialLabel;
    if (player.qualityLabel) player.qualityLabel.textContent = initialLabel;
    player.quality.hidden = false;
    if (player.sources.length === 1) {
      /* Один источник — оставляем только индикатор текущего разрешения. */
      player.quality.disabled = true;
      player.quality.setAttribute('aria-disabled', 'true');
      player.quality.classList.add('vp__quality--single');
      return;
    }
    player.quality.disabled = false;
    player.quality.removeAttribute('aria-disabled');
    player.quality.classList.remove('vp__quality--single');
    const wrap = document.createElement('div');
    wrap.className = 'vp__quality-menu';
    player.root.appendChild(wrap);
    const render = () => {
      wrap.innerHTML = '';
      player.sources.forEach((s) => {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'vp__quality-opt' + (s.label === player.currentQuality ? ' is-current' : '');
        opt.textContent = s.label;
        opt.addEventListener('click', () => {
          if (s.label === player.currentQuality) {
            wrap.classList.remove('is-open');
            return;
          }
          /* Запоминаем позицию и wasPlaying ДО смены src, чтобы корректно
             возобновить воспроизведение после загрузки новых метаданных. */
          const wasPlaying = !player.video.paused && !player.video.ended;
          const t = player.video.currentTime || 0;

          /* Переключаем UI в loading-режим:
             - снимаем is-ready (чтобы не показывать пустой vp__el)
             - снимаем is-playing (чтобы big-play был виден, иконка play корректна)
             - снимаем is-paused (чтобы контролы появились на :hover) */
          player.root.classList.remove('is-ready', 'is-playing', 'is-paused');
          setStatus(player, 'loading');

          player.currentQuality = s.label;
          if (player.qualityLabel) player.qualityLabel.textContent = s.label;
          /* Перерисовываем меню, чтобы is-current встал на новый пункт
             (до того, как свернём выпадашку). Без этого все опции остаются
             со старым is-current. */
          render();

          /* Ставим src и сразу load(). currentTime сбросится в 0;
             корректную позицию восстановим на loadedmetadata. */
          player.video.src = pickBestSource(player.video, s.src);
          try { player.video.load(); } catch (e) { /* noop */ }

          const onMeta = () => {
            /* Восстанавливаем позицию и, если видео играло, запускаем play. */
            try { player.video.currentTime = t; } catch (e) { /* noop */ }
            if (wasPlaying) {
              player.video.play().then(() => setStatus(player, null)).catch(() => setStatus(player, 'error'));
            } else {
              setStatus(player, null);
            }
          };
          player.video.addEventListener('loadedmetadata', onMeta, { once: true });

          wrap.classList.remove('is-open');
        });
        wrap.appendChild(opt);
      });
    };
    player.quality.addEventListener('click', (e) => {
      e.stopPropagation();
      wrap.classList.toggle('is-open');
    });
    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target) && e.target !== player.quality) wrap.classList.remove('is-open');
    });
    render();
  };

  const initPlayer = (root) => {
    const player = {
      root,
      video: root.querySelector('.vp__el'),
      poster: root.querySelector('.vp__poster'),
      bigPlay: root.querySelector('.vp__big-play'),
      play: root.querySelector('.vp__play'),
      mute: root.querySelector('.vp__mute'),
      volume: root.querySelector('.vp__volume'),
      seek: root.querySelector('.vp__seek'),
      fs: root.querySelector('.vp__fs'),
      quality: root.querySelector('.vp__quality'),
      qualityLabel: root.querySelector('.vp__quality-label'),
      src: root.getAttribute('data-player-src') || '',
      sources: parseSources(root),
      currentQuality: null,
      noFs: root.getAttribute('data-player-no-fs') === 'true',
      _controlsVisible: true,
      _isMobile: isMobile(),
    _suppressNextClick: false,
    };

    if (!player.video) return null;

    const posterUrl = root.getAttribute('data-player-poster');
    if (posterUrl && player.poster) player.poster.src = posterUrl;

    if (root.getAttribute('data-player-loop') === 'true') player.video.loop = true;

    /* Начальная громкость — из localStorage или 1 */
    let storedVol = 1;
    try {
      const v = localStorage.getItem('vp:volume');
      if (v !== null && !Number.isNaN(parseFloat(v))) storedVol = Math.max(0, Math.min(1, parseFloat(v)));
    } catch (e) { /* localStorage недоступен — игнор */ }
    player.video.volume = storedVol;
    setVolumeFill(player, storedVol);
    updateMuteUI(player);

    /* Превью-загрузка при hover/focus — файл начнёт качаться до клика Play. */
    const primeLoad = () => {
      if (player.video.src) return;
      ensureSource(player);
    };
    root.addEventListener('mouseenter', primeLoad);
    root.addEventListener('focusin', primeLoad);
    root.addEventListener('touchstart', (e) => {
      primeLoad();

      // Если контролы скрыты, показываем их и подавляем следующий click
      if (player._isMobile && !player._controlsVisible) {
        showControls();
        player._suppressNextClick = true;
        setTimeout(() => {
          player._suppressNextClick = false;
        }, 300);
      }
    }, { passive: true });
    /* И на visibility — когда плеер появляется в viewport */
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) primeLoad(); });
      }, { rootMargin: '200px' });
      io.observe(root);
    }

    /* Контролы как в профессиональных плеерах: видны после любой активности
       (клик/тач/move/key) и сами скрываются через 2с во время воспроизведения.
       На паузе таймер не запускается — контролы остаются видимыми. */
    const CONTROLS_HIDE_MS = 2000;
    /* Флаг "контролы только что показаны из скрытого состояния во время игры":
       используется, чтобы первый тап (touchstart→click) шёл только на показ, а
       не долетал до центральной кнопки и не ставил видео на паузу. На мобиле
       capture-хендлер showControls снимает is-controls-hidden раньше, чем click
       успевает дойти до .vp__big-play, — без этого флага любой тап по видео
       ставил бы паузу. */
    const showControls = () => {
      player._controlsVisible = true;
      player.root.classList.remove('is-controls-hidden');
      clearTimeout(player._hideTimer);

      // На десктопе контролы всегда видны при наведении
      if (!player._isMobile) {
        player.root.classList.add('is-hovering');
      }

      // Таймер скрытия только для мобильных во время воспроизведения
      if (player._isMobile && !player.video.paused && !player.video.ended) {
        player._hideTimer = setTimeout(hideControls, CONTROLS_HIDE_MS);
      }
    };

    const hideControls = () => {
      // На десктопе не скрываем контролы, если курсор над плеером
      if (!player._isMobile && player.root.matches(':hover')) return;

      // Скрываем только если видео играет
      if (player.video.paused || player.video.ended) return;

      player._controlsVisible = false;
      player.root.classList.add('is-controls-hidden');
      if (!player._isMobile) {
        player.root.classList.remove('is-hovering');
      }
    };
    player.showControls = showControls;
    player.hideControls = hideControls;
    /* Обработчики для показа контролов */
    if (!player._isMobile) {
      // Десктоп: показываем контролы при наведении
      root.addEventListener('mouseenter', showControls);
      root.addEventListener('mousemove', showControls);
      root.addEventListener('mouseleave', () => {
        if (!player.video.paused && !player.video.ended) {
          hideControls();
        }
      });
      root.addEventListener('focusin', showControls);
    } else {
      // Мобильные: показываем контролы при тапе
      root.addEventListener('touchstart', () => {
        if (!player._controlsVisible) {
          showControls();
        }
      }, { passive: true });
    }

    /* Big play = основная кнопка запуска.
       На мобиле во время воспроизведения .vp__big-play показывается как
       полупрозрачный круг со значком паузы (display: grid из @media ≤700px).
       Когда контролы только что были скрыты и пользователь тапает, чтобы их
       вернуть, capture-хендлер touchstart уже снял is-controls-hidden — без
       флага _suppressClick click пробежал бы до big-play и поставил видео на
       паузу. Поэтому в первые ~350мс после показа click на big-play
       игнорируется. */
    player.bigPlay.addEventListener('click', (e) => {
      e.stopPropagation(); // Предотвращаем всплытие к video click
      e.preventDefault(); // Предотвращаем двойное срабатывание на мобильных

      if (player._isMobile && !player._controlsVisible) {
        showControls();
        return;
      }

      if (player.video.paused || player.video.ended) {
        tryPlay(player);
      } else {
        player.video.pause();
      }
      // Не вызываем showControls() здесь - он вызовется из обработчика play/pause
    });

    /* Внутренний play/pause */
    player.play.addEventListener('click', (e) => {
      e.stopPropagation(); // Предотвращаем всплытие к video click
      e.preventDefault(); // Предотвращаем двойное срабатывание на мобильных

      if (player.video.paused || player.video.ended) {
        tryPlay(player);
      } else {
        player.video.pause();
      }
      // Не вызываем showControls() здесь - он вызовется из обработчика play/pause
    });

    /* Синхронизируем классы is-playing/is-paused с реальным состоянием видео
       при инициализации. Без этого CSS-правила .vp:not(.is-paused) срабатывают
       и на свежем плеере, переключая центральную кнопку на значок pause ещё
       до старта воспроизведения. */
    updatePlayUI(player);

    /* Mute */
    player.mute.addEventListener('click', () => {
      if (player.video.muted || player.video.volume === 0) {
        player.video.muted = false;
        if (player.video.volume === 0) { player.video.volume = storedVol || 0.5; setVolumeFill(player, player.video.volume); }
      } else {
        player.video.muted = true;
      }
      updateMuteUI(player);
    });

    /* Volume slider */
    bindSlider(player.volume, (ratio) => {
      player.video.muted = false;
      player.video.volume = ratio;
      setVolumeFill(player, ratio);
      updateMuteUI(player);
    }, (ratio) => {
      try { localStorage.setItem('vp:volume', String(ratio)); } catch (e) {}
    });

    /* Seek slider */
    bindSlider(player.seek, (ratio) => {
      if (player.video.duration) {
        setSeekFill(player, ratio * 100);
      }
    }, (ratio) => {
      if (player.video.duration) {
        player.video.currentTime = ratio * player.video.duration;
      }
    });

    /* Fullscreen (только если не data-player-no-fs) */
    if (!player.noFs) {
      player.fs.addEventListener('click', () => {
        const inFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        if (inFs) {
          (document.exitFullscreen || document.webkitExitFullscreen).call(document);
        } else {
          const req = player.root.requestFullscreen || player.root.webkitRequestFullscreen;
          if (req) req.call(player.root);
        }
      });
      const onFsChange = () => {
        const inFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        player.root.classList.toggle('is-fullscreen', inFs);
        player.fs.setAttribute('aria-label', inFs ? 'Свернуть' : 'На весь экран');
      };
      document.addEventListener('fullscreenchange', onFsChange);
      document.addEventListener('webkitfullscreenchange', onFsChange);

      player.video.addEventListener('dblclick', () => player.fs.click());
    }

    /* Клик по видео: пауза/воспроизведение */
    const handleVideoClick = (e) => {
      // Проверяем, не кликнули ли по контролам
      if (e.target.closest('.vp__controls') || e.target.closest('.vp__big-play')) {
        return; // Клик по контролам, не обрабатываем здесь
      }

      // Если это подавленный клик после показа контролов
      if (player._suppressNextClick) {
        player._suppressNextClick = false;
        return;
      }

      if (player._isMobile) {
        // Мобильная логика
        if (!player._controlsVisible) {
          // Первый тап: показываем контролы
          showControls();
          return;
        }

        // Контролы видны: пауза при клике на видео во время воспроизведения
        if (!player.video.paused && !player.video.ended) {
          player.video.pause();
          // Не вызываем showControls() здесь
        }
      } else {
        // Десктоп: клик по видео переключает play/pause
        if (player.video.paused || player.video.ended) {
          tryPlay(player);
        } else {
          player.video.pause();
          // Не вызываем showControls() здесь
        }
      }
    };

    player.video.addEventListener('click', handleVideoClick);

    /* Состояния видео */
        player.video.addEventListener('play', () => {
      /* Single-active rule: при старте любого плеера пауза всем остальным. */
      for (const other of videoPlayers.values()) {
        if (other === player) continue;
        if (!other.video.paused) {
          other.video.pause();
        }
      }
      updatePlayUI(player);

      // Показываем контролы напрямую, без вызова showControls
      player._controlsVisible = true;
      player.root.classList.remove('is-controls-hidden');

      // Явно запускаем таймер скрытия для мобильных
      if (player._isMobile) {
        clearTimeout(player._hideTimer);
        player._hideTimer = setTimeout(hideControls, CONTROLS_HIDE_MS);
      }
    });
        player.video.addEventListener('pause', () => {
      updatePlayUI(player);
      clearTimeout(player._hideTimer);

      // Показываем контролы напрямую
      player._controlsVisible = true;
      player.root.classList.remove('is-controls-hidden');
    });
    player.video.addEventListener('ended', () => {
      if (player.video.loop) return;
      updatePlayUI(player);
      player.bigPlay.hidden = false;
      clearTimeout(player._hideTimer);
      showControls();
    });
    player.video.addEventListener('timeupdate', () => {
      const t = player.video.currentTime || 0;
      const d = player.video.duration || 0;
      const cur = root.querySelector('.vp__time-cur');
      const dur = root.querySelector('.vp__time-dur');
      if (cur) cur.textContent = formatTime(t);
      if (dur) dur.textContent = formatTime(d);
      if (d > 0) setSeekFill(player, (t / d) * 100);
    });
    player.video.addEventListener('durationchange', () => {
      const dur = root.querySelector('.vp__time-dur');
      if (dur) dur.textContent = formatTime(player.video.duration || 0);
    });
    player.video.addEventListener('progress', () => {
      if (!player.video.duration || !player.video.buffered.length) return;
      const end = player.video.buffered.end(player.video.buffered.length - 1);
      const pct = (end / player.video.duration) * 100;
      const buf = player.seek.querySelector('.vp__seek-buffer');
      if (buf) buf.style.width = Math.min(100, pct) + '%';
    });
    player.video.addEventListener('waiting', () => {
      if (player.video.paused) return;
      setStatus(player, 'loading');
    });
    player.video.addEventListener('canplay', () => setStatus(player, null));
    player.video.addEventListener('loadeddata', () => {
      player.root.classList.add('is-ready');
    });
    player.video.addEventListener('error', () => {
      setStatus(player, 'error', 'Не удалось загрузить видео');
    });
    /* Снимок первого кадра — после загрузки метаданных. Используется как постер. */
    captureFirstFrame(player);

    /* Клик по статусу ошибки — повтор */
    const statusEl = root.querySelector('.vp__status');
    if (statusEl) {
      statusEl.addEventListener('click', () => {
        if (player.root.classList.contains('is-error')) {
          setStatus(player, 'loading');
          ensureSource(player);
          try { player.video.load(); } catch (e) {}
          tryPlay(player);
        }
      });
    }

    /* Качество */
    buildQualityMenu(player);

    return player;
  };

  document.querySelectorAll('[data-player]').forEach((root) => {
    const player = initPlayer(root);
    if (player) videoPlayers.set(root, player);
  });

  /* Global hotkeys — срабатывают для плеера, на котором hover или focus. */
  const getActivePlayer = () => {
    /* Приоритет: focused элемент внутри плеера → hovered плеер. */
    const active = document.activeElement;
    if (active && active.closest) {
      const r = active.closest('[data-player]');
      if (r && videoPlayers.has(r)) return videoPlayers.get(r);
    }
    /* hover fallback */
    for (const p of videoPlayers.values()) {
      if (p.root.matches(':hover')) return p;
    }
    return null;
  };
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    /* не перехватываем клавиши при активном вводе в обычном поле (хотя у нас их нет) */
    const player = getActivePlayer();
    if (!player) return;
    const key = e.key;
    if (key === ' ' || key === 'k' || key === 'K') {
      if (player.video.paused || player.video.ended) tryPlay(player);
      else player.video.pause();
      e.preventDefault();
    } else if (key === 'ArrowLeft') {
      player.video.currentTime = Math.max(0, player.video.currentTime - 5);
      e.preventDefault();
    } else if (key === 'ArrowRight') {
      player.video.currentTime = Math.min(player.video.duration || 0, player.video.currentTime + 5);
      e.preventDefault();
    } else if (key === 'm' || key === 'M' || key === 'ь' || key === 'Ь') {
      player.video.muted = !player.video.muted;
      updateMuteUI(player);
      e.preventDefault();
    } else if ((key === 'f' || key === 'F' || key === 'а' || key === 'А') && !player.noFs) {
      player.fs.click();
      e.preventDefault();
    } else if (key === 'j' || key === 'J') {
      player.video.currentTime = Math.max(0, player.video.currentTime - 10);
      e.preventDefault();
    } else if (key === 'l' || key === 'L') {
      player.video.currentTime = Math.min(player.video.duration || 0, player.video.currentTime + 10);
      e.preventDefault();
    }
  });

  /* Install tabs: при переключении вкладки пауза других плееров */
  const videoRoot = document.querySelector('[data-video-tabs]');
  if (videoRoot) {
    const tabs = videoRoot.querySelectorAll('.install__video-tab');
    const panes = videoRoot.querySelectorAll('.install__video-pane');
    const metas = videoRoot.querySelectorAll('[data-install-meta-for]');

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const targetId = tab.getAttribute('aria-controls');
        const targetPane = targetId ? videoRoot.querySelector('#' + targetId) : null;

        tabs.forEach((other) => {
          const active = other === tab;
          other.classList.toggle('is-active', active);
          other.setAttribute('aria-selected', active ? 'true' : 'false');
          other.tabIndex = active ? 0 : -1;
        });

        panes.forEach((pane) => {
          const panePlayer = pane.querySelector('[data-player]');
          if (pane === targetPane) {
            pane.removeAttribute('hidden');
          } else {
            pane.setAttribute('hidden', '');
            /* panePlayer — это <div class="vp" data-player>, у него нет свойства .video.
               Достаём сам <video> через querySelector, чтобы вызвать pause(). */
            const v = panePlayer && panePlayer.querySelector('.vp__el');
            if (v) v.pause();
          }
        });

        metas.forEach((m) => {
          if (m.getAttribute('data-install-meta-for') === targetId) {
            m.removeAttribute('hidden');
          } else {
            m.setAttribute('hidden', '');
          }
        });
      });
    });
  }

  /* ---------- Parallax (hero chips) — disabled on touch & reduced-motion ---------- */
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const chips = document.querySelectorAll('.hero__chip');
  const visual = document.querySelector('.hero__visual');
  if (visual && chips.length && window.matchMedia('(pointer: fine)').matches && !reduceMotion) {
    visual.addEventListener('mousemove', (e) => {
      const rect = visual.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      chips.forEach((chip, i) => {
        const depth = (i + 1) * 6;
        chip.style.transform = `translate(${x * depth}px, ${y * depth}px)`;
      });
    });
    visual.addEventListener('mouseleave', () => {
      chips.forEach((chip) => (chip.style.transform = ''));
    });
  }

  /* ---------- Lightbox: клик по [data-zoom-src] открывает на полный экран ----------
     Одиночный режим (по умолчанию): одна картинка, без навигации.
     Групповой режим (data-zoom-group): навигация prev/next, счётчик и миниатюры. */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = lightbox ? lightbox.querySelector('.lightbox__img') : null;
  const lightboxClose = lightbox ? lightbox.querySelector('.lightbox__close') : null;
  const lightboxPrev = lightbox ? lightbox.querySelector('[data-lightbox-prev]') : null;
  const lightboxNext = lightbox ? lightbox.querySelector('[data-lightbox-next]') : null;
  const lightboxCounter = lightbox ? lightbox.querySelector('[data-lightbox-counter]') : null;
  const lightboxCounterCur = lightbox ? lightbox.querySelector('[data-lightbox-current]') : null;
  const lightboxCounterTot = lightbox ? lightbox.querySelector('[data-lightbox-total]') : null;
  const lightboxThumbs = lightbox ? lightbox.querySelector('[data-lightbox-thumbs]') : null;
  let lastFocus = null;
  let lbGroup = null;     /* { items: [...], index: number } или null */
  let lbTouchX = null;    /* для свайпа */

  const setNavVisible = (show) => {
    [lightboxPrev, lightboxNext, lightboxCounter, lightboxThumbs].forEach((el) => {
      if (!el) return;
      if (show) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });
    if (lightbox) lightbox.classList.toggle('is-group', !!show);
  };

  const renderLightbox = () => {
    if (!lbGroup) return;
    const item = lbGroup.items[lbGroup.index];
    if (!item) return;
    lightboxImg.src = item.dataset.zoomSrc;
    lightboxImg.alt = item.dataset.zoomAlt || '';
    if (lightboxCounterCur) lightboxCounterCur.textContent = String(lbGroup.index + 1);
    if (lightboxCounterTot) lightboxCounterTot.textContent = String(lbGroup.items.length);
    /* подсветить активную миниатюру + прокрутить её в видимую зону */
    if (lightboxThumbs) {
      lightboxThumbs.querySelectorAll('.lightbox__thumb').forEach((t, i) => {
        t.classList.toggle('is-active', i === lbGroup.index);
        t.setAttribute('aria-selected', i === lbGroup.index ? 'true' : 'false');
      });
      const active = lightboxThumbs.querySelector('.lightbox__thumb.is-active');
      if (active && typeof active.scrollIntoView === 'function') {
        active.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      }
    }
  };

  const buildThumbs = () => {
    if (!lightboxThumbs || !lbGroup) return;
    lightboxThumbs.innerHTML = '';
    lbGroup.items.forEach((item, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lightbox__thumb';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-label', `Изображение ${i + 1} из ${lbGroup.items.length}`);
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = item.dataset.zoomThumb || item.dataset.zoomSrc;
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        lbGroup.index = i;
        renderLightbox();
      });
      lightboxThumbs.appendChild(btn);
    });
  };

  const navigate = (delta) => {
    if (!lbGroup || lbGroup.items.length < 2) return;
    const len = lbGroup.items.length;
    lbGroup.index = ((lbGroup.index + delta) % len + len) % len;
    renderLightbox();
  };

  const openLightbox = (src, alt, trigger) => {
    if (!lightbox || !lightboxImg) return;
    lastFocus = trigger || document.activeElement;
    const groupName = trigger && trigger.dataset.zoomGroup;
    if (groupName) {
      /* В группу попадают только видимые кадры: свёрнутые «показать ещё»
         и кадры из скрытой вкладки в навигацию не должны попадать. */
      const items = Array.from(document.querySelectorAll(`[data-zoom-group="${groupName}"]`))
        .filter((el) => el.offsetParent !== null);
      const index = items.indexOf(trigger);
      lbGroup = { items, index: index >= 0 ? index : 0 };
      setNavVisible(true);
      buildThumbs();
      renderLightbox();
    } else {
      lbGroup = null;
      setNavVisible(false);
      lightboxImg.src = src;
      lightboxImg.alt = alt || '';
    }
    lightbox.hidden = false;
    document.body.classList.add('lightbox-open');
    (lightboxClose || lightbox).focus();
  };

  const closeLightbox = () => {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.classList.remove('lightbox-open');
    lbGroup = null;
    if (lightboxThumbs) lightboxThumbs.innerHTML = '';
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
  };

  /* Кешируем миниатюру (для быстрого рендера) — production-quality */
  document.querySelectorAll('[data-zoom-src]').forEach((btn) => {
    /* у gallery-ячеек thumb уже есть рядом — подсунем его как миниатюру */
    if (!btn.dataset.zoomThumb) {
      const innerImg = btn.querySelector('img');
      if (innerImg && innerImg.src) btn.dataset.zoomThumb = innerImg.src;
    }
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openLightbox(btn.dataset.zoomSrc, btn.dataset.zoomAlt, btn);
    });
  });

  if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
  if (lightboxPrev) lightboxPrev.addEventListener('click', () => navigate(-1));
  if (lightboxNext) lightboxNext.addEventListener('click', () => navigate(1));
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  /* Клавиатура */
  document.addEventListener('keydown', (e) => {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') { closeLightbox(); return; }
    if (!lbGroup) return;
    if (e.key === 'ArrowLeft')  { navigate(-1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { navigate(1);  e.preventDefault(); }
  });

  /* Touch-свайп (горизонтальный) */
  if (lightbox) {
    lightbox.addEventListener('touchstart', (e) => {
      if (!lbGroup) return;
      const t = e.touches[0];
      lbTouchX = t.clientX;
    }, { passive: true });
    lightbox.addEventListener('touchend', (e) => {
      if (!lbGroup || lbTouchX == null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - lbTouchX;
      if (Math.abs(dx) > 40) navigate(dx > 0 ? -1 : 1);
      lbTouchX = null;
    }, { passive: true });
  }

  /* ---------- Gallery tabs: переключение Активная / Пассивная ---------- */
  const galleryTabs = document.querySelectorAll('[data-gallery-tab]');
  const galleryPanes = document.querySelectorAll('.gallery__pane');
  if (galleryTabs.length && galleryPanes.length) {
    const panesById = {};
    galleryPanes.forEach((p) => { panesById[p.id.replace('gallery-pane-', '')] = p; });

    const activate = (id) => {
      galleryTabs.forEach((t) => {
        const on = t.dataset.galleryTab === id;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      Object.entries(panesById).forEach(([k, p]) => { p.hidden = k !== id; });
    };

    galleryTabs.forEach((tab) => {
      tab.addEventListener('click', () => activate(tab.dataset.galleryTab));
      tab.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const list = Array.from(galleryTabs);
        const i = list.indexOf(tab);
        const next = e.key === 'ArrowLeft'
          ? list[(i - 1 + list.length) % list.length]
          : list[(i + 1) % list.length];
        next.focus();
        activate(next.dataset.galleryTab);
      });
    });
  }

  /* ---------- Gallery: «показать все кадры» ----------
     48 кадров подряд превращают секцию в простыню — показываем первые
     ряды, остальное открываем по кнопке. */

  /* Склонение: 1 кадр / 2 кадра / 5 кадров. */
  const pluralFrames = (n) => {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'кадр';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'кадра';
    return 'кадров';
  };

  document.querySelectorAll('.gallery__pane').forEach((pane) => {
    const grid = pane.querySelector('.gallery__grid');
    const moreBtn = pane.querySelector('[data-gallery-more]');
    if (!grid || !moreBtn) return;
    const total = grid.querySelectorAll('.gallery__cell').length;
    if (total <= 10) {
      moreBtn.hidden = true;
      return;
    }
    grid.classList.add('is-collapsed');
    moreBtn.addEventListener('click', () => {
      const collapsed = grid.classList.toggle('is-collapsed');
      moreBtn.setAttribute('aria-expanded', String(!collapsed));
      moreBtn.textContent = collapsed
        ? `Показать все ${total} ${pluralFrames(total)}`
        : 'Свернуть';
    });
  });
})();