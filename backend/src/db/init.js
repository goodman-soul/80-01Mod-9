require('dotenv').config();
const db = require('./index');
const connection = db.getConnection();

const initTables = () => {
  const createUsersTable = `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL CHECK(role IN ('elder', 'volunteer', 'admin')),
      gender TEXT CHECK(gender IN ('male', 'female', 'other')),
      age INTEGER,
      address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const createActivitiesTable = `
    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      type TEXT NOT NULL CHECK(type IN ('health_lecture', 'haircut', 'festival_meal', 'other')),
      location TEXT NOT NULL,
      start_time DATETIME NOT NULL,
      end_time DATETIME,
      max_participants INTEGER,
      status TEXT NOT NULL DEFAULT 'upcoming' CHECK(status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
      organizer TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `;

  const createRegistrationsTable = `
    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_id INTEGER NOT NULL,
      elder_id INTEGER NOT NULL,
      mobility_level TEXT NOT NULL CHECK(mobility_level IN ('normal', 'assisted', 'wheelchair', 'bedridden')),
      needs_wheelchair_seat INTEGER NOT NULL DEFAULT 0 CHECK(needs_wheelchair_seat IN (0, 1)),
      dietary_restrictions TEXT,
      pickup_service INTEGER NOT NULL DEFAULT 0 CHECK(pickup_service IN (0, 1)),
      pickup_address TEXT,
      emergency_contact TEXT,
      emergency_phone TEXT,
      additional_notes TEXT,
      status TEXT NOT NULL DEFAULT 'registered' CHECK(status IN ('registered', 'cancelled', 'waitlisted')),
      registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE,
      FOREIGN KEY (elder_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(activity_id, elder_id)
    )
  `;

  const createCheckInsTable = `
    CREATE TABLE IF NOT EXISTS check_ins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_id INTEGER NOT NULL,
      activity_id INTEGER NOT NULL,
      elder_id INTEGER NOT NULL,
      volunteer_id INTEGER,
      checked_in_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      check_in_type TEXT NOT NULL CHECK(check_in_type IN ('manual', 'qr', 'staff')),
      notes TEXT,
      FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE,
      FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE,
      FOREIGN KEY (elder_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (volunteer_id) REFERENCES users(id) ON DELETE SET NULL,
      UNIQUE(registration_id)
    )
  `;

  const createVolunteerAssignmentsTable = `
    CREATE TABLE IF NOT EXISTS volunteer_assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_id INTEGER NOT NULL,
      volunteer_id INTEGER NOT NULL,
      elder_id INTEGER NOT NULL,
      registration_id INTEGER NOT NULL,
      assignment_type TEXT DEFAULT 'care',
      assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      notes TEXT,
      FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE,
      FOREIGN KEY (volunteer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (elder_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE CASCADE,
      UNIQUE(activity_id, volunteer_id, elder_id)
    )
  `;

  const createParticipationRecordsTable = `
    CREATE TABLE IF NOT EXISTS participation_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      activity_id INTEGER NOT NULL,
      elder_id INTEGER NOT NULL,
      registration_id INTEGER,
      check_in_id INTEGER,
      attended INTEGER NOT NULL DEFAULT 1 CHECK(attended IN (0, 1)),
      volunteer_id INTEGER,
      activity_feedback TEXT,
      health_notes TEXT,
      service_recommendations TEXT,
      satisfaction_level INTEGER CHECK(satisfaction_level BETWEEN 1 AND 5),
      filled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      filled_by INTEGER,
      FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE,
      FOREIGN KEY (elder_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (registration_id) REFERENCES registrations(id) ON DELETE SET NULL,
      FOREIGN KEY (check_in_id) REFERENCES check_ins(id) ON DELETE SET NULL,
      FOREIGN KEY (volunteer_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (filled_by) REFERENCES users(id) ON DELETE SET NULL
    )
  `;

  connection.exec(createUsersTable);
  connection.exec(createActivitiesTable);
  connection.exec(createRegistrationsTable);
  connection.exec(createCheckInsTable);
  connection.exec(createVolunteerAssignmentsTable);
  connection.exec(createParticipationRecordsTable);

  console.log('所有数据表创建成功');
};

const seedInitialData = () => {
  const userCount = connection.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount > 0) {
    console.log('已存在数据，跳过种子数据插入');
    return;
  }

  const insertUser = connection.prepare(
    'INSERT INTO users (name, phone, role, gender, age, address) VALUES (?, ?, ?, ?, ?, ?)'
  );

  const elders = [
    ['张奶奶', '13800138001', 'elder', 'female', 78, '阳光社区1栋201'],
    ['李爷爷', '13800138002', 'elder', 'male', 82, '阳光社区2栋103'],
    ['王奶奶', '13800138003', 'elder', 'female', 75, '阳光社区1栋502'],
    ['陈爷爷', '13800138004', 'elder', 'male', 71, '阳光社区3栋301'],
    ['刘奶奶', '13800138005', 'elder', 'female', 68, '阳光社区2栋405']
  ];

  const volunteers = [
    ['赵志愿者', '13900139001', 'volunteer', 'female', 28, '阳光社区志愿者中心'],
    ['孙志愿者', '13900139002', 'volunteer', 'male', 32, '阳光社区志愿者中心'],
    ['周志愿者', '13900139003', 'volunteer', 'female', 25, '阳光社区志愿者中心']
  ];

  const admins = [
    ['社区管理员', '13700137001', 'admin', 'female', 40, '阳光社区居委会']
  ];

  [...elders, ...volunteers, ...admins].forEach(u => insertUser.run(...u));

  const insertActivity = connection.prepare(
    `INSERT INTO activities (title, description, type, location, start_time, end_time, max_participants, status, organizer) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const now = new Date();
  const activities = [
    [
      '春季健康养生讲座',
      '邀请三甲医院医生讲解春季老年人常见病预防与养生保健知识',
      'health_lecture',
      '阳光社区活动中心二楼多功能厅',
      new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      50,
      'upcoming',
      '阳光社区卫生服务站'
    ],
    [
      '义剪服务日',
      '专业理发师为社区65岁以上老人提供免费理发服务',
      'haircut',
      '阳光社区便民服务站',
      new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      30,
      'upcoming',
      '阳光社区志愿者协会'
    ],
    [
      '端午节聚餐活动',
      '社区组织端午佳节聚餐，包粽子、品美食、共话家常',
      'festival_meal',
      '阳光社区食堂',
      new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      80,
      'upcoming',
      '阳光社区居委会'
    ],
    [
      '冬季心脑血管疾病预防讲座',
      '已举办的活动示例，用于演示签到和参与记录',
      'health_lecture',
      '阳光社区活动中心',
      new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000 + 2 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' '),
      50,
      'completed',
      '阳光社区卫生服务站'
    ]
  ];

  activities.forEach(a => insertActivity.run(...a));

  const insertRegistration = connection.prepare(
    `INSERT INTO registrations 
     (activity_id, elder_id, mobility_level, needs_wheelchair_seat, dietary_restrictions, 
      pickup_service, pickup_address, emergency_contact, emergency_phone, additional_notes) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const registrations = [
    [4, 1, 'assisted', 0, '低盐低脂', 1, '阳光社区1栋201', '张小明', '13811112222', '听力稍差，说话请大声'],
    [4, 2, 'wheelchair', 1, '糖尿病饮食', 1, '阳光社区2栋103', '李小华', '13811113333', '需要全程陪同'],
    [4, 3, 'normal', 0, '海鲜过敏', 0, null, '王芳', '13811114444', null],
    [1, 1, 'assisted', 0, '低盐低脂', 1, '阳光社区1栋201', '张小明', '13811112222', '听力稍差'],
    [1, 4, 'normal', 0, null, 0, null, '陈刚', '13811115555', null],
    [2, 2, 'wheelchair', 1, null, 1, '阳光社区2栋103', '李小华', '13811113333', '行动不便'],
    [2, 5, 'normal', 0, null, 0, null, '刘强', '13811116666', null],
    [3, 1, 'assisted', 0, '低盐低脂、海鲜过敏', 1, '阳光社区1栋201', '张小明', '13811112222', '需要陪同用餐'],
    [3, 2, 'wheelchair', 1, '糖尿病饮食', 1, '阳光社区2栋103', '李小华', '13811113333', '轮椅位置请预留'],
    [3, 3, 'normal', 0, '素食', 0, null, '王芳', '13811114444', null],
    [3, 4, 'normal', 0, null, 0, null, '陈刚', '13811115555', null],
    [3, 5, 'assisted', 0, '高血压饮食', 1, '阳光社区2栋405', '刘强', '13811116666', '腿脚不太方便']
  ];

  registrations.forEach(r => insertRegistration.run(...r));

  const insertCheckIn = connection.prepare(
    `INSERT INTO check_ins 
     (registration_id, activity_id, elder_id, volunteer_id, check_in_type, notes) 
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const checkIns = [
    [1, 4, 1, 6, 'manual', '精神状态良好'],
    [2, 4, 2, 7, 'manual', '由志愿者推轮椅到达']
  ];

  checkIns.forEach(c => insertCheckIn.run(...c));

  const insertAssignment = connection.prepare(
    `INSERT INTO volunteer_assignments 
     (activity_id, volunteer_id, elder_id, registration_id, assignment_type, notes) 
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const assignments = [
    [4, 6, 1, 1, 'care', '负责张奶奶签到引导及讲座期间照护'],
    [4, 7, 2, 2, 'care', '全程负责李爷爷轮椅推送和协助']
  ];

  assignments.forEach(a => insertAssignment.run(...a));

  const insertRecord = connection.prepare(
    `INSERT INTO participation_records 
     (activity_id, elder_id, registration_id, check_in_id, attended, volunteer_id, 
      activity_feedback, health_notes, service_recommendations, satisfaction_level, filled_by) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  const records = [
    [4, 1, 1, 1, 1, 6, '张奶奶表示讲座内容很实用，学到了春季养生知识', 
     '血压稳定，精神状态良好', '建议继续参加健康类讲座，可推荐后续理疗服务', 5, 9],
    [4, 2, 2, 2, 1, 7, '李爷爷全程参与，对冬季疾病预防很关注', 
     '提醒注意保暖，按时服用降压药', '推荐参与下周的上门义诊服务，定期监测血压', 4, 9],
    [4, 3, 3, null, 0, null, '因家中有事未能参加', 
     null, '建议电话回访，了解情况后可补发讲座资料', null, 9]
  ];

  records.forEach(r => insertRecord.run(...r));

  console.log('种子数据插入成功');
  console.log('  - 插入了 5 位老人用户');
  console.log('  - 插入了 3 位志愿者用户');
  console.log('  - 插入了 1 位管理员');
  console.log('  - 插入了 4 个活动（包含3个即将开始，1个已完成示例）');
  console.log('  - 插入了 12 条报名记录');
  console.log('  - 插入了 2 条签到记录');
  console.log('  - 插入了 2 条志愿者分配');
  console.log('  - 插入了 3 条参与记录示例');
};

try {
  initTables();
  seedInitialData();
  console.log('\n数据库初始化完成！');
} catch (error) {
  console.error('数据库初始化失败:', error.message);
  process.exit(1);
} finally {
  db.close();
}
