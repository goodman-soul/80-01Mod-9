const express = require('express');
const router = express.Router();
const db = require('../db');
const conn = db.getConnection();

router.get('/', (req, res) => {
  const { role } = req.query;
  let sql = 'SELECT * FROM users WHERE 1=1';
  const params = [];

  if (role) {
    sql += ' AND role = ?';
    params.push(role);
  }

  sql += ' ORDER BY created_at DESC';
  const users = conn.prepare(sql).all(...params);
  res.json(users);
});

router.get('/:id', (req, res) => {
  const user = conn.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) {
    return res.status(404).json({ error: '用户不存在' });
  }
  res.json(user);
});

router.post('/', (req, res) => {
  const { name, phone, role, gender, age, address } = req.body;

  if (!name || !role) {
    return res.status(400).json({ error: '姓名和角色为必填项' });
  }

  const stmt = conn.prepare(
    'INSERT INTO users (name, phone, role, gender, age, address) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const result = stmt.run(name, phone || null, role, gender || null, age || null, address || null);

  const user = conn.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(user);
});

router.get('/:id/participation-history', (req, res) => {
  const { id } = req.params;
  const elder = conn.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(id, 'elder');
  if (!elder) {
    return res.status(404).json({ error: '老人用户不存在' });
  }

  const history = conn.prepare(`
    SELECT 
      pr.*,
      a.title as activity_title,
      a.type as activity_type,
      a.start_time as activity_time,
      a.location as activity_location,
      v.name as volunteer_name
    FROM participation_records pr
    LEFT JOIN activities a ON pr.activity_id = a.id
    LEFT JOIN users v ON pr.volunteer_id = v.id
    WHERE pr.elder_id = ?
    ORDER BY a.start_time DESC
  `).all(id);

  res.json({ elder, history });
});

module.exports = router;
