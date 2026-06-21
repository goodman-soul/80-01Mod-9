require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const db = require('./db');

const usersRouter = require('./routes/users');
const activitiesRouter = require('./routes/activities');
const registrationsRouter = require('./routes/registrations');
const checkInsRouter = require('./routes/checkIns');
const volunteerAssignmentsRouter = require('./routes/volunteerAssignments');
const participationRecordsRouter = require('./routes/participationRecords');

const app = express();
const PORT = process.env.PORT || 3001;

const dbDir = path.resolve(__dirname, '../data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const dbPath = path.resolve(__dirname, '../', process.env.DB_PATH || './data/elderly_platform.db');
if (!fs.existsSync(dbPath)) {
  console.log('数据库不存在，正在初始化...');
  require('./db/init');
}

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '社区养老协作平台 API 运行正常', timestamp: new Date().toISOString() });
});

app.use('/api/users', usersRouter);
app.use('/api/activities', activitiesRouter);
app.use('/api/registrations', registrationsRouter);
app.use('/api/check-ins', checkInsRouter);
app.use('/api/volunteer-assignments', volunteerAssignmentsRouter);
app.use('/api/participation-records', participationRecordsRouter);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || '服务器内部错误',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

app.listen(PORT, () => {
  console.log(`\n🚀 社区养老协作平台 API 已启动`);
  console.log(`📡 服务地址: http://localhost:${PORT}`);
  console.log(`🏥 健康检查: http://localhost:${PORT}/api/health`);
  console.log(`\n📖 API 路由:`);
  console.log(`   GET    /api/users                - 用户列表`);
  console.log(`   GET    /api/activities           - 活动列表`);
  console.log(`   POST   /api/registrations        - 活动报名`);
  console.log(`   POST   /api/check-ins            - 活动签到`);
  console.log(`   GET    /api/volunteer-assignments - 志愿者分配`);
  console.log(`   POST   /api/participation-records - 参与记录回填`);
  console.log('');
});
