/** Real screens for trying them in a drawing: a form that can be used, under the name `login`. */
export function screens(name: string): HTMLElement | undefined {
  if (name !== 'login') return undefined;
  const form = document.createElement('form');
  form.style.cssText =
    'display:grid;gap:8px;align-content:center;padding:16px;background:#fde68a;font:14px sans-serif;color:#222';
  const title = document.createElement('strong');
  title.textContent = '本物の画面';
  const field = document.createElement('input');
  field.placeholder = 'メールアドレス';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'ログイン';
  let times = 0;
  button.addEventListener('click', () => {
    times += 1;
    button.textContent = `押した回数 ${String(times)}`;
  });
  form.append(title, field, button);
  return form;
}
