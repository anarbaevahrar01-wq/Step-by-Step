const test = require('node:test');
const assert = require('node:assert/strict');
const {createApp} = require('./server.cjs');

async function start(t) {
  const server = createApp(':memory:');
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => server.close());
  return (path, options) => fetch('http://127.0.0.1:' + server.address().port + path, options);
}
test('SQLite and landing', async t => {
  const request = await start(t);
  assert.deepEqual(await (await request('/api/health')).json(), {status:'ok',database:'sqlite'});
  assert.equal((await request('/')).status,200);
  assert.equal((await request('/backend/data/app.sqlite')).status,404);
});
test('registration, login, bearer session and revocation', async t => {
  const request = await start(t);
  const account = {name:'Sam',email:'Sam@example.org',password:'example-1234'};
  const post = (route, body) => request('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const me = token => request('/api/me',{headers:{Authorization:'Bearer '+token}});
  assert.equal((await post('register',{})).status,400);
  const result = await post('register',account);
  assert.equal(result.status,201);
  const {token} = await result.json();
  assert.equal(token.split('.').length,3);
  assert.equal((await post('register',account)).status,409);
  assert.equal((await post('login',{...account,password:'incorrect'})).status,401);
  const login = await (await post('login',account)).json();
  assert.deepEqual(await (await me(login.token)).json(),{id:1,name:'Sam',email:'sam@example.org'});
  assert.equal((await request('/api/me')).status,401);
  assert.equal((await request('/api/logout',{method:'POST',headers:{Authorization:'Bearer '+token}})).status,200);
  assert.equal((await me(token)).status,401);
  assert.equal((await me(login.token)).status,200);
});
test('landing, registration, logout and login via cookie', async t => {
  const request = await start(t);
  assert.match(await (await request('/')).text(), /href="\/register">Попробовать/);
  for (const path of ['/register','/auth.js','/account.css','/account'])
    assert.equal((await request(path)).status,200);
  for (const route of ['register','login']) {
    const r = await request('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({name:'Demo',email:'demo@example.org',password:'demo-12345'})});
    const cookie = r.headers.get('set-cookie');
    assert.match(cookie,/HttpOnly/);
    const headers = {cookie:cookie.split(';')[0]};
    assert.equal((await (await request('/api/me',{headers})).json()).name,'Demo');
    assert.equal((await request('/api/logout',{method:'POST',headers})).status,200);
    assert.equal((await request('/api/me',{headers})).status,401);
  }
});

test('JWT dashboard: profile, goals, history, isolation and logout', async t => {
  const request = await start(t);
  const post = (path,body,headers={}) => request('/api/'+path,{
    method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)
  });
  const account = {name:'Sam',email:'sam@example.org',password:'example-1234'};
  const register = await post('register',account);
  const headers = {cookie:register.headers.get('set-cookie').split(';')[0]};
  const read = async headers => (await request('/api/dashboard',{headers})).json();
  assert.equal((await request('/api/dashboard')).status,401);
  assert.equal((await post('goal',{title:'Test',target:2})).status,401);
  const profile = {height_cm:170,weight_kg:65.5,age:20};
  assert.equal((await post('profile',profile,headers)).status,200);
  assert.equal((await post('profile',{...profile,age:-1},headers)).status,400);
  assert.equal((await post('goal',{title:'Test',target:2},headers)).status,201);
  assert.equal((await post('workouts',{title:'Walk',date:'2026-12-20',minutes:30},headers)).status,201);
  await post('logout',{},headers);
  assert.equal((await request('/api/dashboard',{headers})).status,401);
  const login = await (await post('login',account)).json();
  const data = await read({Authorization:'Bearer '+login.token});
  assert.deepEqual(data.profile,profile);
  assert.equal(data.progress,50);
  assert.equal(data.workouts[0].minutes,30);
  const other = await (await post('register',{...account,email:'other@example.org'})).json();
  const empty = await read({Authorization:'Bearer '+other.token});
  assert.equal(empty.profile,null);
  assert.equal(empty.goal,null);
  assert.deepEqual(empty.workouts,[]);
});
