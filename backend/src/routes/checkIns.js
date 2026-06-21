const express = require('express');
const router = express.Router();
const db = require('../db');
const conn = db.getConnection();

router.get('/', (req, res) => {
  const { activity_id, elder_id, volunteer_id } = req.query;
  let sql = `
    SELECT 
      c.*,
      a.title as activity_title,
      a.start_time as activity_time,
      a.location as activity_location,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      v.name as volunteer_name
    FROM check_ins c
    LEFT JOIN activities a ON c.activity_id = a.id
    LEFT JOIN users u ON c.elder_id = u.id
    LEFT JOIN users v ON c.volunteer_id = v.id
    WHERE 1=1
  `;
  const params = [];

  if (activity_id) {
    sql += ' AND c.activity_id = ?';
    params.push(activity_id);
  }
  if (elder_id) {
    sql += ' AND c.elder_id = ?';
    params.push(elder_id);
  }
  if (volunteer_id) {
    sql += ' AND c.volunteer_id = ?';
    params.push(volunteer_id);
  }

  sql += ' ORDER BY c.checked_in_at DESC';
  const checkIns = conn.prepare(sql).all(...params);
  res.json(checkIns);
});

router.post('/', (req, res) => {
  const { registration_id, volunteer_id, check_in_type, notes } = req.body;

  if (!registration_id) {
    return res.status(400).json({ error: '报名记录ID为必填项' });
  }

  const registration = conn.prepare('SELECT * FROM registrations WHERE id = ?').get(registration_id);
  if (!registration) {
    return res.status(404).json({ error: '报名记录不存在' });
  }
  if (registration.status !== 'registered') {
    return res.status(400).json({ error: '该报名已取消，无法签到' });
  }

  const existing = conn.prepare('SELECT * FROM check_ins WHERE registration_id = ?').get(registration_id);
  if (existing) {
    return res.status(409).json({ error: '已签到，请勿重复操作' });
  }

  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(registration.activity_id);
  if (!activity) {
    return res.status(404).json({ error: '关联的活动不存在' });
  }
  if (activity.status === 'completed') {
    return res.status(400).json({ error: '活动已结束，无法签到' });
  }

  if (volunteer_id) {
    const volunteer = conn.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(volunteer_id, 'volunteer');
    if (!volunteer) {
      return res.status(400).json({ error: '志愿者用户不存在' });
    }
  }

  const validTypes = ['manual', 'qr', 'staff'];
  const finalType = validTypes.includes(check_in_type) ? check_in_type : 'staff';

  const stmt = conn.prepare(`
    INSERT INTO check_ins 
    (registration_id, activity_id, elder_id, volunteer_id, check_in_type, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    registration_id, registration.activity_id, registration.elder_id,
    volunteer_id || null, finalType, notes || null
  );

  const checkIn = conn.prepare(`
    SELECT 
      c.*,
      a.title as activity_title,
      a.start_time as activity_time,
      a.location as activity_location,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      v.name as volunteer_name
    FROM check_ins c
    LEFT JOIN activities a ON c.activity_id = a.id
    LEFT JOIN users u ON c.elder_id = u.id
    LEFT JOIN users v ON c.volunteer_id = v.id
    WHERE c.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json({
    message: '签到成功',
    check_in: checkIn
  });
});

router.post('/bulk', (req, res) => {
  const { activity_id, volunteer_id, registration_ids, check_in_type } = req.body;

  if (!activity_id || !Array.isArray(registration_ids) || registration_ids.length === 0) {
    return res.status(400).json({ error: '活动ID和报名记录ID数组为必填项' });
  }

  const successCount = 0;
  const errors = [];
  const placeholders = registration_ids.map(() => '?').join(',');
  const registrations = conn.prepare(
    `SELECT * FROM registrations WHERE activity_id = ? AND id IN (${placeholders})`
  ).all(activity_id, ...registration_ids);

  const stmt = conn.prepare(`
    INSERT OR IGNORE INTO check_ins 
    (registration_id, activity_id, elder_id, volunteer_id, check_in_type, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const tx = conn.transaction((regs) => {
    let count = 0;
    for (const r of regs) {
      const result = stmt.run(
        r.id, r.activity_id, r.elder_id,
        volunteer_id || null, check_in_type || 'staff',
        '批量签到'
      );
      if (result.changes > 0) count++;
    }
    return count;
  });

  const count = tx(registrations);

  res.json({
    message: `批量签到完成，成功 ${count} 人`,
    total_processed: registrations.length,
    success_count: count
  });
});

module.exports = router;
