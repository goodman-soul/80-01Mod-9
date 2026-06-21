import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Button, Space, Select, Input, Row, Col, Statistic, Tooltip } from 'antd';
import { Link } from 'react-router-dom';
import { CalendarOutlined, UserOutlined, EyeOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { activitiesApi } from '../api';
import { ACTIVITY_TYPES, ACTIVITY_STATUS, formatDateTime } from '../utils/constants';

const { Option } = Select;

function ActivityList() {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState();
  const [filterType, setFilterType] = useState();
  const [searchText, setSearchText] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterStatus) params.status = filterStatus;
      if (filterType) params.type = filterType;
      const data = await activitiesApi.list(params);
      let filtered = data;
      if (searchText) {
        filtered = data.filter(a => a.title.includes(searchText) || a.location.includes(searchText));
      }
      setActivities(filtered);
    } catch (error) {
      console.error('加载活动列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filterStatus, filterType]);

  const stats = {
    upcoming: activities.filter(a => a.status === 'upcoming').length,
    ongoing: activities.filter(a => a.status === 'ongoing').length,
    completed: activities.filter(a => a.status === 'completed').length,
    totalRegistered: activities.reduce((sum, a) => sum + (a.registered_count || 0), 0)
  };

  const columns = [
    {
      title: '活动名称',
      dataIndex: 'title',
      key: 'title',
      render: (text, record) => (
        <Link to={`/activities/${record.id}`} style={{ fontWeight: 500 }}>
          {text}
        </Link>
      )
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 110,
      render: (type) => {
        const t = ACTIVITY_TYPES[type];
        return <Tag color={t?.color}>{t?.label || type}</Tag>;
      }
    },
    {
      title: '活动时间',
      dataIndex: 'start_time',
      key: 'start_time',
      width: 170,
      render: (t) => formatDateTime(t)
    },
    {
      title: '活动地点',
      dataIndex: 'location',
      key: 'location',
      ellipsis: true
    },
    {
      title: '报名情况',
      key: 'progress',
      width: 140,
      render: (_, record) => (
        <span>
          <UserOutlined style={{ color: '#1677ff', marginRight: 4 }} />
          <strong>{record.registered_count || 0}</strong>
          {record.max_participants ? ` / ${record.max_participants}` : ' 人'}
        </span>
      )
    },
    {
      title: '已签到',
      dataIndex: 'checked_in_count',
      key: 'checked_in_count',
      width: 90,
      render: (n) => n || 0
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s) => {
        const t = ACTIVITY_STATUS[s];
        return <Tag color={t?.color}>{t?.label || s}</Tag>;
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Link to={`/activities/${record.id}`}>
            <Button type="link" size="small" icon={<EyeOutlined />}>详情</Button>
          </Link>
          {record.status === 'upcoming' && (
            <Link to={`/activities/${record.id}/register`}>
              <Button type="primary" size="small">立即报名</Button>
            </Link>
          )}
        </Space>
      )
    }
  ];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title"><CalendarOutlined style={{ marginRight: 8 }} />活动管理</h1>
          <p className="page-subtitle">查看社区养老活动，支持老人报名、签到和参与记录管理</p>
        </div>
        <Space>
          <Link to="/check-in">
            <Button type="default">签到管理</Button>
          </Link>
          <Link to="/records">
            <Button type="default">参与记录</Button>
          </Link>
        </Space>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-value">{stats.upcoming}</div>
          <div className="stat-label">即将开始的活动</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#52c41a' }}>{stats.ongoing}</div>
          <div className="stat-label">进行中的活动</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#666' }}>{stats.completed}</div>
          <div className="stat-label">已完成的活动</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#722ed1' }}>{stats.totalRegistered}</div>
          <div className="stat-label">累计报名人次</div>
        </div>
      </div>

      <div className="card">
        <Row gutter={16} style={{ marginBottom: 16 }} align="middle">
          <Col xs={24} sm={8} md={6}>
            <Select
              placeholder="活动状态"
              allowClear
              style={{ width: '100%' }}
              value={filterStatus}
              onChange={setFilterStatus}
            >
              <Option value="upcoming">即将开始</Option>
              <Option value="ongoing">进行中</Option>
              <Option value="completed">已结束</Option>
              <Option value="cancelled">已取消</Option>
            </Select>
          </Col>
          <Col xs={24} sm={8} md={6}>
            <Select
              placeholder="活动类型"
              allowClear
              style={{ width: '100%' }}
              value={filterType}
              onChange={setFilterType}
            >
              {Object.entries(ACTIVITY_TYPES).map(([k, v]) => (
                <Option key={k} value={k}>{v.label}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={16} md={10}>
            <Input
              placeholder="搜索活动名称或地点"
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              onPressEnter={fetchData}
            />
          </Col>
          <Col xs={24} sm={8} md={2}>
            <Button type="primary" block onClick={fetchData}>
              查询
            </Button>
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={activities}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 1000 }}
        />
      </div>
    </div>
  );
}

export default ActivityList;
