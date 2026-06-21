import React, { useState, useEffect } from 'react';
import {
  Card, Select, Table, Tag, Space, Row, Col, Avatar, Statistic, Empty, Button,
  Divider, Alert, Tooltip, Badge, Tabs
} from 'antd';
import {
  TeamOutlined, UserOutlined, HeartOutlined, PhoneOutlined,
  EnvironmentOutlined, MedicineBoxOutlined, CheckCircleOutlined,
  ExclamationCircleOutlined, CarOutlined, CalendarOutlined
} from '@ant-design/icons';
import { volunteerAssignmentsApi, activitiesApi, usersApi } from '../api';
import { MOBILITY_LEVELS, ACTIVITY_STATUS, formatDateTime } from '../utils/constants';

const { Option } = Select;
const { TabPane } = Tabs;

function VolunteerElderList() {
  const [volunteers, setVolunteers] = useState([]);
  const [activities, setActivities] = useState([]);
  const [selectedVolunteer, setSelectedVolunteer] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState(undefined);
  const [assignmentData, setAssignmentData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchInitData = async () => {
      try {
        const [vols, acts] = await Promise.all([
          usersApi.list('volunteer'),
          activitiesApi.list()
        ]);
        setVolunteers(vols);
        setActivities(acts.filter(a => ['upcoming', 'ongoing'].includes(a.status))
          .sort((a, b) => new Date(a.start_time) - new Date(b.start_time)));
        if (vols.length > 0) {
          setSelectedVolunteer(vols[0].id);
        }
      } catch (error) {
        console.error(error);
      }
    };
    fetchInitData();
  }, []);

  useEffect(() => {
    if (!selectedVolunteer) return;
    fetchAssignmentData();
  }, [selectedVolunteer, selectedActivity]);

  const fetchAssignmentData = async () => {
    setLoading(true);
    try {
      const data = await volunteerAssignmentsApi.getByVolunteer(selectedVolunteer, selectedActivity);
      setAssignmentData(data);
    } catch (error) {
      console.error('加载志愿者分配数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedVolunteerInfo = volunteers.find(v => v.id === selectedVolunteer);

  const renderElderCard = (item) => (
    <div
      key={item.elder_id}
      className={`elder-card ${item.has_checked_in ? 'checked-in' : ''}`}
    >
      <div className="elder-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Avatar size={44} icon={<UserOutlined />} style={{
            backgroundColor: item.has_checked_in ? '#52c41a' : '#1677ff'
          }} />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="elder-name">{item.elder_name}</span>
              <Tag color={MOBILITY_LEVELS[item.mobility_level]?.color}>
                {MOBILITY_LEVELS[item.mobility_level]?.label || item.mobility_level}
              </Tag>
              {item.has_checked_in && (
                <Badge status="success" text={<span style={{ color: '#52c41a', fontSize: 12 }}>已签到</span>} />
              )}
              {!item.has_checked_in && (
                <Badge status="warning" text={<span style={{ color: '#fa8c16', fontSize: 12 }}>待签到</span>} />
              )}
            </div>
            <div style={{ color: '#666', fontSize: 13, marginTop: 2 }}>
              {item.elder_age}岁 · {item.elder_gender === 'male' ? '男' : item.elder_gender === 'female' ? '女' : ''}
            </div>
          </div>
        </div>
        {item.assignment_type === 'care' && (
          <Tag color="purple" icon={<HeartOutlined />}>照护</Tag>
        )}
      </div>

      <Row gutter={[16, 8]}>
        <Col xs={24} md={12}>
          <div className="info-row">
            <PhoneOutlined style={{ color: '#1677ff' }} />
            <span>{item.elder_phone || '无联系电话'}</span>
          </div>
        </Col>
        <Col xs={24} md={12}>
          <div className="info-row">
            <EnvironmentOutlined style={{ color: '#1677ff' }} />
            <span style={{ fontSize: 13 }}>{item.elder_address || '未登记住址'}</span>
          </div>
        </Col>
      </Row>

      {(item.needs_wheelchair_seat || item.pickup_service || item.dietary_restrictions) && (
        <div className="needs-highlight">
          <div style={{ fontWeight: 600, fontSize: 13, color: '#d48806', marginBottom: 8 }}>
            <ExclamationCircleOutlined /> 特殊需求与注意事项
          </div>
          <Row gutter={[16, 8]}>
            {item.needs_wheelchair_seat && (
              <Col xs={24} sm={12}>
                <div style={{ fontSize: 13 }}>
                  <MedicineBoxOutlined style={{ color: '#fa8c16' }} />
                  <strong style={{ marginLeft: 4 }}>需轮椅位：</strong>请预留无障碍空间
                </div>
              </Col>
            )}
            {item.pickup_service && (
              <Col xs={24} sm={12}>
                <div style={{ fontSize: 13 }}>
                  <CarOutlined style={{ color: '#1677ff' }} />
                  <strong style={{ marginLeft: 4 }}>需接送：</strong>
                  {item.pickup_address || '请提前确认接送地址'}
                </div>
              </Col>
            )}
            {item.dietary_restrictions && (
              <Col xs={24} sm={24}>
                <div style={{ fontSize: 13, color: '#d4380d' }}>
                  🍽️ <strong>饮食禁忌：</strong>{item.dietary_restrictions}
                </div>
              </Col>
            )}
          </Row>
        </div>
      )}

      {(item.emergency_contact || item.elder_notes) && (
        <div style={{ marginTop: 12, padding: 12, background: '#fff0f6', border: '1px solid #ffadd2', borderRadius: 6 }}>
          {item.emergency_contact && (
            <div style={{ fontSize: 13, marginBottom: 6 }}>
              <strong style={{ color: '#c41d7f' }}>紧急联系人：</strong>
              {item.emergency_contact}
              {item.emergency_phone && ` · ${item.emergency_phone}`}
            </div>
          )}
          {item.elder_notes && (
            <div style={{ fontSize: 13, color: '#c41d7f' }}>
              <strong>其他备注：</strong>{item.elder_notes}
            </div>
          )}
        </div>
      )}

      {item.has_checked_in && (
        <div style={{
          marginTop: 12, padding: '8px 12px',
          background: '#f6ffed', border: '1px dashed #b7eb8f',
          borderRadius: 6, fontSize: 12, color: '#389e0d',
          display: 'flex', alignItems: 'center', gap: 6
        }}>
          <CheckCircleOutlined />
          签到时间：{formatDateTime(item.checked_in_at)}
        </div>
      )}

      {item.notes && (
        <div style={{ marginTop: 12, padding: 10, background: '#f0f5ff', borderRadius: 6, fontSize: 13 }}>
          💬 <strong>照护说明：</strong>{item.notes}
        </div>
      )}
    </div>
  );

  const groupedByActivity = {};
  if (assignmentData?.assignments) {
    for (const item of assignmentData.assignments) {
      const actId = item.activity_id;
      if (!groupedByActivity[actId]) {
        groupedByActivity[actId] = {
          activity_id: actId,
          activity_title: item.activity_title,
          activity_type: item.activity_type,
          activity_time: item.activity_time,
          activity_status: item.activity_status,
          activity_location: item.activity_location,
          elders: []
        };
      }
      groupedByActivity[actId].elders.push(item);
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title"><TeamOutlined style={{ marginRight: 8 }} />志愿者照护名单</h1>
          <p className="page-subtitle">
            签到完成后，志愿者可在此查看自己负责照护的老人名单和详细照护信息
          </p>
        </div>
      </div>

      <div className="card">
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={10}>
            <div style={{ fontSize: 14, color: '#555', marginBottom: 6 }}>
              <UserOutlined style={{ color: '#1677ff' }} /> 选择志愿者
            </div>
            <Select
              style={{ width: '100%' }}
              size="large"
              value={selectedVolunteer}
              onChange={setSelectedVolunteer}
              showSearch
              optionFilterProp="children"
              placeholder="请选择志愿者"
            >
              {volunteers.map(v => (
                <Option key={v.id} value={v.id}>
                  {v.name} - {v.phone || '无电话'}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} md={10}>
            <div style={{ fontSize: 14, color: '#555', marginBottom: 6 }}>
              <CalendarOutlined style={{ color: '#1677ff' }} /> 筛选活动（可选）
            </div>
            <Select
              style={{ width: '100%' }}
              size="large"
              allowClear
              value={selectedActivity}
              onChange={setSelectedActivity}
              placeholder="全部活动"
            >
              {activities.map(a => (
                <Option key={a.id} value={a.id}>
                  {a.title} - {formatDateTime(a.start_time).split(' ')[0]}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} md={4}>
            <Button type="primary" block size="large" onClick={fetchAssignmentData} style={{ marginTop: 24 }}>
              查询
            </Button>
          </Col>
        </Row>
      </div>

      {selectedVolunteerInfo && (
        <div className="stat-grid">
          <div className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar size={48} icon={<UserOutlined />} style={{ backgroundColor: '#1677ff' }} />
              <div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>{selectedVolunteerInfo.name}</div>
                <div style={{ color: '#666', fontSize: 13 }}>📞 {selectedVolunteerInfo.phone || '-'}</div>
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{assignmentData?.total_elders || 0}</div>
            <div className="stat-label">分配照护总人数</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#52c41a' }}>
              {assignmentData?.assignments.filter(a => a.has_checked_in).length || 0}
            </div>
            <div className="stat-label">已签到人数</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#fa8c16' }}>
              {assignmentData?.assignments.filter(a =>
                a.needs_wheelchair_seat || a.pickup_service || a.dietary_restrictions
              ).length || 0}
            </div>
            <div className="stat-label">有特殊需求人数</div>
          </div>
        </div>
      )}

      {assignmentData && assignmentData.assignments.length === 0 && (
        <div className="card">
          <Empty
            description={
              <div>
                <p style={{ fontSize: 16, marginBottom: 8 }}>暂无照护分配</p>
                <p style={{ color: '#999', fontSize: 13 }}>
                  {selectedActivity
                    ? '该活动尚未为您分配照护老人'
                    : '暂无分配给您的照护任务，请联系管理员或活动组织者'
                  }
                </p>
              </div>
            }
            style={{ padding: '40px 0' }}
          />
        </div>
      )}

      {assignmentData && assignmentData.assignments.length > 0 && (
        Object.keys(groupedByActivity).length === 1 ? (
          Object.values(groupedByActivity).map(group => (
            <div key={group.activity_id} className="card">
              <div style={{
                padding: 16,
                background: 'linear-gradient(135deg, #e6f4ff 0%, #f0f5ff 100%)',
                borderRadius: 10,
                marginBottom: 20
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
                      {group.activity_title}
                    </div>
                    <Space wrap>
                      <Tag color={ACTIVITY_STATUS[group.activity_status]?.color}>
                        {ACTIVITY_STATUS[group.activity_status]?.label}
                      </Tag>
                      <span style={{ fontSize: 13, color: '#555' }}>
                        <CalendarOutlined /> {formatDateTime(group.activity_time)}
                      </span>
                      <span style={{ fontSize: 13, color: '#555' }}>
                        <EnvironmentOutlined /> {group.activity_location}
                      </span>
                    </Space>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, color: '#666' }}>您负责照护</div>
                    <div style={{ fontSize: 26, fontWeight: 700, color: '#1677ff' }}>
                      {group.elders.length} 位老人
                    </div>
                  </div>
                </div>
              </div>

              <Alert
                type="info"
                showIcon
                message="照护提醒"
                description={
                  <div>
                    请在活动当天提前确认：
                    <ol style={{ margin: '8px 0 0 20px' }}>
                      <li>需接送的老人请提前联系确认时间</li>
                      <li>轮椅使用者请预留无障碍通道</li>
                      <li>有饮食禁忌的老人用餐时请特别留意</li>
                      <li>紧急情况请联系家属或现场工作人员</li>
                    </ol>
                  </div>
                }
                style={{ marginBottom: 20 }}
              />

              {group.elders.map(renderElderCard)}
            </div>
          ))
        ) : (
          <div className="card">
            <div className="card-title">照护任务（按活动分组）</div>
            <Tabs defaultActiveKey={Object.keys(groupedByActivity)[0]}>
              {Object.values(groupedByActivity).map(group => (
                <TabPane
                  tab={
                    <span>
                      {group.activity_title}
                      <Tag color="blue" style={{ marginLeft: 8 }}>{group.elders.length}人</Tag>
                    </span>
                  }
                  key={group.activity_id}
                >
                  <div style={{
                    padding: 12, background: '#f5f7fa', borderRadius: 8,
                    marginBottom: 16, fontSize: 13
                  }}>
                    <CalendarOutlined style={{ marginRight: 6 }} />
                    {formatDateTime(group.activity_time)}
                    <EnvironmentOutlined style={{ marginLeft: 16, marginRight: 6 }} />
                    {group.activity_location}
                    <Tag
                      color={ACTIVITY_STATUS[group.activity_status]?.color}
                      style={{ marginLeft: 16 }}
                    >
                      {ACTIVITY_STATUS[group.activity_status]?.label}
                    </Tag>
                  </div>
                  {group.elders.map(renderElderCard)}
                </TabPane>
              ))}
            </Tabs>
          </div>
        )
      )}
    </div>
  );
}

export default VolunteerElderList;
