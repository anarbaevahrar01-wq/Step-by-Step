module.exports = async function dashboard(db, user, req, route, send) {
  if (req.method === 'POST' && req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415,{error:'Expected JSON'});
  if (req.method === 'GET' && route === '/api/dashboard') {
    const goal = db.prepare('SELECT * FROM user_goals WHERE user_id=?').get(user.id) || null;
    const count = db.prepare('SELECT count(*) AS n FROM user_workouts WHERE user_id=?').get(user.id).n;
    const profile = db.prepare('SELECT height_cm, weight_kg, age FROM user_profiles WHERE user_id=?').get(user.id) || null;
    return send(200, { user, profile, goal, completed: count, progress: goal ? Math.min(100, Math.round(count / goal.target * 100)) : 0, workouts: db.prepare('SELECT * FROM user_workouts WHERE user_id=? ORDER BY date DESC, id DESC').all(user.id) });
  }
  if (req.method === 'POST' && ['/api/profile', '/api/goal', '/api/workouts'].includes(route)) {
    const chunks = []; let bytes = 0;
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 8192) return send(413, { error: 'Request too large' });
      chunks.push(chunk);
    }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch { return send(400, { error: 'Invalid JSON' }); }
    if (route === '/api/profile') {
      const { height_cm, weight_kg, age } = body ?? {};
      const validMeasure = (value, min, max) => value === null ||
        (Number.isFinite(value) && value >= min && value <= max && Number.isInteger(value * 10));
      if (!validMeasure(height_cm, 30, 300)) return send(400, { error: 'Рост от 30 до 300 см, до одного знака после запятой.' });
      if (!validMeasure(weight_kg, 1, 700)) return send(400, { error: 'Вес от 1 до 700 кг, до одного знака после запятой.' });
      if (age !== null && (!Number.isInteger(age) || age < 1 || age > 130)) return send(400, { error: 'Возраст от 1 до 130 лет, целое число.' });
      db.prepare(`INSERT INTO user_profiles(user_id, height_cm, weight_kg, age) VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET height_cm=excluded.height_cm, weight_kg=excluded.weight_kg, age=excluded.age`)
        .run(user.id, height_cm, weight_kg, age);
      return send(200, { ok: true });
    }
    if (!body || typeof body.title !== 'string' || !body.title.trim() || body.title.length > 120) return send(400, { error: 'Название должно содержать от 1 до 120 символов' });
    if (route === '/api/goal') {
      if (!Number.isInteger(body.target) || body.target < 1 || body.target > 1000) return send(400, { error: 'Цель: от 1 до 1000 тренировок' });
      db.prepare('INSERT INTO user_goals VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET title=excluded.title, target=excluded.target').run(user.id, body.title.trim(), body.target);
    } else {
      if (!Number.isInteger(body.minutes) || body.minutes < 1 || body.minutes > 1440) return send(400, { error: 'Длительность: от 1 до 1440 минут' });
      if (typeof body.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.date) || !Number.isFinite(Date.parse(body.date)) || new Date(body.date).toISOString().slice(0, 10) !== body.date) return send(400, { error: 'Некорректная дата' });
      db.prepare('INSERT INTO user_workouts(user_id,title, minutes, date) VALUES (?, ?, ?, ?)').run(user.id, body.title.trim(), body.minutes, body.date);
    }
    return send(201, { ok: true });
  }
};
