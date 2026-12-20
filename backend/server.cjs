const http = require('node:http');
const { DatabaseSync } = require('node:sqlite');
const { mkdirSync, readFileSync } = require('node:fs');
const path = require('node:path');

function createApp(dbPath = path.join(__dirname, 'data', 'app.sqlite')) {
  if (dbPath !== ':memory:') mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys=ON');
  db.exec(readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const auth = require('./auth.cjs')(db);
  const assets = new Map([['/', 'index.html'], ['/index.html','index.html'], ['/styles.css','styles.css'], ['/script.js','script.js']]);
  assets.set('/register','register.html');
  assets.set('/account','tracker.html');
  assets.set('/tracker','tracker.html');
  assets.set('/tracker.js','tracker.js');
  assets.set('/dashboard.css','dashboard.css');
  const dashboard = require('./dashboard.cjs');
  assets.set('/auth.js','auth.js');
  assets.set('/account.css','account.css');
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    const send = (status, data) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    try {
      const route = req.url.split('?')[0];
      if ((req.method === 'POST' && ['/api/register','/api/login','/api/logout'].includes(route)) ||
          (req.method === 'GET' && route === '/api/me')) return await auth(req,route,send,res);
      if ((req.method === 'GET' && route === '/api/dashboard') ||
          (req.method === 'POST' && ['/api/profile','/api/goal','/api/workouts'].includes(route))) {
        return await auth(req,route,send,res,user => dashboard(db,user,req,route,send));
      }
      if (req.method === 'GET' && route === '/api/health') {
        db.prepare('SELECT id FROM users LIMIT 1').get();
        return send(200, {status:'ok', database:'sqlite'});
      }
      if (req.method === 'GET' && assets.has(route)) {
        const file = assets.get(route);
        const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript'};
        res.setHeader('Content-Type', mime[path.extname(file)] + '; charset=utf-8');
        return res.end(readFileSync(path.join(__dirname,'..',file)));
      }
      send(404,{error:'Not found'});
    } catch (error) {
      console.error(error.message);
      send(500,{error:'Server error'});
    }
  });
  server.on('close', () => db.close());
  return server;
}
if (require.main === module) createApp().listen(Number(process.env.PORT || 3000), '127.0.0.1');
module.exports = {createApp};

