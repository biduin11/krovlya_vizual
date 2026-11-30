function escape(value) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, char => entities[char]);
}

function page(title, content) {
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · Примерка кровли 3D</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400..800&display=swap" rel="stylesheet">
<style>
  :root {
    color-scheme: light;
    --ink: #302923; --muted: #6b6058; --line: #e5ddd3; --paper: #fffcf8; --panel: #f2ece4;
    --accent: #8e472f; --accent-dark: #713521; --accent-light: #f4e2d7;
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  body { margin: 0; background: var(--panel); color: var(--ink); font: 15px/1.55 Manrope, system-ui, sans-serif; }
  main {
    width: min(40rem, calc(100% - 24px)); margin: clamp(16px, 6vw, 72px) auto;
    padding: clamp(16px, 4vw, 32px); border: 1px solid var(--line); border-radius: 14px; background: var(--paper);
  }
  .brand { display: flex; align-items: center; gap: 8px; margin-bottom: 20px; font-weight: 750; }
  .brand-mark { position: relative; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; background: var(--accent-light); }
  .brand-mark::before {
    content: ''; width: 22px; height: 18px; background: var(--accent);
    clip-path: polygon(0 52%, 50% 4%, 100% 52%, 89% 63%, 50% 25%, 11% 63%);
  }
  .brand-mark::after { content: ''; position: absolute; bottom: 6px; width: 10px; height: 6px; border: 1.5px solid var(--accent); border-top: 0; }
  h1 { margin: 0 0 12px; font-size: clamp(24px, 5vw, 32px); line-height: 1.15; letter-spacing: -.03em; }
  h2 { margin: 24px 0 8px; font-size: 18px; }
  p { margin: 0 0 16px; }
  form { margin: 0; }
  label { display: block; margin-bottom: 4px; font-weight: 650; }
  input, .primary, .revoke { font: inherit; border: 1px solid #8f7b6f; border-radius: 8px; }
  input[type=email] { display: block; width: min(100%, 28rem); min-height: 44px; padding: 8px 12px; margin-bottom: 12px; background: var(--paper); color: var(--ink); }
  .primary, .revoke { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 8px 12px; cursor: pointer; font-weight: 750; }
  .primary { border-color: var(--accent); background: var(--accent); color: #fff; text-decoration: none; }
  .primary:hover { border-color: var(--accent-dark); background: var(--accent-dark); }
  a { color: var(--accent-dark); text-underline-offset: 2px; }
  :is(a, button, input):focus-visible { outline: 2px solid var(--accent-dark); outline-offset: 3px; }
  .notice { background: var(--accent-light); color: var(--ink); padding: 12px; border-radius: 8px; }
  .confirm-retry { margin: 0; }
  .confirm-retry:not(.primary) { display: inline-block; margin-top: 12px; }
  .access-list { margin: 0; padding: 0; list-style: none; }
  .access-list li {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px 16px;
    padding: 12px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere;
  }
  .access-list small { display: block; color: var(--muted); }
  .revoke { background: transparent; color: var(--accent-dark); }
  .revoke:hover { background: var(--accent-light); }
  @media (max-width: 440px) { .access-list li { grid-template-columns: minmax(0, 1fr); } }
</style>
</head><body>
<main>
  <div class="brand"><span class="brand-mark" aria-hidden="true"></span>Примерка кровли</div>
  <h1>${escape(title)}</h1>${content}
</main></body></html>`;
}

function login(message = '') {
  return page('Вход в визуализатор', `
    <p>Введите email, на который вам выдали доступ.</p>
    ${message ? `<p class="notice" role="status">${escape(message)}</p>` : ''}
    <form method="post" action="/login">
      <label for="email">Электронная почта</label>
      <input id="email" name="email" type="email" autocomplete="email" maxlength="254" required>
      <input type="hidden" name="roof" id="roof">
      <button type="submit" class="primary">Получить ссылку для входа</button>
    </form>
    <script>
      if (location.hash.startsWith('#roof=')) document.getElementById('roof').value = location.hash;
    </script>`);
}

function confirm() {
  return page('Подтвердите вход', `
    <p id="missing-key" class="notice">Ссылка для входа неполная или повреждена.</p>
    <form id="confirm-form" method="post" action="/confirm" hidden>
      <input type="hidden" name="key" id="key">
      <button type="submit" id="enter" class="primary">Открыть визуализатор</button>
    </form>
    <a id="retry-link" class="confirm-retry primary" href="/login">Запросить новую ссылку</a>
    <script>
      const match = /^#key=([A-Za-z0-9_-]{43})$/.exec(location.hash);
      if (match) {
        document.getElementById('key').value = match[1];
        document.getElementById('confirm-form').hidden = false;
        document.getElementById('missing-key').hidden = true;
        document.getElementById('retry-link').classList.remove('primary');
        history.replaceState(null, '', location.pathname);
      }
    </script>`);
}

function admin(accounts, message = '') {
  const list = accounts.map(({ email, granted, accepted_at }) => {
    const address = escape(email);
    return `<li><div><strong>${address}</strong>
      <small>${granted ? (accepted_at ? 'Доступ активен' : 'Ожидает первого входа') : 'Доступ отозван'}</small></div>
      ${granted ? `<form method="post" action="/admin/revoke">
        <input type="hidden" name="email" value="${address}">
        <button type="submit" class="revoke" aria-label="Отозвать доступ для ${address}">Отозвать доступ</button>
      </form>` : ''}</li>`;
  }).join('');
  return page('Управление доступом', `
    <p><a href="/">Открыть визуализатор</a></p>
    ${message ? `<p class="notice" role="status">${escape(message)}</p>` : ''}
    <form method="post" action="/admin/invite">
      <label for="email">Электронная почта получателя</label>
      <input id="email" name="email" type="email" autocomplete="off" maxlength="254" required>
      <button type="submit" class="primary">Отправить приглашение</button>
    </form>
    <h2>Выданные доступы</h2>
    ${list ? `<ul class="access-list">${list}</ul>` : '<p>Приглашений пока нет.</p>'}`);
}

module.exports = { admin, confirm, login, page };
