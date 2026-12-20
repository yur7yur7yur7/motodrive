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

    /* Sticky CTA visibility — показываем после hero, скрываем у формы */
    if (stickyCta) {
      const heroH = nav.offsetHeight + 480; /* после hero-секции */
      const orderTop = document.getElementById('order');
      const inOrderZone = orderTop ? window.scrollY + window.innerHeight > orderTop.offsetTop + 100 : false;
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
    '.section__head, .pick__card, .pick__help, .pick__gifts, .specs__row, .step, .review, .faq__item, .scenario, .order__head, .order__form, .footer__inner, .install__video, .specs__compare'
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

  /* ---------- phone masks: РФ +7 (___) ___-__-__  ·  РБ +375 (__) ___-__-__ ---------- */
  // Правила стран: cc — международный код цифрами, total — сколько цифр должно быть всего,
  //                segments — куски после кода для шаблона "(a) b-c-d".
  const PHONE_RULES = {
    ru: { name: 'ru', cc: '7',   total: 11, segments: [3, 3, 2, 2], prefix: '+7' },     // +7 (XXX) XXX-XX-XX
    by: { name: 'by', cc: '375', total: 12, segments: [2, 3, 2, 2], prefix: '+375' },   // +375 (XX) XXX-XX-XX
  };

  // Каждое поле с маской хранит:
  //   country  — выбранную пользователем страну ('ru'/'by'),
  //   digits   — «сырые» цифры, которые он набрал (без префикса и разделителей).
  // Сырые цифры нужны, чтобы корректно пересобирать строку при переключении страны
  // и при частичном стирании — мы не пытаемся вытащить цифры из уже отформатированного
  // значения (там мог остаться, например, префикс предыдущей страны).
  const phoneCountry = new WeakMap();
  const phoneDigits  = new WeakMap();

  // Если digits начинаются с явного кода другой страны — это сигнал, что пользователь
  // печатает «чужой» номер: доверяем набору, контрол не важен.
  const detectCountry = (digits) => {
    if (digits.startsWith('375') || digits.startsWith('80')) return 'by';
    if (digits.startsWith('7')   || digits.startsWith('8'))  return 'ru';
    return null;
  };

  const formatByRule = (rule, body) => {
    // Пустое тело → возвращаем '', чтобы нативный placeholder был виден.
    if (body.length === 0) return '';
    let out = rule.prefix;
    let pos = 0;
    const g0 = rule.segments[0];
    out += ' (' + body.slice(pos, pos + g0);
    pos += g0;
    const seps = [') ', '-', '-'];
    for (let i = 1; i < rule.segments.length; i++) {
      if (body.length > pos) {
        out += seps[i - 1] + body.slice(pos, pos + rule.segments[i]);
        pos += rule.segments[i];
      }
    }
    return out;
  };

  // digits — «сырые» цифры, которые реально набрал пользователь (например '9991234567').
  // country — какую страну он выбрал в сегмент-контроле. Возвращаем отформатированную строку.
  const buildPhone = (digits, country) => {
    const c = country || 'ru';
    const rule = PHONE_RULES[c];

    // digits — это тело номера, без международного кода. Если пользователь случайно
    // набрал код вручную (например '375...' в РФ-режиме) — отрезаем его.
    let body = digits;
    if (body.startsWith(rule.cc)) body = body.slice(rule.cc.length);
    else if (c === 'ru' && body.startsWith('8')) body = body.slice(1); // 8... → без ведущей 8
    else if (c === 'by' && body.startsWith('80')) body = body.slice(2); // 80... → без ведущих 80

    const maxBody = rule.total - rule.cc.length;
    return formatByRule(rule, body.slice(0, maxBody));
  };

  // Пересчитать «сырые» цифры по текущему отформатированному значению.
  // Это нужно, чтобы WeakMap всегда синхронизировался с тем, что реально в DOM.
  // Внутри отформатированной строки префикса '+7 '/'+375 ' нет (маска переписывает),
  // так что replace(/\D/g,'') даёт чистые цифры тела + иногда код.
  const refreshDigits = (input) => {
    const country = phoneCountry.get(input) || 'ru';
    const rule = PHONE_RULES[country];
    const raw = (input.value || '').replace(/\D/g, '');
    // Снимаем код, если он там есть, и нормализуем ведущие 8/80.
    let body = raw;
    if (body.startsWith(rule.cc)) body = body.slice(rule.cc.length);
    else if (country === 'ru' && body.startsWith('8')) body = body.slice(1);
    else if (country === 'by' && body.startsWith('80')) body = body.slice(2);
    const maxBody = rule.total - rule.cc.length;
    phoneDigits.set(input, body.slice(0, maxBody));
  };

  const renderPhone = (input) => {
    const country = phoneCountry.get(input) || 'ru';
    const digits = phoneDigits.get(input) || '';
    input.value = buildPhone(digits, country);
    try { input.setSelectionRange(input.value.length, input.value.length); } catch (_) {}
  };

  // Обновить placeholder инпута под выбранную страну.
  const updatePlaceholder = (input) => {
    const country = phoneCountry.get(input) || 'ru';
    const ph = input.dataset['placeholder' + (country === 'by' ? 'By' : 'Ru')];
    if (ph) input.placeholder = ph;
  };

  // Сегмент-контрол выбора страны: переключаем активную кнопку и пересобираем поле.
  const setPhoneCountry = (input, country) => {
    phoneCountry.set(input, country);
    const seg = input.closest('.field').querySelector('.phone-country');
    if (seg) {
      seg.querySelectorAll('.phone-country__btn').forEach((b) => {
        const active = b.dataset.country === country;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
    updatePlaceholder(input);
    // Если пользователь сам набрал цифры явно «чужой» страны — не выбрасываем их.
    // Но в обычном сценарии digits содержит только тело, оно совместимо с обеими странами.
    renderPhone(input);
    validateField(input);
  };

  document.querySelectorAll('input[data-mask="phone"]').forEach((input) => {
    phoneCountry.set(input, 'ru');
    phoneDigits.set(input, '');
    updatePlaceholder(input);
    input.addEventListener('input', () => {
      // input.value сейчас — отформатированная строка из прошлого тика.
      // Извлекаем «сырые» цифры тела, склеиваем с тем, что только что ввёл пользователь
      // (он не мог стереть/добавить ничего, кроме цифр, потому что маска блокирует лишнее).
      const before = phoneDigits.get(input) || '';
      const after  = (input.value || '').replace(/\D/g, '');
      // Длина могла измениться только на ±1 цифру (input вызывается по одному keystroke).
      // Если input.value укоротилось на 1 — значит пользователь нажал backspace.
      //   digits = before без последней цифры.
      // Если удлинилось — приписать новую цифру к before.
      // (Эта эвристика устойчива: маска сама гарантирует, что в input.value только
      // цифры тела + служебные символы.)
      let next;
      const country = phoneCountry.get(input) || 'ru';
      const rule = PHONE_RULES[country];
      // Нормализуем after: убираем код, если он там есть, чтобы корректно сравнивать.
      let body = after;
      if (body.startsWith(rule.cc)) body = body.slice(rule.cc.length);
      else if (country === 'ru' && body.startsWith('8')) body = body.slice(1);
      else if (country === 'by' && body.startsWith('80')) body = body.slice(2);

      const maxBody = rule.total - rule.cc.length;
      body = body.slice(0, maxBody);

      // Если получилось больше, чем было — это ввод новой цифры.
      // Если меньше — стирание.
      if (body.length > before.length) {
        // приписать новые цифры (обычно одна) к before
        next = before + body.slice(before.length);
      } else {
        next = body; // после стирания маска уже подобрала правильный вариант
      }
      phoneDigits.set(input, next);
      renderPhone(input);
      validateField(input);
    });
    input.addEventListener('blur', () => validateField(input));
  });

  document.querySelectorAll('.phone-country').forEach((seg) => {
    seg.addEventListener('click', (e) => {
      const btn = e.target.closest('.phone-country__btn');
      if (!btn) return;
      const country = btn.dataset.country;
      if (!PHONE_RULES[country]) return;
      const input = seg.closest('.field').querySelector('input[data-mask="phone"]');
      if (input) setPhoneCountry(input, country);
    });
  });

  /* ---------- field validation (live) ---------- */
  const validateField = (field) => {
    const wrap = field.closest('.field');
    if (!wrap) return false;
    let ok = true;
    let msg = '';
    const value = (field.value || '').trim();

    if (field.dataset.mask === 'phone') {
      const digits = value.replace(/\D/g, '');
      const country = phoneCountry.get(field) || 'ru';
      const rule = PHONE_RULES[country];
      ok = digits.length === rule.total && digits.startsWith(rule.cc);
      if (value && !ok) msg = `Введите полный номер (${rule.prefix} — ${rule.total - rule.cc.length} цифр после кода)`;
    } else if (field.required && !value) {
      ok = false;
      msg = 'Заполните поле';
    }

    wrap.classList.toggle('field--error', !ok && value.length > 0);
    wrap.classList.toggle('field--valid', ok && value.length > 0);
    const helper = wrap.querySelector('.field__helper');
    if (helper && msg) helper.textContent = msg;
    return ok;
  };

  document.querySelectorAll('[data-form-field]').forEach((f) => {
    f.addEventListener('input', () => validateField(f));
    f.addEventListener('blur', () => validateField(f));
  });

  /* ---------- отправка заявки: реальный POST вместо имитации ---------- */
  const getLeadConfig = () => (
    window.WP_CONFIG && typeof window.WP_CONFIG === 'object' ? window.WP_CONFIG : {}
  );

  const sendLead = async (payload) => {
    const cfg = getLeadConfig();
    const endpoint = String(cfg.endpoint || '').trim();
    if (!endpoint) {
      const err = new Error('endpoint-not-configured');
      err.code = 'no-endpoint';
      throw err;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Number(cfg.timeout) || 12000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
      if (!res.ok) {
        const err = new Error('bad-status');
        err.code = 'http-' + res.status;
        throw err;
      }
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError' && !err.code) err.code = 'timeout';
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  /* Текст ошибки всегда даёт запасной способ связи — «Заявка принята» при
     неудачной отправке показывать нельзя. */
  const leadErrorMessage = (err) => {
    const cfg = getLeadConfig();
    const phone = cfg.phone || '+7 (981) 707-01-00';
    const email = cfg.email || 'wheelpilots@yandex.ru';
    const code = err && err.code;
    if (code === 'no-endpoint') {
      return `Заявка не отправлена: приём заявок на сайте пока не подключён. Позвоните нам — ${phone} — или напишите на ${email}.`;
    }
    if (code === 'timeout') {
      return `Сервер не ответил вовремя, заявка не отправлена. Попробуйте ещё раз или позвоните нам: ${phone}.`;
    }
    return `Не удалось отправить заявку. Попробуйте ещё раз или позвоните нам: ${phone}.`;
  };

  /* ---------- form: валидация + отправка, состояния idle/ready/submitting/success/error ---------- */
  const form = document.querySelector('.order__form');
  if (form) {
    const submitBtn = form.querySelector('[data-submit-btn]');
    const submitLabel = form.querySelector('.order__submit-btn-label');
    const checklist = form.querySelector('[data-submit-checklist]');
    const hintItems = form.querySelectorAll('[data-need]');
    const errorBox = form.querySelector('[data-form-error]');
    const successTitle = form.querySelector('[data-success-title]');
    const successText = form.querySelector('[data-success-text]');
    const restartBtn = form.querySelector('[data-form-restart]');
    const nameInput = form.querySelector('input[name="name"]');
    const phoneInput = form.querySelector('input[name="phone"]');
    const consentInput = form.querySelector('input[name="consent"]');
    const offerInput = form.querySelector('input[name="offer"]');
    const consentLabels = form.querySelectorAll('.consent');
    const defaultLabel = submitLabel ? submitLabel.textContent.trim() : 'Отправить заявку';

    const showError = (msg) => {
      if (!errorBox) return;
      errorBox.textContent = msg;
      errorBox.hidden = false;
    };
    const hideError = () => {
      if (!errorBox) return;
      errorBox.textContent = '';
      errorBox.hidden = true;
    };
    const clearFieldStates = () => {
      form.querySelectorAll('.field').forEach((w) => {
        w.classList.remove('field--error', 'field--valid');
      });
      consentLabels.forEach((l) => l.classList.remove('consent--error'));
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (form.dataset.state === 'submitting') return;
      hideError();

      /* Оба согласия обязательны. */
      const missing = [consentInput, offerInput].filter((c) => c && !c.checked);
      if (missing.length) {
        consentLabels.forEach((label) => {
          const cb = label.querySelector('input[type="checkbox"]');
          if (cb && !cb.checked) label.classList.add('consent--error');
        });
        const firstError = form.querySelector('.consent--error');
        if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        showError('Отметьте обязательные согласия — без них заявку отправить нельзя.');
        return;
      }

      /* Имя + полный телефон. */
      const nameOk = !!(nameInput && nameInput.value.trim().length > 0);
      const phoneOk = !!(phoneInput && validateField(phoneInput));
      if (!nameOk || !phoneOk) {
        if (!nameOk && nameInput) {
          const wrap = nameInput.closest('.field');
          if (wrap) wrap.classList.add('field--error');
          nameInput.focus();
          showError('Укажите имя — так менеджер поймёт, как к вам обращаться.');
        } else if (phoneInput) {
          const wrap = phoneInput.closest('.field');
          if (wrap) wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
          phoneInput.focus();
          showError('Введите телефон полностью — иначе мы не сможем перезвонить.');
        }
        return;
      }

      form.dataset.state = 'submitting';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
      }
      if (submitLabel) submitLabel.textContent = 'Отправляем…';

      const payload = {
        form: 'order',
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        country: phoneCountry.get(phoneInput) || 'ru',
        chair: (form.querySelector('input[name="chair"]:checked') || {}).value || 'active',
        consent: true,
        offer: true,
        hp: (form.querySelector('input[name="hp"]') || {}).value || '',
        consentVersion: form.dataset.consentVersion || '',
        page: window.location.href,
        ts: new Date().toISOString()
      };

      try {
        await sendLead(payload);
        if (successTitle) successTitle.textContent = 'Заявка на предзаказ принята';
        if (successText) successText.textContent = 'Менеджер свяжется с вами в течение 15 минут в рабочее время и подтвердит запись в лист предзаказа. Оплата сейчас не требуется — мы сообщим, когда документы на привод будут готовы.';
        form.reset();
        clearFieldStates();
        form.dataset.state = 'success';
      } catch (err) {
        form.dataset.state = 'error';
        showError(leadErrorMessage(err));
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
        }
        if (submitLabel) submitLabel.textContent = defaultLabel;
      }
    });

    /* Очистить consent-error при отметке */
    const consentBoxes = form.querySelectorAll('.consent input[type="checkbox"]');
    consentBoxes.forEach((cb) => {
      cb.addEventListener('change', () => {
        if (cb.checked) {
          const label = cb.closest('.consent');
          if (label) label.classList.remove('consent--error');
        }
      });
    });

    /* Compat-Check: карточка → preselect chair (radio) */
    document.querySelectorAll('.pick__card[data-chair]').forEach((card) => {
      card.addEventListener('click', () => {
        const chair = card.dataset.chair;
        if (!chair) return;
        const radio = form.querySelector(`input[name="chair"][value="${chair}"]`);
        if (radio) {
          radio.checked = true;
        }
      });
    });

    /* Обновление картинки комплекта при смене типа коляски (active/passive).
       Подарки в комплекте одинаковые — меняется только иллюстрация. */
    const summaryImg = form.parentElement.querySelector('[data-summary-img]');
    if (summaryImg) {
      const applyKitImage = () => {
        try {
          const map = JSON.parse(summaryImg.dataset.summaryMap || '{}');
          const altMap = JSON.parse(summaryImg.dataset.summaryAlt || '{}');
          const chair = (form.querySelector('input[name="chair"]:checked') || {}).value || 'active';
          const key = (chair === 'active' || chair === 'passive') ? chair : 'active';
          const nextSrc = map[key];
          const nextAlt = altMap[key];
          if (nextSrc && summaryImg.getAttribute('src') !== nextSrc) {
            summaryImg.style.opacity = '0.55';
            summaryImg.src = nextSrc;
            summaryImg.alt = nextAlt || summaryImg.alt;
            summaryImg.addEventListener('load', () => {
              summaryImg.style.opacity = '';
            }, { once: true });
          } else if (nextAlt) {
            summaryImg.alt = nextAlt;
          }
        } catch (_) { /* noop: data-summary-map invalid */ }
      };
      form.querySelectorAll('input[name="chair"]').forEach((r) => {
        r.addEventListener('change', applyKitImage);
      });
    }

    /* ---------- live: чек-лист «что осталось» под кнопкой ---------- */
    const recomputeFormState = () => {
      const current = form.dataset.state;
      /* submitting / success управляются submit-обработчиком */
      if (current === 'submitting' || current === 'success') return;
      /* Пользователь правит форму — прошлая ошибка отправки уже неактуальна. */
      hideError();

      const nameOk = !!(nameInput && nameInput.value.trim().length > 0);
      const phoneOk = !!(phoneInput && validateField(phoneInput));
      const consentOk = !!(consentInput && consentInput.checked);
      const offerOk = !!(offerInput && offerInput.checked);
      const allOk = nameOk && phoneOk && consentOk && offerOk;

      form.dataset.state = allOk ? 'ready' : 'idle';

      /* Отмечаем выполненные пункты. */
      hintItems.forEach((li) => {
        const need = li.dataset.need;
        let ok = false;
        if (need === 'name') ok = nameOk;
        else if (need === 'phone') ok = phoneOk;
        else if (need === 'consent') ok = consentOk;
        else if (need === 'offer') ok = offerOk;
        li.classList.toggle('is-done', ok);
      });
      if (checklist) checklist.classList.toggle('is-ready', allOk);
    };

    /* Реактивные подписки на изменения полей. */
    [nameInput, phoneInput].forEach((f) => {
      if (!f) return;
      f.addEventListener('input', recomputeFormState);
      f.addEventListener('blur', recomputeFormState);
    });
    [consentInput, offerInput].forEach((cb) => {
      if (!cb) return;
      cb.addEventListener('change', recomputeFormState);
    });

    /* «Отправить ещё одну заявку» — возвращаем форму в рабочее состояние. */
    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        form.reset();
        clearFieldStates();
        hideError();
        form.dataset.state = 'idle';
        recomputeFormState();
        if (nameInput) nameInput.focus();
      });
    }

    /* Начальное состояние. */
    recomputeFormState();
  }

  /* ---------- Compat-Check short form ---------- */
  const compatForm = document.getElementById('compatHelpForm');
  if (compatForm) {
    const phoneInput = compatForm.querySelector('input[name="phone"]');
    if (phoneInput) {
      // Инициализация для compatForm
      if (!phoneCountry.has(phoneInput)) {
        phoneCountry.set(phoneInput, 'ru');
        phoneDigits.set(phoneInput, '');
      }
      updatePlaceholder(phoneInput);

      phoneInput.addEventListener('input', () => {
        const digits = (phoneInput.value || '').replace(/\D/g, '');
        phoneDigits.set(phoneInput, digits);
        renderPhone(phoneInput);
      });
    }
    const compatBtn = compatForm.querySelector('button[type="submit"]');
    const compatBtnLabel = compatBtn ? compatBtn.textContent.trim() : '';
    const compatConsent = compatForm.querySelector('input[name="compat_consent"]');
    const compatConsentLabel = compatForm.querySelector('.consent');
    const compatStatus = compatForm.querySelector('[data-compat-status]');

    const setCompatStatus = (msg, kind) => {
      if (!compatStatus) return;
      compatStatus.textContent = msg;
      compatStatus.dataset.kind = kind || 'info';
      compatStatus.hidden = !msg;
    };

    if (compatConsent && compatConsentLabel) {
      compatConsent.addEventListener('change', () => {
        if (compatConsent.checked) {
          compatConsentLabel.classList.remove('consent--error');
          setCompatStatus('', 'info');
        }
      });
    }

    compatForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (compatForm.dataset.state === 'submitting') return;

      /* Без согласия на обработку ПДн телефон отправлять нельзя. */
      if (compatConsent && !compatConsent.checked) {
        if (compatConsentLabel) compatConsentLabel.classList.add('consent--error');
        compatConsent.focus();
        setCompatStatus('Отметьте согласие на обработку персональных данных.', 'error');
        return;
      }

      const digits = (phoneInput.value || '').replace(/\D/g, '');
      // Инициализация если еще не была сделана
      if (!phoneCountry.has(phoneInput)) {
        phoneCountry.set(phoneInput, 'ru');
        phoneDigits.set(phoneInput, '');
      }
      const country = phoneCountry.get(phoneInput) || 'ru';
      const rule = PHONE_RULES[country];
      if (digits.length !== rule.total || !digits.startsWith(rule.cc)) {
        phoneInput.style.borderColor = 'var(--danger)';
        phoneInput.focus();
        setCompatStatus('Введите телефон полностью — иначе мы не сможем перезвонить.', 'error');
        return;
      }

      compatForm.dataset.state = 'submitting';
      if (compatBtn) {
        compatBtn.disabled = true;
        compatBtn.setAttribute('aria-busy', 'true');
        compatBtn.textContent = 'Отправляем…';
      }
      setCompatStatus('', 'info');

      try {
        await sendLead({
          form: 'compat',
          name: '',
          phone: phoneInput.value.trim(),
          country,
          chair: 'help',
          consent: true,
          offer: false,
          hp: (compatForm.querySelector('input[name="hp"]') || {}).value || '',
          consentVersion: compatForm.dataset.consentVersion || '',
          page: window.location.href,
          ts: new Date().toISOString()
        });
        compatForm.reset();
        phoneDigits.set(phoneInput, '');
        updatePlaceholder(phoneInput);
        phoneInput.style.borderColor = '';
        if (compatConsentLabel) compatConsentLabel.classList.remove('consent--error');
        setCompatStatus('Заявка отправлена — менеджер перезвонит в течение 15 минут, подскажет, подойдёт ли привод к вашей коляске, и подтвердит цену.', 'success');
      } catch (err) {
        phoneInput.style.borderColor = '';
        setCompatStatus(leadErrorMessage(err), 'error');
      } finally {
        compatForm.dataset.state = 'idle';
        if (compatBtn) {
          compatBtn.disabled = false;
          compatBtn.removeAttribute('aria-busy');
          compatBtn.textContent = compatBtnLabel;
        }
      }
    });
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

  /* ---------- FAQ: ensure only one open at a time + keep title in view ---------- */
  const faqs = document.querySelectorAll('.faq__item');
  const navRoot = getComputedStyle(document.documentElement);
  const faqNavH = parseInt(navRoot.getPropertyValue('--nav-h')) || 70;

  faqs.forEach((f) => {
    f.addEventListener('toggle', () => {
      if (!f.open) return; // интересует только открытие, не закрытие

      // Закрыть остальные пункты
      faqs.forEach((other) => { if (other !== f) other.open = false; });

      // После того как контент другого пункта свернулся и текущий развернулся —
      // подравниваем позицию скролла, чтобы заголовок (summary) нового открытого
      // пункта был виден сразу под навом. requestAnimationFrame ждёт кадр,
      // в котором браузер уже пересчитал высоту <details>.
      const summary = f.querySelector('summary');
      if (!summary) return;
      requestAnimationFrame(() => {
        const rect = summary.getBoundingClientRect();
        const idealTop = faqNavH + 20;           // где хотим видеть заголовок
        const tolerance = 60;                   // ±60px — уже «нормально», не дёргаем
        if (Math.abs(rect.top - idealTop) > tolerance) {
          const targetY = window.scrollY + rect.top - idealTop;
          window.scrollTo({ top: Math.max(0, targetY), behavior: 'smooth' });
        }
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
      moreBtn.textContent = collapsed ? `Показать все ${total} кадров` : 'Свернуть';
    });
  });
})();