let login = false;
const form = document.querySelector('#auth');
const message = document.querySelector('#message');
document.querySelector('#switch').onclick = () => {
  login = !login;
  document.querySelector('#name-label').hidden = login;
  form.elements.name.required = !login;
  form.elements.password.autocomplete = login ? 'current-password' : 'new-password';
  document.querySelector('#heading').textContent = login ? 'С возвращением' : 'Создать аккаунт';
  document.querySelector('#submit').textContent = login ? 'Войти' : 'Зарегистрироваться';
  document.querySelector('#switch').textContent = login ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти';
  message.textContent = '';
};
form.onsubmit = async event => {
  event.preventDefault(); const button = document.querySelector('#submit'); button.disabled = true;
  try {
    const response = await fetch(login ? '/api/login' : '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const data = await response.json();
    if (!response.ok) throw new Error(({
      400:'Проверьте имя, email и пароль.',
      401:'Неверный email или пароль.',
      409:'Этот email уже зарегистрирован. Нажмите «Войти».',
      429:'Слишком много попыток. Повторите через минуту.'
    })[response.status] || 'Не удалось выполнить запрос.');
    location.replace('/account');
  } catch (error) { message.textContent = error.message || 'Не удалось подключиться. Попробуйте ещё раз.'; }
  finally { button.disabled = false; }
};

const profile = document.querySelector('#profile');
const card = form.closest('section');
const errorBox = document.querySelector('#error');
if (location.pathname === '/account') {
  card.hidden = true;
  profile.hidden = false;
  document.title = 'Личный кабинет — Step by Step';
  fetch('/api/me').then(async response => {
    if (response.status === 401) return location.replace('/register');
    if (!response.ok) throw Error();
    const user = await response.json();
    document.querySelector('#username').textContent = 'Привет, ' + user.name + '!';
    document.querySelector('#email').textContent = user.email;
  }).catch(() => { errorBox.textContent = 'Не удалось загрузить профиль. Обновите страницу.'; });
} else {
  if (location.search === '?login') document.querySelector('#switch').click();
  fetch('/api/me').then(r => {
    if (r.ok) location.replace('/account');
  }).catch(() => {});
}
document.querySelector('#logout').onclick = async () => {
  try {
    const response = await fetch('/api/logout', {method:'POST'});
    if (!response.ok && response.status !== 401) throw Error();
    location.replace('/register?login');
  } catch {
    errorBox.textContent = 'Не удалось выйти. Попробуйте ещё раз.';
  }
};
