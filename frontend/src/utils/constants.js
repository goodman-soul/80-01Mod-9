export const ACTIVITY_TYPES = {
  health_lecture: { label: '健康讲座', color: 'blue' },
  haircut: { label: '义剪服务', color: 'purple' },
  festival_meal: { label: '节日聚餐', color: 'orange' },
  other: { label: '其他活动', color: 'default' }
};

export const ACTIVITY_STATUS = {
  upcoming: { label: '即将开始', color: 'processing' },
  ongoing: { label: '进行中', color: 'success' },
  completed: { label: '已结束', color: 'default' },
  cancelled: { label: '已取消', color: 'error' }
};

export const MOBILITY_LEVELS = {
  normal: { label: '行动自如', color: 'green' },
  assisted: { label: '需辅助行走', color: 'gold' },
  wheelchair: { label: '轮椅出行', color: 'orange' },
  bedridden: { label: '卧床不起', color: 'red' }
};

export const GENDERS = {
  male: '男',
  female: '女',
  other: '其他'
};

export const formatDateTime = (str) => {
  if (!str) return '-';
  const d = new Date(str);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export const formatDate = (str) => {
  if (!str) return '-';
  const d = new Date(str);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
