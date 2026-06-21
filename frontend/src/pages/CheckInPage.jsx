import React, { useState, useEffect } from 'react';
import {
  Card, Table, Tag, Button, Select, Space, message, Row, Col, Checkbox, Modal,
  Form, Input, Statistic, Tooltip, Alert, Divider
} from 'antd';
import {
  CheckCircleOutlined, QrcodeOutlined, TeamOutlined, CalendarOutlined,
  SearchOutlined, UserOutlined, ExclamationCircleOutlined
} from '@ant-design/icons';
import { activitiesApi, checkInsApi, registrationsApi } from '../api';
import { ACTIVITY_STATUS, MOBILITY_LEVELS, formatDateTime } from '../utils/constants';

const { Option } = Select;

function CheckInPage() {
  const [activities, setActivities] = useState([]);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [checkedInList, setCheckedInList] = useState([]);
  const [notCheckedInList, setNotCheckedInList] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [allVolunteers, setAllVolunteers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [manualModal, setManualModal] = useState(false);
  const [currentElder, setCurrentElder] = useState(null);
  const [checkForm] = Form.useForm();

  useEffect(() => {
    const fetchInitData = async () => {
      try {
        const [acts, vols] = await Promise.all([
          activitiesApi.list(),
          fetch(`/api/users?role=volunteer`).then(r => r.json())
        ]);
        const availableActs = acts.filter(a => ['upcoming', 'ongoing'].includes(a.status));
        setActivities(availableActs);
        setAllVolunteers(vols);
        if (availableActs.length > 0) {
          handleSelectActivity(availableActs[0].id);
        }
      } catch (error) {
        console.error(error);
      }
    };
    fetchInitData();
  }, []);

  const handleSelectActivity = async (actId) => {
    setLoading(true);
    try {
      const [regs, checks] = await Promise.all([
        activitiesApi.getRegistrations(actId),
        checkInsApi.list({ activity_id: actId })
      ]);
      setSelectedActivity(actId);
      setRegistrations(regs);
      setCheckedInList(checks);
      setNotCheckedInList(regs.filter(r => !r.has_checked_in));
      setSelectedIds([]);
    } catch (error) {
      message.error('加载签到数据失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSingleCheckIn = async (reg, volunteerId) => {
    try {
      const result = await checkInsApi.create({
        registration_id: reg.id,
        volunteer_id: volunteerId || undefined,
        check_in_type: 'manual',
        notes: `由${volunteerId ? '志愿者' : '工作人员'}协助签到`
      });
      message.success(`${reg.elder_name} 签到成功`);
      handleSelectActivity(selectedActivity);
    } catch (error) {
      message.error(error.response?.data?.error || '签到失败');
    }
  };

  const openManualCheckIn = (reg) => {
    setCurrentElder(reg);
    checkForm.setFieldsValue({ volunteer_id: undefined, notes: '' });
    setManualModal(true);
  };

  const handleManualSubmit = async (values) => {
    if (!currentElder) return;
    await handleSingleCheckIn(currentElder, values.volunteer_id);
    setManualModal(false);
  };

  const handleBulkCheckIn = async () => {
    if (selectedIds.length === 0) {
      message.warning('请先选择要签到的老人');
      return;
    }
    Modal.confirm({
      title: '批量签到确认',
      icon: <ExclamationCircleOutlined />,
      content: `确认将选中的 ${selectedIds.length} 位老人批量标记为已签到？`,
      okText: '确认批量签到',
      cancelText: '取消',
      onOk: async () => {
        try {
          const result = await checkInsApi.bulkCreate({
            activity_id: selectedActivity,
            registration_ids: selectedIds,
            check_in_type: 'staff'
          });
          message.success(result.message);
          handleSelectActivity(selectedActivity);
        } catch (error) {
          message.error(error.response?.data?.error || '批量签到失败');
        }
      }
    });
  };

  const selectedActivityData = activities.find(a => a.id === selectedActivity);
  const totalRegistered = registrations.length;
  const totalCheckedIn = checkedInList.length;
  const checkInRate = totalRegistered > 0 ? Math.round((totalCheckedIn / totalRegistered) * 100) : 0;

  const needsColumns = [
    {
      title: '老人',
      key: 'elder',
      width: 160,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>
            {r.elder_name}
            <span style={{ color: '#999', fontSize: 12, marginLeft: 6 }}>{r.elder_age}岁</span>
          </div>
          <div style={{ color: '#888', fontSize: 12 }}>📞 {r.elder_phone || '无'}</div>
        </div>
      )
    },
    {
      title: '行动能力',
      dataIndex: 'mobility_level',
      key: 'mobility',
      width: 120,
      render: (m) => {
        const cfg = MOBILITY_LEVELS[m];
        return <Tag color={cfg?.color}>{cfg?.label || m}</Tag>;
      }
    },
    {
      title: '特殊需求',
      key: 'needs',
      render: (_, r) => {
        const needs = [];
        if (r.needs_wheelchair_seat) needs.push(<Tag key="w" color="orange">轮椅位</Tag>);
        if (r.pickup_service) needs.push(<Tag key="p" color="blue">需接送</Tag>);
        if (r.dietary_restrictions) needs.push(
          <Tooltip key="d" title={r.dietary_restrictions}>
            <Tag color="red">饮食禁忌</Tag>
          </Tooltip>
        );
        if (needs.length === 0) return <span style={{ color: '#999' }}>无</span>;
        return <div className="tag-row">{needs}</div>;
      }
    },
    {
      title: '紧急联系',
      key: 'emergency',
      render: (_, r) => (
        <div>
          {r.emergency_contact ? (
            <>
              <div style={{ fontWeight: 500 }}>{r.emergency_contact}</div>
              <div style={{ color: '#888', fontSize: 12 }}>{r.emergency_phone}</div>
            </>
          ) : <span style={{ color: '#999' }}>未填写</span>}
        </div>
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 130,
      fixed: 'right',
      render: (_, r) => (
        <Button type="primary" size="small" icon={<CheckCircleOutlined />} onClick={() => openManualCheckIn(r)}>
          手动签到
        </Button>
      )
    }
  ];

  const checkedColumns = [
    {
      title: '老人',
      key: 'elder',
      width: 160,
      render: (_, c) => (
        <div>
          <div style={{ fontWeight: 600 }}>{c.elder_name}</div>
          <div style={{ color: '#888', fontSize: 12 }}>📞 {c.elder_phone || '无'}</div>
        </div>
      )
    },
    {
      title: '签到时间',
      dataIndex: 'checked_in_at',
      key: 'time',
      width: 170,
      render: (t) => formatDateTime(t)
    },
    {
      title: '签到方式',
      dataIndex: 'check_in_type',
      key: 'type',
      width: 110,
      render: (t) => {
        const types = { manual: '人工签到', qr: '扫码签到', staff: '工作人员' };
        return <Tag color="blue">{types[t] || t}</Tag>;
      }
    },
    {
      title: '签到志愿者/工作人员',
      key: 'volunteer',
      dataIndex: 'volunteer_name',
      render: (name) => name ? (
        <span style={{ color: '#1677ff' }}><UserOutlined /> {name}</span>
      ) : <span style={{ color: '#999' }}>工作人员</span>
    },
    {
      title: '备注',
      dataIndex: 'notes',
      render: (n) => n || '-'
    }
  ];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title"><CheckCircleOutlined style={{ marginRight: 8 }} />活动签到管理</h1>
          <p className="page-subtitle">对报名参加活动的老人进行签到登记，签到后志愿者可在系统中查看自己负责照护的老人</p>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <CalendarOutlined style={{ marginRight: 6, color: '#1677ff' }} />
          选择签到活动
        </div>
        <Row gutter={16} align="middle">
          <Col xs={24} md={12} lg={8}>
            <Select
              placeholder="请选择活动"
              style={{ width: '100%' }}
              value={selectedActivity}
              onChange={handleSelectActivity}
              showSearch
              optionFilterProp="children"
              size="large"
            >
              {activities.map(a => (
                <Option key={a.id} value={a.id}>
                  {a.title} - {formatDateTime(a.start_time).split(' ')[0]}
                  [{ACTIVITY_STATUS[a.status]?.label}]
                </Option>
              ))}
            </Select>
          </Col>
          {selectedActivityData && (
            <Col xs={24} md={12} lg={16}>
              <Space wrap>
                <Tag color={ACTIVITY_STATUS[selectedActivityData.status]?.color}>
                  {ACTIVITY_STATUS[selectedActivityData.status]?.label}
                </Tag>
                <span style={{ color: '#666' }}>
                  🕐 {formatDateTime(selectedActivityData.start_time)}
                </span>
                <span style={{ color: '#666' }}>
                  📍 {selectedActivityData.location}
                </span>
              </Space>
            </Col>
          )}
        </Row>
      </div>

      {selectedActivityData && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-value">{totalRegistered}</div>
              <div className="stat-label">总报名人数</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ color: '#52c41a' }}>{totalCheckedIn}</div>
              <div className="stat-label">已签到人数</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ color: '#fa8c16' }}>
                {totalRegistered - totalCheckedIn}
              </div>
              <div className="stat-label">待签到人数</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ color: '#722ed1' }}>{checkInRate}%</div>
              <div className="stat-label">当前签到率</div>
            </div>
          </div>

          <div className="card">
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
              flexWrap: 'wrap',
              gap: 12
            }}>
              <div className="card-title" style={{ margin: 0 }}>
                <QrcodeOutlined style={{ marginRight: 6, color: '#fa8c16' }} />
                待签到老人 ({notCheckedInList.length} 人)
              </div>
              <Space>
                <Checkbox
                  checked={notCheckedInList.length > 0 && selectedIds.length === notCheckedInList.length}
                  onChange={(e) => {
                    if (e.target.checked) {
                      setSelectedIds(notCheckedInList.map(r => r.id));
                    } else {
                      setSelectedIds([]);
                    }
                  }}
                >
                  全选
                </Checkbox>
                <Button
                  type="primary"
                  icon={<CheckCircleOutlined />}
                  onClick={handleBulkCheckIn}
                  disabled={selectedIds.length === 0}
                >
                  批量签到 ({selectedIds.length})
                </Button>
              </Space>
            </div>

            {notCheckedInList.length === 0 ? (
              <Alert
                type="success"
                showIcon
                message="✅ 太棒了！所有报名的老人都已签到完成"
                description={totalCheckedIn > 0 ? `当前签到率 ${checkInRate}%` : ''}
              />
            ) : (
              <Table
                columns={[
                  {
                    title: '选择',
                    key: 'select',
                    width: 60,
                    render: (_, r) => (
                      <Checkbox
                        checked={selectedIds.includes(r.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds([...selectedIds, r.id]);
                          } else {
                            setSelectedIds(selectedIds.filter(id => id !== r.id));
                          }
                        }}
                      />
                    )
                  },
                  ...needsColumns
                ]}
                dataSource={notCheckedInList}
                rowKey="id"
                loading={loading}
                pagination={{ pageSize: 8 }}
                scroll={{ x: 800 }}
              />
            )}
          </div>

          <div className="card">
            <div className="card-title">
              <CheckCircleOutlined style={{ marginRight: 6, color: '#52c41a' }} />
              已签到记录 ({totalCheckedIn} 人)
            </div>
            <Table
              columns={checkedColumns}
              dataSource={checkedInList}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 800 }}
            />
          </div>
        </>
      )}

      {!selectedActivity && activities.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <CalendarOutlined style={{ fontSize: 48, color: '#ddd' }} />
            <p style={{ marginTop: 16 }}>暂无即将开始或进行中的活动</p>
            <p style={{ fontSize: 12, color: '#999' }}>签到功能仅对状态为"即将开始"或"进行中"的活动开放</p>
          </div>
        </div>
      )}

      <Modal
        title={currentElder ? `为 ${currentElder.elder_name} 办理签到` : '手动签到'}
        open={manualModal}
        onCancel={() => setManualModal(false)}
        footer={null}
        width={500}
      >
        {currentElder && (
          <div style={{ marginBottom: 20 }}>
            <div style={{
              padding: 16,
              background: currentElder.mobility_level !== 'normal' ? '#fffbe6' : '#f5f7fa',
              borderRadius: 10
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{currentElder.elder_name}</div>
                  <div style={{ color: '#666', fontSize: 13, marginTop: 4 }}>
                    {currentElder.elder_age}岁 · {currentElder.elder_phone || '无电话'}
                  </div>
                </div>
                <Tag color={MOBILITY_LEVELS[currentElder.mobility_level]?.color}>
                  {MOBILITY_LEVELS[currentElder.mobility_level]?.label}
                </Tag>
              </div>
              {(currentElder.needs_wheelchair_seat || currentElder.pickup_service || currentElder.dietary_restrictions) && (
                <Divider style={{ margin: '12px 0' }} />
              )}
              {(currentElder.needs_wheelchair_seat || currentElder.pickup_service || currentElder.dietary_restrictions) && (
                <div className="tag-row">
                  {currentElder.needs_wheelchair_seat && <Tag color="orange">需轮椅位</Tag>}
                  {currentElder.pickup_service && <Tag color="blue">需接送服务</Tag>}
                  {currentElder.dietary_restrictions && <Tag color="red">{currentElder.dietary_restrictions}</Tag>}
                </div>
              )}
              {currentElder.emergency_contact && (
                <div style={{ marginTop: 12, fontSize: 13, color: '#555' }}>
                  <strong>紧急联系人:</strong> {currentElder.emergency_contact} ({currentElder.emergency_phone})
                </div>
              )}
            </div>
          </div>
        )}
        <Form form={checkForm} layout="vertical" onFinish={handleManualSubmit}>
          <Form.Item name="volunteer_id" label="签到志愿者（可选）">
            <Select placeholder="选择协助签到的志愿者，便于后续关联照护记录" allowClear>
              {allVolunteers.map(v => (
                <Option key={v.id} value={v.id}>{v.name} - {v.phone || '无'}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="notes" label="签到备注（可选）">
            <Input.TextArea rows={2} placeholder="如：精神状态良好、由家属陪同到达等" />
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setManualModal(false)}>取消</Button>
              <Button type="primary" htmlType="submit" icon={<CheckCircleOutlined />}>
                确认签到
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export default CheckInPage;
