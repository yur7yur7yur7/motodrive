'use strict';
/* ==========================================================================
   Wheel Pilots — приёмник заявок
   --------------------------------------------------------------------------
   Яндекс Клауд Функции, среда выполнения nodejs22 (Node.js 22), без внешних зависимостей.

   Принимает POST с JSON:
     { form, name, phone, country, chair, consent, offer, page, ts, hp, consentVersion }
   и отправляет письмо на почту оператора по SMTP (Яндекс Почта, порт 465, TLS).

   Переменные окружения:
     ALLOWED_ORIGINS  — разрешённые источники через запятую
                        (по умолчанию https://wheelpilots.website.yandexcloud.net)
     SMTP_HOST        — smtp.yandex.ru
     SMTP_PORT        — 465
     SMTP_USER        — yur7yur7yur7@yandex.ru (тестовая почта на время отладки)
     SMTP_PASS        — пароль приложения почты (не основной пароль аккаунта)
     MAIL_TO          — куда слать заявки (по умолчанию SMTP_USER)
     CONSENT_VERSION  — версия текста согласия для доказательства согласия

   Локальная проверка: SMTP_HOST=127.0.0.1 и SMTP_SECURE=false — TLS отключается
   только для localhost, в бою соединение всегда защищено.

   Если письмо отправить не удалось, функция отвечает 502, а заявка целиком
   пишется в лог функции (Cloud Logging) — так она не теряется.
   ========================================================================== */

const net = require('node:net');
const tls = require('node:tls');

const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || 'https://wheelpilots.website.yandexcloud.net')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.yandex.ru';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_USER = process.env.SMTP_USER || 'yur7yur7yur7@yandex.ru';
const SMTP_PASS = process.env.SMTP_PASS || '';
const MAIL_TO = process.env.MAIL_TO || SMTP_USER;
const CONSENT_VERSION = process.env.CONSENT_VERSION || '2026-12-19';
const SMTP_TIMEOUT_MS = Number(process.env.SMTP_TIMEOUT_MS || 20000);

const isLocalHost = SMTP_HOST === 'localhost' || SMTP_HOST === '127.0.0.1';
const useTls = !(isLocalHost && process.env.SMTP_SECURE === 'false');

const FORMS = new Set(['order', 'compat']);
const COUNTRIES = new Set(['ru', 'by']);
const CHAIRS = new Set(['active', 'passive', 'help']);

/* ---------- разбор запроса ---------- */

const headerValue = (event, name) => {
  const headers = (event && event.headers) || {};
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name.toLowerCase());
  if (!key) return '';
  const value = headers[key];
  return Array.isArray(value) ? String(value[0] || '') : String(value || '');
};

const httpMethod = (event) => {
  const rc = (event && event.requestContext) || {};
  return String(event.httpMethod || rc.httpMethod || (rc.http && rc.http.method) || '').toUpperCase();
};

const rawBody = (event) => {
  let body = event && typeof event.body === 'string' ? event.body : '';
  if (event && event.isBase64Encoded) body = Buffer.from(body, 'base64').toString('utf8');
  return body;
};

const corsHeaders = (event) => {
  const origin = headerValue(event, 'origin');
  const allowed = origin && (ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin))
    ? origin
    : (ALLOWED_ORIGINS[0] || '');
  return {
    'Access-Control-Allow-Origin': allowed,
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    'Access-Control-Max-Age': '600',
    'Content-Type': 'application/json; charset=utf-8'
  };
};

const json = (statusCode, headers, body) => ({
  statusCode,
  headers,
  body: JSON.stringify(body),
  isBase64Encoded: false
});

/* ---------- нормализация и проверка ---------- */

const clean = (value, max) => String(value == null ? '' : value)
  .replace(/[\u0000-\u001F\u007F]/g, '')
  .trim()
  .slice(0, max);

const normalize = (payload) => ({
  form: clean(payload.form, 20).toLowerCase(),
  name: clean(payload.name, 80),
  phone: clean(payload.phone, 32),
  country: clean(payload.country, 4).toLowerCase(),
  chair: clean(payload.chair, 20).toLowerCase(),
  consent: payload.consent === true,
  offer: payload.offer === true,
  page: clean(payload.page, 300),
  ts: clean(payload.ts, 40),
  hp: clean(payload.hp, 200),
  consentVersion: clean(payload.consentVersion, 40) || CONSENT_VERSION
});

const validate = (lead) => {
  const errors = [];
  if (!FORMS.has(lead.form)) errors.push('form');
  if (lead.form === 'order' && !lead.name) errors.push('name');

  const digits = lead.phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) errors.push('phone');

  if (!COUNTRIES.has(lead.country)) errors.push('country');
  if (!CHAIRS.has(lead.chair)) errors.push('chair');
  if (!lead.consent) errors.push('consent');
  if (lead.form === 'order' && !lead.offer) errors.push('offer');

  const ts = Date.parse(lead.ts);
  if (Number.isNaN(ts)) errors.push('ts');
  else if (Date.now() - ts > 24 * 3600 * 1000) errors.push('ts-stale');
  else if (ts - Date.now() > 10 * 60 * 1000) errors.push('ts-future');

  return errors;
};

/* ---------- письмо ---------- */

const encodeHeader = (text) => `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;

const buildMessage = (lead, meta) => {
  const lines = [
    'Новая заявка с сайта Wheel Pilots',
    '',
    `Форма: ${lead.form === 'order' ? 'заказ (предзаказ)' : 'проверка совместимости'}`,
    `Имя: ${lead.name || '—'}`,
    `Телефон: ${lead.phone}`,
    `Страна номера: ${lead.country === 'by' ? 'Республика Беларусь' : 'Российская Федерация'}`,
    `Тип коляски: ${lead.chair}`,
    `Согласие на обработку ПДн: да (версия текста ${lead.consentVersion})`,
    `Акцепт оферты: ${lead.offer ? 'да' : 'нет'}`,
    `Страница: ${lead.page || '—'}`,
    `Время отправки (клиент): ${lead.ts}`,
    `IP: ${meta.ip || '—'}`,
    `User-Agent: ${meta.ua || '—'}`,
    '',
    'Сайт работает в режиме предзаказа: оплата не принимается.'
  ];

  const body = lines
    .map((line) => (line.startsWith('.') ? `.${line}` : line))
    .join('\r\n');

  const base64Body = Buffer.from(body, 'utf8')
    .toString('base64')
    .replace(/(.{76})/g, '$1\r\n');

  return [
    `From: ${SMTP_USER}`,
    `To: ${MAIL_TO}`,
    `Subject: ${encodeHeader(`Заявка Wheel Pilots · ${lead.phone}`)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    `Date: ${new Date().toUTCString()}`,
    '',
    base64Body
  ].join('\r\n');
};

/* ---------- SMTP-клиент (implicit TLS на 465) ---------- */

const createSession = (socket) => {
  let buffer = '';
  let lines = [];
  let pending = null;

  const settle = (method, arg) => {
    const current = pending;
    pending = null;
    lines = [];
    if (current) current[method](arg);
  };

  socket.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    let index;
    while ((index = buffer.indexOf('\r\n')) >= 0) {
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      lines.push(line);
      /* Строка с дефисом на 4-й позиции — продолжение многострочного ответа. */
      if (line.length >= 4 && line[3] === '-') continue;
      const code = Number(line.slice(0, 3));
      const text = lines.join('\n');
      const current = pending;
      pending = null;
      lines = [];
      if (!current) continue;
      if (current.expect && !current.expect.includes(code)) {
        current.reject(new Error(`smtp ${code}: ${text}`));
        continue;
      }
      current.resolve({ code, text });
    }
  });

  socket.on('error', (err) => settle('reject', err));
  socket.on('timeout', () => {
    socket.destroy();
    settle('reject', new Error('smtp timeout'));
  });
  socket.on('close', () => settle('reject', new Error('smtp connection closed')));

  const wait = (expect) => new Promise((resolve, reject) => {
    pending = { resolve, reject, expect };
  });

  return {
    wait,
    cmd: (data, expect) => {
      const promise = wait(expect);
      socket.write(`${data}\r\n`);
      return promise;
    },
    writeRaw: (data, expect) => {
      const promise = wait(expect);
      socket.write(data);
      return promise;
    }
  };
};

const sendMail = async (lead, meta) => {
  const message = buildMessage(lead, meta);
  const socket = useTls
    ? tls.connect({ host: SMTP_HOST, port: SMTP_PORT, servername: SMTP_HOST })
    : net.connect({ host: SMTP_HOST, port: SMTP_PORT });

  socket.setTimeout(SMTP_TIMEOUT_MS);
  const session = createSession(socket);

  try {
    await session.wait([220]);
    await session.cmd('EHLO wheelpilots-lead', [250]);
    await session.cmd('AUTH LOGIN', [334]);
    await session.cmd(Buffer.from(SMTP_USER, 'utf8').toString('base64'), [334]);
    await session.cmd(Buffer.from(SMTP_PASS, 'utf8').toString('base64'), [235]);
    await session.cmd(`MAIL FROM:<${SMTP_USER}>`, [250]);
    await session.cmd(`RCPT TO:<${MAIL_TO}>`, [250, 251]);
    await session.cmd('DATA', [354]);
    await session.writeRaw(`${message}\r\n.\r\n`, [250]);
    await session.cmd('QUIT', [221, 250]);
    socket.end();
  } catch (err) {
    socket.destroy();
    throw err;
  }
};

/* ---------- точка входа ---------- */

exports.handler = async (event) => {
  const headers = corsHeaders(event);
  const method = httpMethod(event);

  if (method === 'OPTIONS') {
    return { statusCode: 204, headers, body: '', isBase64Encoded: false };
  }
  if (method !== 'POST') {
    return json(405, headers, { error: 'method-not-allowed' });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody(event) || '{}');
  } catch (e) {
    return json(400, headers, { error: 'bad-json' });
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return json(400, headers, { error: 'bad-json' });
  }

  /* Чужой источник не обслуживаем: CORS-заголовок сам по себе запрос не блокирует. */
  const origin = headerValue(event, 'origin');
  if (origin && !ALLOWED_ORIGINS.includes('*') && !ALLOWED_ORIGINS.includes(origin)) {
    return json(403, headers, { error: 'forbidden-origin' });
  }

  const lead = normalize(payload);

  /* Honeypot: бот заполнил скрытое поле — заявку не принимаем и письмо не шлём. */
  if (lead.hp) {
    return json(400, headers, { error: 'rejected' });
  }

  const errors = validate(lead);
  if (errors.length) {
    return json(400, headers, { error: 'validation', details: errors });
  }

  if (!SMTP_PASS) {
    console.error('lead-mail-not-configured', { phone: lead.phone, ts: lead.ts });
    return json(500, headers, { error: 'not-configured' });
  }

  const identity = ((event && event.requestContext) || {}).identity || {};
  const meta = {
    ip: identity.sourceIp || '',
    ua: headerValue(event, 'user-agent') || identity.userAgent || ''
  };

  try {
    await sendMail(lead, meta);
  } catch (err) {
    /* Заявка не доставлена — пишем её целиком в лог, чтобы не потерять. */
    const reason = String((err && err.message) || err);
    console.error('lead-mail-failed', {
      lead,
      meta,
      error: reason
    });
    /* Код ответа SMTP отдаём наружу: по нему видно, отказ это авторизации или доставки. */
    const smtpCode = (reason.match(/^smtp (\d{3})/) || [])[1] || null;
    return json(502, headers, { error: 'delivery-failed', smtpCode });
  }

  console.log('lead-accepted', { form: lead.form, phone: lead.phone, ts: lead.ts });
  return json(200, headers, { ok: true });
};
