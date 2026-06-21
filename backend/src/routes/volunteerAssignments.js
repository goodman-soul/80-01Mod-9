const express = require('express');
const router = express.Router();
const db = require('../db');
const conn = db.getConnection();

router.get('/', (req, res) => {
  const { activity_id, volunteer_id, elder_id } = req.query;
  let sql = `
    SELECT 
      va.*,
      a.title as activity_title,
      a.start_time as activity_time,
      a.location as activity_location,
      v.name as volunteer_name,
      v.phone as volunteer_phone,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      r.mobility_level,
      r.needs_wheelchair_seat,
      r.dietary_restrictions,
      r.pickup_service,
      r.pickup_address,
      r.additional_notes as elder_notes,
      CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END as has_checked_in,
      c.checked_in_at
    FROM volunteer_assignments va
    LEFT JOIN activities a ON va.activity_id = a.id
    LEFT JOIN users v ON va.volunteer_id = v.id
    LEFT JOIN users u ON va.elder_id = u.id
    LEFT JOIN registrations r ON va.registration_id = r.id
    LEFT JOIN check_ins c ON va.registration_id = c.registration_id
    WHERE 1=1
  `;
  const params = [];

  if (activity_id) {
    sql += ' AND va.activity_id = ?';
    params.push(activity_id);
  }
  if (volunteer_id) {
    sql += ' AND va.volunteer_id = ?';
    params.push(volunteer_id);
  }
  if (elder_id) {
    sql += ' AND va.elder_id = ?';
    params.push(elder_id);
  }

  sql += ' ORDER BY va.assigned_at DESC';
  const assignments = conn.prepare(sql).all(...params);
  res.json(assignments);
});

router.get('/volunteer/:volunteer_id', (req, res) => {
  const { volunteer_id } = req.params;
  const { activity_id } = req.query;

  let sql = `
    SELECT 
      va.*,
      a.title as activity_title,
      a.type as activity_type,
      a.start_time as activity_time,
      a.end_time as activity_end_time,
      a.location as activity_location,
      a.status as activity_status,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      u.gender as elder_gender,
      u.address as elder_address,
      r.mobility_level,
      r.needs_wheelchair_seat,
      r.dietary_restrictions,
      r.pickup_service,
      r.pickup_address,
      r.emergency_contact,
      r.emergency_phone,
      r.additional_notes as elder_notes,
      CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END as has_checked_in,
      c.checked_in_at
    FROM volunteer_assignments va
    LEFT JOIN activities a ON va.activity_id = a.id
    LEFT JOIN users u ON va.elder_id = u.id
    LEFT JOIN registrations r ON va.registration_id = r.id
    LEFT JOIN check_ins c ON va.registration_id = c.registration_id
    WHERE va.volunteer_id = ?
  `;
  const params = [volunteer_id];

  if (activity_id) {
    sql += ' AND va.activity_id = ?';
    params.push(activity_id);
  }

  sql += ' ORDER BY a.start_time DESC';
  const assignments = conn.prepare(sql).all(...params);

  res.json({
    volunteer_id: parseInt(volunteer_id),
    total_elders: assignments.length,
    assignments
  });
});

router.post('/', (req, res) => {
  const { activity_id, volunteer_id, elder_id, registration_id, assignment_type, notes } = req.body;

  if (!activity_id || !volunteer_id || !elder_id || !registration_id) {
    return res.status(400).json({ error: '活动、志愿者、老人和报名记录为必填项' });
  }

  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(activity_id);
  if (!activity) {
    return res.status(404).json({ error: '活动不存在' });
  }

  const volunteer = conn.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(volunteer_id, 'volunteer');
  if (!volunteer) {
    return res.status(404).json({ error: '志愿者不存在' });
  }

  const elder = conn.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(elder_id, 'elder');
  if (!elder) {
    return res.status(404).json({ error: '老人不存在' });
  }

  const registration = conn.prepare('SELECT * FROM registrations WHERE id = ? AND activity_id = ? AND elder_id = ?')
    .get(registration_id, activity_id, elder_id);
  if (!registration) {
    return res.status(404).json({ error: '报名记录与活动/老人不匹配' });
  }

  const existing = conn.prepare(
    'SELECT * FROM volunteer_assignments WHERE activity_id = ? AND volunteer_id = ? AND elder_id = ?'
  ).get(activity_id, volunteer_id, elder_id);
  if (existing) {
    return res.status(409).json({ error: '该志愿者已被分配给此老人' });
  }

  const stmt = conn.prepare(`
    INSERT INTO volunteer_assignments 
    (activity_id, volunteer_id, elder_id, registration_id, assignment_type, notes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    activity_id, volunteer_id, elder_id, registration_id,
    assignment_type || 'care', notes || null
  );

  const assignment = conn.prepare(`
    SELECT 
      va.*,
      v.name as volunteer_name,
      u.name as elder_name,
      a.title as activity_title
    FROM volunteer_assignments va
    LEFT JOIN users v ON va.volunteer_id = v.id
    LEFT JOIN users u ON va.elder_id = u.id
    LEFT JOIN activities a ON va.activity_id = a.id
    WHERE va.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json({
    message: '志愿者分配成功',
    assignment
  });
});

router.delete('/:id', (req, res) => {
  const existing = conn.prepare('SELECT * FROM volunteer_assignments WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: '分配记录不存在' });
  }

  conn.prepare('DELETE FROM volunteer_assignments WHERE id = ?').run(req.params.id);
  res.json({ message: '分配记录已删除' });
});

module.exports = router;
