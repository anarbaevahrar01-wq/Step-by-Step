const status = document.querySelector('#status');
async function api(url, body) {
  const response = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await response.json();
  if (response.status === 401) { location.assign('/register'); throw new Error('Требуется вход'); }
  if (!response.ok) throw new Error(data.error || 'Ошибка сервера');
  return data;
}
const profile = document.querySelector('#profile');
const profileStatus = document.querySelector('#profile-status');
const profileFields = ['height_cm', 'weight_kg', 'age'];
const profileHint = 'Можно заполнить только нужные поля. Чтобы удалить значение, очисти поле и сохрани изменения.';
profile.addEventListener('input', () => {
  profileStatus.textContent = 'Есть несохранённые изменения';
  profileStatus.classList.remove('error');
});
profile.addEventListener('submit', async event => {
  event.preventDefault();
  const body = {};
  for (const name of profileFields) {
    const input = profile.elements[name];
    body[name] = input.value === '' ? null : input.valueAsNumber;
  }
  for (const field of profile.elements) field.disabled = true;
  profileStatus.classList.remove('error');
  profileStatus.textContent = 'Сохраняем…';
  try {
    await api('/api/profile', body);
    profileStatus.textContent = 'Параметры сохранены';
  } catch (error) {
    profileStatus.classList.add('error');
    profileStatus.textContent = error.message;
  } finally {
    for (const field of profile.elements) field.disabled = false;
  }
});
async function refresh(loadProfile = false) {
  const data = await api('/api/dashboard');
  if (loadProfile) {
    for (const name of profileFields) profile.elements[name].value = data.profile?.[name] ?? '';
    profileStatus.textContent = profileHint;
    for (const field of profile.elements) field.disabled = false;
  }
  document.querySelector('h1').textContent = `Привет, ${data.user.name}!`;
  document.querySelector('#total').textContent = data.completed;
  document.querySelector('#minutes').textContent = data.workouts.reduce((sum,w)=>sum+w.minutes,0).toLocaleString('ru-RU');
  const dateKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const start = new Date(); start.setDate(start.getDate()-6);
  document.querySelector('#week').textContent = data.workouts.filter(w=>w.date>=dateKey(start)&&w.date<=dateKey(new Date())).length;
  document.querySelector('#progress').textContent = data.goal ? `${data.goal.title}: ${data.completed} из ${data.goal.target} тренировок (${data.progress}%). Учитываются все записи дневника.` : 'Добавьте цель, чтобы видеть прогресс.';
  document.querySelector('#bar').value = data.progress;
  const history = document.querySelector('#history'); history.replaceChildren();
  for (const w of data.workouts) { const li = document.createElement('li'); li.textContent = `${w.date} · ${w.title} · ${w.minutes} мин`; history.append(li); }
  if (!data.workouts.length) { const empty=document.createElement('li'); empty.className='empty-state'; empty.textContent='Здесь начнётся твоя история. Запиши первое занятие — прогулку, растяжку или тренировку.'; history.append(empty); }
}
for (const [id, endpoint, number] of [['goal', '/api/goal', 'target'], ['workout', '/api/workouts', 'minutes']]) {
  document.getElementById(id).addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; const button = form.querySelector('button'); button.disabled = true;
    try { const body = Object.fromEntries(new FormData(form)); body[number] = Number(body[number]); await api(endpoint, body); await refresh(); status.textContent = 'Сохранено'; }
    catch (error) { status.textContent = error.message; } finally { button.disabled = false; }
  });
}
for (const field of profile.elements) field.disabled = true;
refresh(true).catch(error => {
  profileStatus.textContent = 'Не удалось загрузить параметры. Обнови страницу.';
  status.textContent = error.message;
});
const logout = document.createElement('button');
logout.textContent = 'Выйти'; logout.className = 'switch';
logout.onclick = async () => { try { await api('/api/logout', {}); location.assign('/register'); } catch (error) { status.textContent = error.message; } };
document.querySelector('main').prepend(logout);
const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/account.css'; document.head.append(css);
const now=new Date(); document.querySelector('#workout [name=date]').value=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
document.querySelector('#goal [name=title]').placeholder='Например, заниматься регулярно';
document.querySelector('#goal [name=target]').placeholder='12';
document.querySelector('#workout [name=title]').placeholder='Например, вечерняя прогулка';
document.querySelector('#workout [name=minutes]').placeholder='30';
