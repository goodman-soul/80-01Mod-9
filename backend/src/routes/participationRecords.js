const express = require('express');
const router = express.Router();
const db = require('../db');
const conn = db.getConnection();

router.get('/', (req, res) => {
  const { activity_id, elder_id, volunteer_id, attended } = req.query;
  let sql = `
    SELECT 
      pr.*,
      a.title as activity_title,
      a.type as activity_type,
      a.start_time as activity_time,
      a.location as activity_location,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      u.gender as elder_gender,
      v.name as volunteer_name,
      fb.name as filled_by_name
    FROM participation_records pr
    LEFT JOIN activities a ON pr.activity_id = a.id
    LEFT JOIN users u ON pr.elder_id = u.id
    LEFT JOIN users v ON pr.volunteer_id = v.id
    LEFT JOIN users fb ON pr.filled_by = fb.id
    WHERE 1=1
  `;
  const params = [];

  if (activity_id) {
    sql += ' AND pr.activity_id = ?';
    params.push(activity_id);
  }
  if (elder_id) {
    sql += ' AND pr.elder_id = ?';
    params.push(elder_id);
  }
  if (volunteer_id) {
    sql += ' AND pr.volunteer_id = ?';
    params.push(volunteer_id);
  }
  if (attended !== undefined) {
    sql += ' AND pr.attended = ?';
    params.push(attended ? 1 : 0);
  }

  sql += ' ORDER BY pr.filled_at DESC';
  const records = conn.prepare(sql).all(...params);
  res.json(records);
});

router.get('/:id', (req, res) => {
  const record = conn.prepare(`
    SELECT 
      pr.*,
      a.title as activity_title,
      a.type as activity_type,
      a.start_time as activity_time,
      a.location as activity_location,
      a.description as activity_description,
      u.name as elder_name,
      u.phone as elder_phone,
      u.age as elder_age,
      u.gender as elder_gender,
      u.address as elder_address,
      r.mobility_level,
      r.needs_wheelchair_seat,
      r.dietary_restrictions,
      r.pickup_service,
      v.name as volunteer_name,
      fb.name as filled_by_name
    FROM participation_records pr
    LEFT JOIN activities a ON pr.activity_id = a.id
    LEFT JOIN users u ON pr.elder_id = u.id
    LEFT JOIN registrations r ON pr.registration_id = r.id
    LEFT JOIN users v ON pr.volunteer_id = v.id
    LEFT JOIN users fb ON pr.filled_by = fb.id
    WHERE pr.id = ?
  `).get(req.params.id);

  if (!record) {
    return res.status(404).json({ error: '参与记录不存在' });
  }
  res.json(record);
});

router.post('/', (req, res) => {
  const {
    activity_id, elder_id, registration_id, check_in_id, attended,
    volunteer_id, activity_feedback, health_notes, service_recommendations,
    satisfaction_level, filled_by
  } = req.body;

  if (!activity_id || !elder_id) {
    return res.status(400).json({ error: '活动ID和老人ID为必填项' });
  }

  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(activity_id);
  if (!activity) {
    return res.status(404).json({ error: '活动不存在' });
  }

  const elder = conn.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(elder_id, 'elder');
  if (!elder) {
    return res.status(404).json({ error: '老人不存在' });
  }

  let finalRegistrationId = registration_id;
  let finalCheckInId = check_in_id;
  let finalVolunteerId = volunteer_id;

  if (!finalRegistrationId) {
    const reg = conn.prepare(
      'SELECT * FROM registrations WHERE activity_id = ? AND elder_id = ? LIMIT 1'
    ).get(activity_id, elder_id);
    if (reg) finalRegistrationId = reg.id;
  }

  if (!finalCheckInId && finalRegistrationId) {
    const ci = conn.prepare(
      'SELECT * FROM check_ins WHERE registration_id = ? LIMIT 1'
    ).get(finalRegistrationId);
    if (ci) {
      finalCheckInId = ci.id;
      if (!finalVolunteerId) finalVolunteerId = ci.volunteer_id;
    }
  }

  const existing = conn.prepare(
    'SELECT * FROM participation_records WHERE activity_id = ? AND elder_id = ?'
  ).get(activity_id, elder_id);
  if (existing) {
    return res.status(409).json({
      error: '该老人的活动参与记录已存在，可使用更新接口修改',
      existing_record_id: existing.id
    });
  }

  const stmt = conn.prepare(`
    INSERT INTO participation_records 
    (activity_id, elder_id, registration_id, check_in_id, attended, volunteer_id,
     activity_feedback, health_notes, service_recommendations, satisfaction_level, filled_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(
    activity_id, elder_id, finalRegistrationId || null, finalCheckInId || null,
    attended !== undefined ? (attended ? 1 : 0) : (finalCheckInId ? 1 : 0),
    finalVolunteerId || null,
    activity_feedback || null, health_notes || null, service_recommendations || null,
    satisfaction_level || null, filled_by || null
  );

  const record = conn.prepare(`
    SELECT 
      pr.*,
      a.title as activity_title,
      a.type as activity_type,
      u.name as elder_name,
      v.name as volunteer_name
    FROM participation_records pr
    LEFT JOIN activities a ON pr.activity_id = a.id
    LEFT JOIN users u ON pr.elder_id = u.id
    LEFT JOIN users v ON pr.volunteer_id = v.id
    WHERE pr.id = ?
  `).get(result.lastInsertRowid);

  res.status(201).json({
    message: '参与记录回填成功',
    record
  });
});

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const existing = conn.prepare('SELECT * FROM participation_records WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: '参与记录不存在' });
  }

  const fields = [
    'attended', 'volunteer_id', 'activity_feedback', 'health_notes',
    'service_recommendations', 'satisfaction_level', 'filled_by'
  ];
  const updates = [];
  const params = [];

  fields.forEach(field => {
    if (req.body[field] !== undefined) {
      updates.push(`${field} = ?`);
      if (field === 'attended') {
        params.push(req.body[field] ? 1 : 0);
      } else {
        params.push(req.body[field] || null);
      }
    }
  });

  if (updates.length === 0) {
    return res.status(400).json({ error: '没有提供需要更新的字段' });
  }

  updates.push('filled_at = CURRENT_TIMESTAMP');
  params.push(id);

  const sql = `UPDATE participation_records SET ${updates.join(', ')} WHERE id = ?`;
  conn.prepare(sql).run(...params);

  const record = conn.prepare(`
    SELECT 
      pr.*,
      a.title as activity_title,
      a.type as activity_type,
      u.name as elder_name,
      v.name as volunteer_name
    FROM participation_records pr
    LEFT JOIN activities a ON pr.activity_id = a.id
    LEFT JOIN users u ON pr.elder_id = u.id
    LEFT JOIN users v ON pr.volunteer_id = v.id
    WHERE pr.id = ?
  `).get(id);

  res.json({
    message: '参与记录更新成功',
    record
  });
});

router.post('/auto-fill/:activity_id', (req, res) => {
  const { activity_id } = req.params;
  const { filled_by } = req.body;

  const activity = conn.prepare('SELECT * FROM activities WHERE id = ?').get(activity_id);
  if (!activity) {
    return res.status(404).json({ error: '活动不存在' });
  }

  const existingRecords = conn.prepare(
    'SELECT elder_id FROM participation_records WHERE activity_id = ?'
  ).all(activity_id).map(r => r.elder_id);

  const registrations = conn.prepare(`
    SELECT 
      r.*,
      c.id as check_in_id,
      c.volunteer_id
    FROM registrations r
    LEFT JOIN check_ins c ON r.id = c.registration_id
    WHERE r.activity_id = ? AND r.status = 'registered'
  `).all(activity_id);

  let created = 0;
  let skipped = 0;

  const stmt = conn.prepare(`
    INSERT INTO participation_records 
    (activity_id, elder_id, registration_id, check_in_id, attended, volunteer_id, filled_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const reg of registrations) {
    if (existingRecords.includes(reg.elder_id)) {
      skipped++;
      continue;
    }
    stmt.run(
      activity_id, reg.elder_id, reg.id, reg.check_in_id || null,
      reg.check_in_id ? 1 : 0, reg.volunteer_id || null, filled_by || null
    );
    created++;
  }

  res.json({
    message: `自动回填完成，新增 ${created} 条，跳过 ${skipped} 条（已存在）`,
    created_count: created,
    skipped_count: skipped,
    total_processed: registrations.length
  });
});

router.get('/elder/:elder_id/recommendations', (req, res) => {
  const { elder_id } = req.params;

  const elder = conn.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(elder_id, 'elder');
  if (!elder) {
    return res.status(404).json({ error: '老人不存在' });
  }

  const records = conn.prepare(`
    SELECT 
      pr.*,
      a.type as activity_type,
      a.title as activity_title,
      a.start_time as activity_time
    FROM participation_records pr
    LEFT JOIN activities a ON pr.activity_id = a.id
    WHERE pr.elder_id = ?
    ORDER BY a.start_time DESC
    LIMIT 20
  `).all(elder_id);

  const typeCount = {};
  const avgSatisfaction = {};
  const recommendations = [];

  for (const r of records) {
    if (!typeCount[r.activity_type]) typeCount[r.activity_type] = 0;
    typeCount[r.activity_type]++;
    if (r.satisfaction_level) {
      if (!avgSatisfaction[r.activity_type]) avgSatisfaction[r.activity_type] = [];
      avgSatisfaction[r.activity_type].push(r.satisfaction_level);
    }
  }

  const typeLabels = {
    health_lecture: '健康讲座',
    haircut: '义剪服务',
    festival_meal: '节日聚餐',
    other: '其他活动'
  };

  for (const [type, count] of Object.entries(typeCount)) {
    const sats = avgSatisfaction[type] || [];
    const avg = sats.length > 0 ? sats.reduce((a, b) => a + b, 0) / sats.length : null;
    if (count >= 2 || (avg && avg >= 4)) {
      recommendations.push({
        type,
        type_label: typeLabels[type] || type,
        participation_count: count,
        avg_satisfaction: avg ? Math.round(avg * 10) / 10 : null,
        recommendation_level: avg >= 4.5 ? '强烈推荐' : (avg >= 3.5 ? '推荐' : '可尝试')
      });
    }
  }

  const serviceRecs = [];
  for (const r of records) {
    if (r.service_recommendations) {
      serviceRecs.push({
        activity_title: r.activity_title,
        activity_time: r.activity_time,
        recommendation: r.service_recommendations
      });
    }
  }

  const summary = [];
  if (records.length > 0) {
    const attended = records.filter(r => r.attended).length;
    summary.push(`共参与 ${records.length} 次活动，实际出席 ${attended} 次`);
    const overallSat = records.filter(r => r.satisfaction_level).map(r => r.satisfaction_level);
    if (overallSat.length > 0) {
      const avg = overallSat.reduce((a, b) => a + b, 0) / overallSat.length;
      summary.push(`综合满意度 ${Math.round(avg * 10) / 10} 分（满分 5 分）`);
    }
  }

  res.json({
    elder,
    participation_summary: summary,
    activity_preferences: recommendations.sort((a, b) => b.participation_count - a.participation_count),
    service_recommendations: serviceRecs,
    recent_records: records.slice(0, 5)
  });
});

module.exports = router;
