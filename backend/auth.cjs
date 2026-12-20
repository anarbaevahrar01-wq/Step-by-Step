const {SignJWT, jwtVerify} = require('jose');
const {randomBytes, createHash, timingSafeEqual, scrypt} = require('node:crypto');
const derive = require('node:util').promisify(scrypt);
const hash = token => createHash('sha256').update(token).digest('hex');

module.exports = function authHandler(db) {
  const key = process.env.JWT_SECRET === undefined ? randomBytes(32) : Buffer.from(process.env.JWT_SECRET);
  if (key.length < 32) throw Error('JWT_SECRET requires at least 32 bytes');
  const attempts = new Map();
  return async (req, route, send, res, authorized) => {
    if (req.method === 'POST' && req.headers.origin && req.headers.origin !== 'http://' + req.headers.host)
      return send(403,{error:'Invalid origin'});
    const cookie = 'step_jwt=';
    const flags = '; HttpOnly; SameSite=Strict; Path=/; Max-Age=';
    if (authorized || route === '/api/me' || route === '/api/logout') {
      const token = !req.headers.authorization ? /(?:^|;\s*)step_jwt=([^;]+)/.exec(req.headers.cookie || "")?.[1] : /^Bearer (\S+)$/i.exec(req.headers.authorization || '')?.[1];
      const reject = () => send(401,{error:'Invalid session'});
      if (!token) return reject();
      let payload;
      try {
        ({payload} = await jwtVerify(token,key,{algorithms:['HS256'],issuer:'step',audience:'step-api'}));
      } catch { return reject(); }
      const user = db.prepare('SELECT id,name,email FROM users JOIN sessions ON id=user_id WHERE token_hash=? AND expires>? AND id=?')
        .get(hash(token),Date.now(),payload.sub);
      if (!user) return reject();
      if (route === '/api/logout') {
        db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hash(token));
        res.setHeader('Set-Cookie',cookie + flags + '0');
        return send(200,{ok:true});
      }
      return authorized ? authorized(user) : send(200,user);
    }
    const ip = req.socket.remoteAddress;
    let limit = attempts.get(ip);
    if (!limit || limit.until <= Date.now()) {
      limit = {count:0,until:Date.now()+60000};
      attempts.set(ip,limit);
    }
    if (++limit.count > 20) return send(429,{error:'Try again later'});
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415,{error:'Expected JSON'});
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 8192) return send(413,{error:'Body too large'});
      chunks.push(chunk);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString()); }
    catch { return send(400,{error:'Invalid JSON'}); }
    const {name,email:input,password} = body || {};
    if (typeof input !== 'string' || input.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.trim()) ||
        typeof password !== 'string' || password.length < 8 || password.length > 128)
      return send(400,{error:'Invalid email or password length'});
    const email = input.trim().toLowerCase();
    const register = route === '/api/register';
    let id;
    if (register) {
      if (typeof name !== 'string' || !name.trim() || name.length > 80) return send(400,{error:'Invalid name'});
      const salt = randomBytes(16).toString('hex');
      const digest = await derive(password,salt,64);
      const result = db.prepare('INSERT INTO users(name,email,salt,password_hash) VALUES (?,?,?,?) ON CONFLICT(email) DO NOTHING')
        .run(name.trim(),email,salt,digest.toString('hex'));
      if (!result.changes) return send(409,{error:'Email already registered'});
      id = result.lastInsertRowid;
    } else {
      const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
      const digest = await derive(password,user?.salt || 'missing',64);
      if (!user || !timingSafeEqual(digest,Buffer.from(user.password_hash,'hex'))) return send(401,{error:'Invalid credentials'});
      id = user.id;
    }
    const exp = Math.floor(Date.now()/1000)+3600;
    const token = await new SignJWT({}).setProtectedHeader({alg:'HS256'}).setSubject(String(id))
      .setIssuer('step').setAudience('step-api').setJti(randomBytes(16).toString('hex'))
      .setIssuedAt().setExpirationTime(exp).sign(key);
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(hash(token),id,exp*1000);
    res.setHeader('Set-Cookie',cookie + token + flags + '3600');
    send(register ? 201 : 200,{token,token_type:'Bearer',expires_in:3600});
  };
};
