import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Card, Tag, Descriptions, Button, Space, Table, Breadcrumb, Modal, Form, Select,
  Row, Col, message, Tooltip, Divider, Radio, Popconfirm
} from 'antd';
import {
  ArrowLeftOutlined, CalendarOutlined, EnvironmentOutlined, TeamOutlined,
  CheckCircleOutlined, UserOutlined, EditOutlined, DeleteOutlined
} from '@ant-design/icons';
import {
  activitiesApi, volunteerAssignmentsApi, registrationsApi, participationRecordsApi
} from '../api';
import { ACTIVITY_TYPES, ACTIVITY_STATUS, MOBILITY_LEVELS, formatDateTime } from '../utils/constants';

const { Option } = Select;

function ActivityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activity, setActivity] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [allVolunteers, setAllVolunteers] = useState([]);
  const [allElders, setAllElders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [assignModalVisible, setAssignModalVisible] = useState(false);
  const [currentRegistration, setCurrentRegistration] = useState(null);
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [assignForm] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [act, regs, vols, usersData] = await Promise.all([
        activitiesApi.get(id),
        activitiesApi.getRegistrations(id),
        activitiesApi.getVolunteers(id),
        Promise.all([
          fetch(`/api/users?role=volunteer`).then(r => r.json()),
          fetch(`/api/users?role=elder`).then(r => r.json())
        ])
      ]);
      setActivity(act);
      setRegistrations(regs);
      setVolunteers(vols);
      setAllVolunteers(usersData[0]);
      setAllElders(usersData[1]);
    } catch (error) {
      console.error('加载活动详情失败:', error);
      message.error('加载活动详情失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleAssign = (reg) => {
    setCurrentRegistration(reg);
    assignForm.setFieldsValue({
      volunteer_id: reg.assigned_volunteer_id || undefined
    });
    setAssignModalVisible(true);
  };

  const handleAssignSubmit = async (values) => {
    try {
      if (currentRegistration.assigned_volunteer_id) {
        const existingAssign = await volunteerAssignmentsApi.list({
          activity_id: id,
          volunteer_id: currentRegistration.assigned_volunteer_id,
          elder_id: currentRegistration.elder_id
        });
        if (existingAssign.length > 0) {
          await volunteerAssignmentsApi.remove(existingAssign[0].id);
        }
      }

      await volunteerAssignmentsApi.create({
        activity_id: parseInt(id),
        volunteer_id: values.volunteer_id,
        elder_id: currentRegistration.elder_id,
        registration_id: currentRegistration.id,
        notes: values.notes
      });
      message.success('志愿者分配成功');
      setAssignModalVisible(false);
      fetchData();
    } catch (error) {
      message.error(error.response?.data?.error || '分配失败');
    }
  };

  const handleChangeStatus = async () => {
    try {
      await activitiesApi.updateStatus(id, newStatus);
      message.success('活动状态已更新');
      setStatusModalVisible(false);
      fetchData();
    } catch (error) {
      message.error('状态更新失败');
    }
  };

  const handleAutoFillRecords = async () => {
    try {
      const result = await participationRecordsApi.autoFill(parseInt(id), 9);
      message.success(result.message);
      fetchData();
    } catch (error) {
      message.error(error.response?.data?.error || '自动回填失败');
    }
  };

  const regColumns = [
    {
      title: '老人信息',
      key: 'elder',
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>
            {r.elder_name}
            <span style={{ color: '#999', fontWeight: 400, fontSize: 13, marginLeft: 8 }}>
              {r.elder_age}岁
            </span>
          </div>
          <div style={{ color: '#666', fontSize: 12 }}>
            📞 {r.elder_phone}
          </div>
        </div>
      )
    },
    {
      title: '行动能力',
      dataIndex: 'mobility_level',
      key: 'mobility_level',
      width: 120,
      render: (level) => {
        const m = MOBILITY_LEVELS[level];
        return <Tag color={m?.color}>{m?.label || level}</Tag>;
      }
    },
    {
      title: '特殊需求',
      key: 'needs',
      width: 200,
      render: (_, r) => (
        <div>
          {r.needs_wheelchair_seat ? <Tag color="orange">需轮椅位</Tag> : null}
          {r.pickup_service ? <Tag color="blue">需接送</Tag> : null}
          {r.dietary_restrictions ? (
            <Tooltip title={r.dietary_restrictions}>
              <Tag color="red">有饮食禁忌</Tag>
            </Tooltip>
          ) : null}
          {!r.needs_wheelchair_seat && !r.pickup_service && !r.dietary_restrictions && (
            <span style={{ color: '#999' }}>无特殊需求</span>
          )}
        </div>
      )
    },
    {
      title: '签到状态',
      key: 'checkin',
      width: 110,
      render: (_, r) => r.has_checked_in ? (
        <span style={{ color: '#52c41a' }}>
          <CheckCircleOutlined /> 已签到
          <div style={{ fontSize: 12, color: '#999' }}>{formatDateTime(r.checked_in_at)}</div>
        </span>
      ) : (
        <span style={{ color: '#999' }}>未签到</span>
      )
    },
    {
      title: '负责志愿者',
      key: 'volunteer',
      width: 130,
      render: (_, r) => r.assigned_volunteer_name ? (
        <span style={{ color: '#1677ff' }}>
          <UserOutlined /> {r.assigned_volunteer_name}
        </span>
      ) : (
        <span style={{ color: '#bbb' }}>未分配</span>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      render: (_, r) => (
        <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleAssign(r)}>
          分配志愿者
        </Button>
      )
    }
  ];

  if (loading || !activity) {
    return <div style={{ padding: 40, textAlign: 'center' }}>加载中...</div>;
  }

  const typeConfig = ACTIVITY_TYPES[activity.type];
  const statusConfig = ACTIVITY_STATUS[activity.status];

  return (
    <div className="page-container">
      <div className="breadcrumb-nav">
        <Breadcrumb items={[
          { title: <Link to="/activities">活动列表</Link> },
          { title: activity.title }
        ]} />
      </div>

      <div className="page-header">
        <div>
          <Space>
            <Link to="/activities">
              <Button icon={<ArrowLeftOutlined />}>返回列表</Button>
            </Link>
          </Space>
          <h1 className="page-title" style={{ marginTop: 12 }}>{activity.title}</h1>
          <Space style={{ marginTop: 8 }}>
            <Tag color={typeConfig?.color}>{typeConfig?.label}</Tag>
            <Tag color={statusConfig?.color}>{statusConfig?.label}</Tag>
            <Tag icon={<TeamOutlined />}>
              已报名 {activity.registered_count || 0}
              {activity.max_participants ? ` / ${activity.max_participants}` : ''}
            </Tag>
            <Tag icon={<CheckCircleOutlined />} color="success">
              已签到 {activity.checked_in_count || 0} 人
            </Tag>
          </Space>
        </div>
        <Space>
          {activity.status === 'upcoming' && (
            <Link to={`/activities/${id}/register`}>
              <Button type="primary">添加报名</Button>
            </Link>
          )}
          <Button onClick={() => { setStatusModalVisible(true); setNewStatus(activity.status); }}>
            修改状态
          </Button>
          <Popconfirm
            title="确认自动回填参与记录？"
            description="将为所有已报名的老人自动创建参与记录（签到状态作为出席依据）"
            onConfirm={handleAutoFillRecords}
            okText="确认回填"
            cancelText="取消"
          >
            <Button type="default">自动回填参与记录</Button>
          </Popconfirm>
        </Space>
      </div>

      <div className="card">
        <Descriptions column={2} bordered size="middle">
          <Descriptions.Item label="活动时间" span={2}>
            <CalendarOutlined /> {formatDateTime(activity.start_time)}
            {activity.end_time ? ` ~ ${formatDateTime(activity.end_time).split(' ')[1]}` : ''}
          </Descriptions.Item>
          <Descriptions.Item label="活动地点">
            <EnvironmentOutlined /> {activity.location}
          </Descriptions.Item>
          <Descriptions.Item label="主办方">
            {activity.organizer || '-'}
          </Descriptions.Item>
          <Descriptions.Item label="活动描述" span={2}>
            {activity.description || '暂无描述'}
          </Descriptions.Item>
        </Descriptions>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-value">{registrations.length}</div>
          <div className="stat-label">报名总人数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#52c41a' }}>
            {registrations.filter(r => r.has_checked_in).length}
          </div>
          <div className="stat-label">已签到人数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#fa8c16' }}>
            {registrations.filter(r => r.needs_wheelchair_seat).length}
          </div>
          <div className="stat-label">需轮椅位</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#1677ff' }}>
            {registrations.filter(r => r.pickup_service).length}
          </div>
          <div className="stat-label">需接送服务</div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">报名老人列表</div>
        <Table
          columns={regColumns}
          dataSource={registrations}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 900 }}
        />
      </div>

      <div className="card">
        <div className="card-title">志愿者照护分配情况</div>
        {volunteers.length === 0 ? (
          <div className="empty-state">
            <TeamOutlined style={{ fontSize: 48, color: '#ddd' }} />
            <p style={{ marginTop: 16 }}>暂未分配志愿者</p>
            <p style={{ fontSize: 12, color: '#999' }}>请在上方老人列表中为每位老人分配负责照护的志愿者</p>
          </div>
        ) : (
          <Row gutter={[16, 16]}>
            {volunteers.map((v) => (
              <Col xs={24} md={12} lg={8} key={v.volunteer_id}>
                <Card
                  size="small"
                  title={
                    <Space>
                      <UserOutlined style={{ color: '#1677ff' }} />
                      <span>{v.volunteer_name}</span>
                      <Tag color="blue">负责 {v.assigned_elders.length} 人</Tag>
                    </Space>
                  }
                  extra={v.volunteer_phone}
                  style={{ height: '100%' }}
                >
                  {v.assigned_elders.length === 0 ? (
                    <div style={{ color: '#999', textAlign: 'center', padding: 12 }}>暂未分配老人</div>
                  ) : (
                    v.assigned_elders.map((e, i) => (
                      <div key={i} style={{
                        padding: '8px 12px',
                        background: e.has_checked_in ? '#f6ffed' : '#fafafa',
                        border: `1px solid ${e.has_checked_in ? '#b7eb8f' : '#e8e8e8'}`,
                        borderRadius: 6,
                        marginBottom: 8
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 500 }}>{e.elder_name}</span>
                          {e.has_checked_in ? (
                            <Tag color="success" style={{ margin: 0 }}>已签到</Tag>
                          ) : (
                            <Tag style={{ margin: 0 }}>未签到</Tag>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                          {MOBILITY_LEVELS[e.mobility_level]?.label || e.mobility_level}
                          {e.needs_wheelchair_seat ? ' · 需轮椅位' : ''}
                          {e.pickup_service ? ' · 需接送' : ''}
                        </div>
                        {e.dietary_restrictions && (
                          <div style={{ fontSize: 12, color: '#d4380d', marginTop: 4 }}>
                            饮食: {e.dietary_restrictions}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </Card>
              </Col>
            ))}
          </Row>
        )}
      </div>

      <Modal
        title="分配志愿者"
        open={assignModalVisible}
        onCancel={() => setAssignModalVisible(false)}
        footer={null}
      >
        {currentRegistration && (
          <div style={{ marginBottom: 20, padding: 16, background: '#f5f7fa', borderRadius: 8 }}>
            <div style={{ fontWeight: 600 }}>{currentRegistration.elder_name}</div>
            <div style={{ color: '#666', fontSize: 13, marginTop: 4 }}>
              {MOBILITY_LEVELS[currentRegistration.mobility_level]?.label}
              {currentRegistration.needs_wheelchair_seat ? ' · 需轮椅位' : ''}
              {currentRegistration.pickup_service ? ' · 需接送' : ''}
            </div>
            {currentRegistration.additional_notes && (
              <div style={{ color: '#d4380d', fontSize: 12, marginTop: 8 }}>
                备注: {currentRegistration.additional_notes}
              </div>
            )}
          </div>
        )}
        <Form
          form={assignForm}
          layout="vertical"
          onFinish={handleAssignSubmit}
        >
          <Form.Item
            name="volunteer_id"
            label="选择志愿者"
            rules={[{ required: true, message: '请选择志愿者' }]}
          >
            <Select placeholder="请选择负责照护的志愿者">
              {allVolunteers.map(v => (
                <Option key={v.id} value={v.id}>
                  {v.name} ({v.phone || '无电话'})
                </Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="notes" label="分配备注">
            <textarea style={{
              width: '100%', minHeight: 60, padding: 8,
              border: '1px solid #d9d9d9', borderRadius: 6, resize: 'vertical'
            }} placeholder="可选，填写照护注意事项等" />
          </Form.Item>
          <div style={{ textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setAssignModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">确认分配</Button>
            </Space>
          </div>
        </Form>
      </Modal>

      <Modal
        title="修改活动状态"
        open={statusModalVisible}
        onCancel={() => setStatusModalVisible(false)}
        onOk={handleChangeStatus}
        okText="确认修改"
      >
        <div style={{ marginBottom: 12 }}>当前状态: <Tag color={statusConfig?.color}>{statusConfig?.label}</Tag></div>
        <Radio.Group value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={{ width: '100%' }}>
          <Radio value="upcoming">即将开始</Radio>
          <Radio value="ongoing">进行中</Radio>
          <Radio value="completed">已结束</Radio>
          <Radio value="cancelled">已取消</Radio>
        </Radio.Group>
      </Modal>
    </div>
  );
}

export default ActivityDetail;
