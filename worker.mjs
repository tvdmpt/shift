
const enc = new TextEncoder();

const hex = b =>
  Array.from(new Uint8Array(b), x =>
    x.toString(16).padStart(2, '0')
  ).join('');

async function hmac(key, msg) {
  return crypto.subtle.sign(
    'HMAC',
    await crypto.subtle.importKey(
      'raw',
      key,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    ),
    enc.encode(msg)
  );
}

function eq(a, b) {
  if (a.length !== b.length) return false;

  let n = 0;

  for (let i = 0; i < a.length; i++) {
    n |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return n === 0;
}

const json = (x, status = 200) =>
  Response.json(x, {
    status,
    headers: {
      'Cache-Control': 'no-store'
    }
  });

const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};

// Авторизация через Telegram без белого списка

async function identity(req, env) {
  const p = new URLSearchParams(
    req.headers.get('x-telegram-init-data') || ''
  );

  const hash = p.get('hash') || '';

  p.delete('hash');

  const check = [...p]
    .sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0
    )
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const expected = hex(
    await hmac(
      await hmac(
        enc.encode('WebAppData'),
        env.BOT_TOKEN
      ),
      check
    )
  );

  if (!eq(hash, expected)) {
    fail(401, 'Откройте приложение из Telegram');
  }

  const age =
    Date.now() / 1000 - Number(p.get('auth_date'));

  if (
    !Number.isFinite(age) ||
    age < -60 ||
    age > 86400
  ) {
    fail(401, 'Откройте приложение заново');
  }

  return String(JSON.parse(p.get('user')).id);
}

async function telegramWebhook(req, env) {
  if (
    !env.WEBHOOK_SECRET ||
    req.headers.get('X-Telegram-Bot-Api-Secret-Token')
      !== env.WEBHOOK_SECRET
  ) {
    return new Response('Forbidden', { status: 403 });
  }

  const update = await req.json();
  const msg = update.message;

  if (msg?.chat?.type === 'private' &&
      /^\/start(?:@\w+)?(?:\s|$)/.test(msg.text || '')) {

    const response = await fetch(
      `https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          chat_id: msg.chat.id,
          text:
            'Привет! 👋\n\n' +
            'Здесь контролируется выполнение рабочих задач.\n\n' +
            'Выбирай свою точку и приступай к работе.',
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: 'Открыть приложение',
                  web_app: {
                    url: 'https://od-shift-cloud.ondshift.workers.dev'
                  }
                }
              ]
            ]
          }
        })
      }
    );

    if (!response.ok) {
      return new Response('Telegram API error', {
        status: 502
      });
    }
  }

  return new Response('OK');
}

export default {
  async fetch(req, env) {
    try {
      const u = new URL(req.url);
      const path = u.pathname;
      const method = req.method;
      if (
  path === '/telegram-webhook' &&
  method === 'POST'
) {
  return await telegramWebhook(req, env);
}

      // Статические файлы интерфейса

      if (!path.startsWith('/api/')) {
        return env.ASSETS.fetch(req);
      }

      if (
        !env.SUPABASE_URL ||
        !env.SUPABASE_SERVICE_ROLE_KEY ||
        !env.BOT_TOKEN
      ) {
        fail(503, 'Сервер не настроен');
      }

      // Любой пользователь Telegram может работать

      const uid = await identity(req, env);

      const key = env.SUPABASE_SERVICE_ROLE_KEY;

      const base = env.SUPABASE_URL.replace(/\/$/, '');

      // Подключение Supabase

      async function call(
        path,
        method = 'GET',
        body,
        extra = {}
      ) {
        const r = await fetch(base + path, {
          method,
          headers: {
            apikey: key,
            Authorization: 'Bearer ' + key,
            'Content-Type': 'application/json',
            ...extra
          },
          body:
            body === undefined
              ? undefined
              : body instanceof ArrayBuffer
              ? body
              : JSON.stringify(body)
        });

        if (!r.ok) {
          console.error('upstream', r.status);
          fail(502, 'Ошибка облачного хранилища');
        }

        return r;
      }

      async function db(
        path,
        method = 'GET',
        body
      ) {
        const r = await call(
          '/rest/v1/' + path,
          method,
          body
        );

        const t = await r.text();

        return t ? JSON.parse(t) : null;
      }

      if (path === '/api/id') {
        return json({ uid });
      }

      // Авторизация управляющего

      const session =
        req.headers.get('x-manager-session') || '';

      async function manager() {
        if (!/^[-a-f0-9]{36}$/.test(session)) {
          return false;
        }

        const rows = await db(
          'shift_sessions?id=eq.' +
            session +
            '&uid=eq.' +
            uid +
            '&expires=gt.' +
            encodeURIComponent(
              new Date().toISOString()
            )
        );

        return !!rows[0];
      }

      if (path === '/api/me') {
        return json({
          manager: await manager(),
          demo: false
        });
      }

      // Проверка пароля управляющего

      if (
        path === '/api/unlock' &&
        method === 'POST'
      ) {
        if (
          !(await db(
            'rpc/shift_attempt',
            'POST',
            { p_uid: uid }
          ))
        ) {
          fail(429, 'Повторите через 15 минут');
        }

        const { password } = await req.json();

        if (
          typeof password !== 'string' ||
          password.length > 200
        ) {
          fail(400, 'Неверный пароль');
        }

        const [salt, want] = (
          env.CHECK_PASSWORD_HASH || ''
        ).split(':');

        if (!salt || !want) {
          fail(503, 'Пароль не настроен');
        }

        const k = await crypto.subtle.importKey(
          'raw',
          enc.encode(password.trim().toLowerCase()),
          'PBKDF2',
          false,
          ['deriveBits']
        );

        const got = hex(
          await crypto.subtle.deriveBits(
            {
              name: 'PBKDF2',
              hash: 'SHA-256',
              salt: enc.encode(salt),
              iterations: 100000
            },
            k,
            256
          )
        );

        if (!eq(got, want)) {
          fail(403, 'Нет доступа');
        }

        const id = crypto.randomUUID();

        await db('shift_sessions', 'POST', {
          id,
          uid,
          expires: new Date(
            Date.now() + 2700000
          ).toISOString()
        });

        return json({
          ok: true,
          session: id
        });
      }

      // Выход из режима управляющего

      if (
        path === '/api/lock' &&
        method === 'POST'
      ) {
        if (await manager()) {
          await db(
            'shift_sessions?id=eq.' + session,
            'DELETE'
          );
        }

        return json({ ok: true });
      }

      // Кофейни, аудит и контакты МС

      async function config(id) {
        const rows = await db(
          'shift_config?id=eq.' +
            id +
            '&select=value'
        );

        return rows[0]?.value;
      }

      if (
        [
          '/api/points',
          '/api/audit',
          '/api/contacts'
        ].includes(path)
      ) {
        return json(
          await config(path.split('/').pop())
        );
      }

      // Просмотр фотографий

      if (
        path.startsWith('/api/media/') &&
        method === 'GET'
      ) {
        const id = path.split('/').pop();

        if (!/^[-a-f0-9]{36}$/.test(id)) {
          fail(400, 'Неверный ID');
        }

        const m = (
          await db('shift_media?id=eq.' + id)
        )[0];

        if (!m) {
          fail(404, 'Фото не найдено');
        }

        const r = await call(
          '/storage/v1/object/authenticated/shift-media/' +
            id
        );

        return new Response(r.body, {
          headers: {
            'Content-Type': m.mime,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff'
          }
        });
      }

      // Проверка выбранной кофейни и чек-листа

      const point = u.searchParams.get('point');
      const kind = u.searchParams.get('kind');

      if (
        ![
          'display',
          'labels',
          'closing',
          'audit'
        ].includes(kind) ||
        !(await config('points')).some(
          p => p.id === point
        )
      ) {
        fail(400, 'Неверная точка или раздел');
      }

      const filter =
        'point=eq.' +
        encodeURIComponent(point) +
        '&kind=eq.' +
        kind;

      // Получение отчёта

      if (
        path === '/api/report' &&
        method === 'GET'
      ) {
        const [r, m, c] = await Promise.all([
          db('shift_reports?' + filter),

          db(
            'shift_media?' +
              filter +
              '&select=id'
          ),

          db(
            'shift_comments?' +
              filter +
              '&select=body,author&order=id.asc'
          )
        ]);

        return json({
          ...r[0]?.body,
          media: m,
          comments: c
        });
      }

      // Сохранение и редактирование отчёта
      // Без ограничений по времени

      if (
        path === '/api/report' &&
        method === 'POST'
      ) {
        const p = await req.json();

        if (
          JSON.stringify(p).length > 100000 ||
          ['checks', 'notes'].some(
            k =>
              p[k] != null &&
              (
                typeof p[k] !== 'object' ||
                Array.isArray(p[k])
              )
          )
        ) {
          fail(400, 'Неверные данные');
        }

        await db(
          'rpc/shift_patch',
          'POST',
          {
            p_point: point,
            p_kind: kind,
            p_patch: p
          }
        );

        return json({ ok: true });
      }

      // Комментарии управляющих

      if (
        path === '/api/comment' &&
        method === 'POST'
      ) {
        if (!(await manager())) {
          fail(403, 'Требуется режим проверки');
        }

        const { text } = await req.json();

        if (
          typeof text !== 'string' ||
          !text.trim() ||
          text.length > 2000
        ) {
          fail(400, 'Неверный комментарий');
        }

        await db('shift_comments', 'POST', {
          point,
          kind,
          body: text.trim(),
          author: 'Управляющий'
        });

        return json({ ok: true });
      }

      // Загрузка фотографий

      if (
        path === '/api/photo' &&
        method === 'POST'
      ) {
        const mime = req.headers.get('content-type');

        if (
          ![
            'image/jpeg',
            'image/png',
            'image/webp'
          ].includes(mime)
        ) {
          fail(400, 'Неверный формат');
        }

        const b = await req.arrayBuffer();

        if (b.byteLength > 2097152) {
          fail(400, 'Фото больше 2 МБ');
        }

        const a = new Uint8Array(b);

        const valid =
          mime === 'image/jpeg'
            ? a[0] === 255 && a[1] === 216
            : mime === 'image/png'
            ? hex(a.slice(0, 8)) ===
              '89504e470d0a1a0a'
            : new TextDecoder().decode(
                a.slice(0, 4)
              ) === 'RIFF' &&
              new TextDecoder().decode(
                a.slice(8, 12)
              ) === 'WEBP';

        if (!valid) {
          fail(400, 'Неверный формат');
        }

        const id = crypto.randomUUID();

        await call(
          '/storage/v1/object/shift-media/' + id,
          'POST',
          b,
          {
            'Content-Type': mime
          }
        );

        try {
          await db('shift_media', 'POST', {
            id,
            point,
            kind,
            mime
          });
        } catch (e) {
          await call(
            '/storage/v1/object/shift-media/' + id,
            'DELETE'
          ).catch(() => {});

          throw e;
        }

        return json({ id });
      }

      return json(
        { error: 'Не найдено' },
        404
      );

    } catch (e) {
      return json(
        {
          error: e.status
            ? e.message
            : 'Ошибка сервера'
        },
        e.status || 500
      );
    }
  }
};
