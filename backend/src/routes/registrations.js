const express = require('express');
const router = express.Router();
const db = require('../db');
const conn = db.getConnection();

router.get('/', (req, res) => {
  const { activity_id, elder_id, status } = req.query;
  let sql = `
    SELECT 
      r.*,
      a.title as activity_title,
      a.type as activity_type,
      a.start_time as activity_time,
      a.location as activity_location,
      a.status as activity_status,
      u.name as elder_name,
      u.phone as elder_phone,
      CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END as has_checked_in,
      c.checked_in_at
    FROM registrations r
    LEFT JOIN activities a ON r.activity_id = a.id
    LEFT JOIN users u ON r.elder_id = u.id
    LEFT JOIN check_ins c ON r.id = c.registration_id
    WHERE 1=1
  `;
  const params = [];

  if (activity_id) {
    sql += ' AND r.activity_id = ?';
    params.push(activity_id);
  }
  if (elder_id) {
    sql += ' AND r.elder_id = ?';
    params.push(elder_id);
  }
  if (status) {
    sql += ' AND r.status = ?';
    params.push(status);
  }

  sql += ' ORDER BY r.registered_at DESC';
  const registrations = conn.prepare(sql).all(...params);
  res.json(registrations);
});

router.get('/:id', (req, res) => {
  const registration = conn.prepare(`
    SELECT 
      r.*,
      a.title as activity_title,
      a.type as activity_type,
      a.start_time as activity_time,
      a.location as activity_location,
      a.status as activity_status,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      u.gender as elder_gender,
      u.address as elder_address,
      CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END as has_checked_in,
      c.checked_in_at,
      c.volunteer_id as check_in_volunteer_id,
      v.name as check_in_volunteer_name,
      CASE WHEN pr.id IS NOT NULL THEN 1 ELSE 0 END as has_participation_record
    FROM registrations r
    LEFT JOIN activities a ON r.activity_id = a.id
    LEFT JOIN users u ON r.elder_id = u.id
    LEFT JOIN check_ins c ON r.id = c.registration_id
    LEFT JOIN users v ON c.volunteer_id = v.id
    LEFT JOIN participation_records pr ON r.id = pr.registration_id
    WHERE r.id = ?
  `).get(req.params.id);

  if (!registration) {
    return res.status(404).json({ error: '报名记录不存在' });
  }
  res.json(registration);
});

router.post('/', (req, res) => {
  const {
    activity_id, elder_id, mobility_level, needs_wheelchair_seat,
    dietary_restrictions, pickup_service, pickup_address,
    emergency_contact, emergency_phone, additional_notes
  } = req.body;

  if (!activity_id || !elder_id || !mobility_level) {
    return res.status(400).json({ error: '活动、老人和行动能力为必填项' });
  }

  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(activity_id);
  if (!activity) {
    return res.status(404).json({ error: '活动不存在' });
  }
  if (activity.status !== 'upcoming') {
    return res.status(400).json({ error: '该活动已不可报名' });
  }

  const elder = conn.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(elder_id, 'elder');
  if (!elder) {
    return res.status(404).json({ error: '老人用户不存在' });
  }

  const existing = conn.prepare(
    'SELECT * FROM registrations WHERE activity_id = ? AND elder_id = ?'
  ).get(activity_id, elder_id);
  if (existing) {
    return res.status(409).json({ error: '该老人已报名此活动' });
  }

  if (activity.max_participants) {
    const registeredCount = conn.prepare(
      "SELECT COUNT(*) as count FROM registrations WHERE activity_id = ? AND status = 'registered'"
    ).get(activity_id).count;
    if (registeredCount >= activity.max_participants) {
      return res.status(400).json({ error: '活动报名名额已满' });
    }
  }

  const validMobilities = ['normal', 'assisted', 'wheelchair', 'bedridden'];
  if (!validMobilities.includes(mobility_level)) {
    return res.status(400).json({ error: '无效的行动能力等级' });
  }

  const stmt = conn.prepare(`
    INSERT INTO registrations 
    (activity_id, elder_id, mobility_level, needs_wheelchair_seat, dietary_restrictions,
     pickup_service, pickup_address, emergency_contact, emergency_phone, additional_notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    activity_id, elder_id, mobility_level,
    needs_wheelchair_seat ? 1 : 0,
    dietary_restrictions || null,
    pickup_service ? 1 : 0,
    pickup_service ? (pickup_address || elder.address) : null,
    emergency_contact || null,
    emergency_phone || null,
    additional_notes || null
  );

  const registration = conn.prepare(`
    SELECT 
      r.*,
      a.title as activity_title,
      a.type as activity_type,
      a.start_time as activity_time,
      a.location as activity_location,
      u.name as elder_name,
      u.phone as elder_phone
    FROM registrations r
    LEFT JOIN activities a ON r.activity_id = a.id
    LEFT JOIN users u ON r.elder_id = u.id
    WHERE r.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json({
    message: '报名成功',
    registration
  });
});

router.put('/:id/cancel', (req, res) => {
  const existing = conn.prepare('SELECT * FROM registrations WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: '报名记录不存在' });
  }
  if (existing.status === 'cancelled') {
    return res.status(400).json({ error: '该报名已取消' });
  }

  conn.prepare("UPDATE registrations SET status = 'cancelled' WHERE id = ?").run(req.params.id);
  const registration = conn.prepare('SELECT * FROM registrations WHERE id = ?').get(req.params.id);
  res.json({ message: '报名已取消', registration });
});

module.exports = router;
