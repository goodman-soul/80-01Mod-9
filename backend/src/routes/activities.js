const express = require('express');
const router = express.Router();
const db = require('../db');
const conn = db.getConnection();

router.get('/', (req, res) => {
  const { status, type } = req.query;
  let sql = `
    SELECT 
      a.*,
      (SELECT COUNT(*) FROM registrations r WHERE r.activity_id = a.id AND r.status = 'registered') as registered_count,
      (SELECT COUNT(*) FROM check_ins c WHERE c.activity_id = a.id) as checked_in_count
    FROM activities a
    WHERE 1=1
  `;
  const params = [];

  if (status) {
    sql += ' AND a.status = ?';
    params.push(status);
  }
  if (type) {
    sql += ' AND a.type = ?';
    params.push(type);
  }

  sql += ' ORDER BY a.start_time DESC';
  const activities = conn.prepare(sql).all(...params);
  res.json(activities);
});

router.get('/:id', (req, res) => {
  const activity = conn.prepare(`
    SELECT 
      a.*,
      (SELECT COUNT(*) FROM registrations r WHERE r.activity_id = a.id AND r.status = 'registered') as registered_count,
      (SELECT COUNT(*) FROM check_ins c WHERE c.activity_id = a.id) as checked_in_count
    FROM activities a
    WHERE a.id = ?
  `).get(req.params.id);

  if (!activity) {
    return res.status(404).json({ error: '活动不存在' });
  }
  res.json(activity);
});

router.post('/', (req, res) => {
  const { title, description, type, location, start_time, end_time, max_participants, organizer } = req.body;

  if (!title || !type || !location || !start_time) {
    return res.status(400).json({ error: '必填项缺失' });
  }

  const stmt = conn.prepare(`
    INSERT INTO activities (title, description, type, location, start_time, end_time, max_participants, organizer)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    title, description || null, type, location, start_time, end_time || null,
    max_participants || null, organizer || null
  );

  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(activity);
});

router.put('/:id/status', (req, res) => {
  const { status } = req.body;
  const validStatuses = ['upcoming', 'ongoing', 'completed', 'cancelled'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: '无效的活动状态' });
  }

  const existing = conn.prepare('SELECT * FROM activities WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: '活动不存在' });
  }

  conn.prepare('UPDATE activities SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, req.params.id);
  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(req.params.id);
  res.json(activity);
});

router.get('/:id/registrations', (req, res) => {
  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(req.params.id);
  if (!activity) {
    return res.status(404).json({ error: '活动不存在' });
  }

  const registrations = conn.prepare(`
    SELECT 
      r.*,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      u.gender as elder_gender,
      u.address as elder_address,
      CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END as has_checked_in,
      c.checked_in_at,
      c.volunteer_id as check_in_volunteer_id,
      v.name as check_in_volunteer_name,
      va.volunteer_id as assigned_volunteer_id,
      v2.name as assigned_volunteer_name
    FROM registrations r
    LEFT JOIN users u ON r.elder_id = u.id
    LEFT JOIN check_ins c ON r.id = c.registration_id
    LEFT JOIN users v ON c.volunteer_id = v.id
    LEFT JOIN volunteer_assignments va ON r.id = va.registration_id
    LEFT JOIN users v2 ON va.volunteer_id = v2.id
    WHERE r.activity_id = ?
    ORDER BY r.registered_at DESC
  `).all(req.params.id);

  res.json(registrations);
});

router.get('/:id/volunteers', (req, res) => {
  const { id } = req.params;
  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(id);
  if (!activity) {
    return res.status(404).json({ error: '活动不存在' });
  }

  const volunteers = conn.prepare(`
    SELECT DISTINCT
      v.id as volunteer_id,
      v.name as volunteer_name,
      v.phone as volunteer_phone,
      (
        SELECT json_group_array(json_object(
          'elder_id', u.id,
          'elder_name', u.name,
          'elder_phone', u.phone,
          'mobility_level', r.mobility_level,
          'needs_wheelchair_seat', r.needs_wheelchair_seat,
          'dietary_restrictions', r.dietary_restrictions,
          'pickup_service', r.pickup_service,
          'additional_notes', r.additional_notes,
          'has_checked_in', CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END,
          'checked_in_at', c.checked_in_at
        ))
        FROM volunteer_assignments va2
        LEFT JOIN registrations r ON va2.registration_id = r.id
        LEFT JOIN users u ON r.elder_id = u.id
        LEFT JOIN check_ins c ON r.id = c.registration_id
        WHERE va2.activity_id = ? AND va2.volunteer_id = v.id
      ) as assigned_elders
    FROM volunteer_assignments va
    LEFT JOIN users v ON va.volunteer_id = v.id
    WHERE va.activity_id = ?
    ORDER BY v.name
  `).all(id, id);

  const result = volunteers.map(v => ({
    volunteer_id: v.volunteer_id,
    volunteer_name: v.volunteer_name,
    volunteer_phone: v.volunteer_phone,
    assigned_elders: v.assigned_elders ? JSON.parse(v.assigned_elders).filter(e => e.elder_id) : []
  }));

  res.json(result);
});

module.exports = router;
