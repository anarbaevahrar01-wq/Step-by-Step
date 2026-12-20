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
