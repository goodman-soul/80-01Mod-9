import React, { useState, useEffect } from 'react';
import {
  Card, Table, Tag, Button, Select, Space, Row, Col, Modal, Form, Input,
  Rate, Radio, message, Breadcrumb, Alert, Divider, Drawer, Descriptions,
  Popconfirm, Statistic, Tooltip
} from 'antd';
import {
  FileTextOutlined, EditOutlined, EyeOutlined, CalendarOutlined,
  UserOutlined, TeamOutlined, CheckCircleOutlined, CloseCircleOutlined,
  HeartOutlined, BulbOutlined, SaveOutlined
} from '@ant-design/icons';
import {
  participationRecordsApi, activitiesApi, registrationsApi
} from '../api';
import { ACTIVITY_TYPES, ACTIVITY_STATUS, MOBILITY_LEVELS, formatDateTime } from '../utils/constants';

const { Option } = Select;
const { TextArea } = Input;

function ParticipationRecords() {
  const [records, setRecords] = useState([]);
  const [activities, setActivities] = useState([]);
  const [filterActivity, setFilterActivity] = useState();
  const [filterAttended, setFilterAttended] = useState();
  const [loading, setLoading] = useState(true);
  const [editModal, setEditModal] = useState(false);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [detailDrawer, setDetailDrawer] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [pendingActivity, setPendingActivity] = useState(null);
  const [pendingRegistrations, setPendingRegistrations] = useState([]);
  const [pendingRecords, setPendingRecords] = useState([]);
  const [form] = Form.useForm();
  const [bulkForm] = Form.useForm();
  const [bulkModal, setBulkModal] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterActivity) params.activity_id = filterActivity;
      if (filterAttended !== undefined) params.attended = filterAttended;

      const [recs, acts] = await Promise.all([
        participationRecordsApi.list(params),
        activitiesApi.list()
      ]);
      setRecords(recs);
      setActivities(acts);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [filterActivity, filterAttended]);

  const handleEdit = (record) => {
    setCurrentRecord(record);
    form.setFieldsValue({
      attended: record.attended ? 1 : 0,
      volunteer_id: record.volunteer_id,
      activity_feedback: record.activity_feedback,
      health_notes: record.health_notes,
      service_recommendations: record.service_recommendations,
      satisfaction_level: record.satisfaction_level,
      filled_by: record.filled_by || 9
    });
    setEditModal(true);
  };

  const handleEditSubmit = async (values) => {
    try {
      const result = await participationRecordsApi.update(currentRecord.id, values);
      message.success(result.message);
      setEditModal(false);
      fetchData();
    } catch (error) {
      message.error(error.response?.data?.error || '更新失败');
    }
  };

  const handleViewDetail = async (id) => {
    try {
      const data = await participationRecordsApi.get(id);
      setDetailData(data);
      setDetailDrawer(true);
    } catch (error) {
      message.error('加载详情失败');
    }
  };

  const openBulkFill = async (activityId) => {
    if (!activityId) return;
    try {
      setPendingActivity(activities.find(a => a.id === activityId));
      const [regs, recs] = await Promise.all([
        activitiesApi.getRegistrations(activityId),
        participationRecordsApi.list({ activity_id: activityId })
      ]);
      setPendingRegistrations(regs);
      setPendingRecords(recs);
      bulkForm.setFieldsValue({ filled_by: 9 });
      setBulkModal(true);
    } catch (error) {
      message.error('加载数据失败');
    }
  };

  const handleBulkFill = async (values) => {
    try {
      const result = await participationRecordsApi.autoFill(
        parseInt(filterActivity || pendingActivity?.id),
        values.filled_by
      );
      message.success(result.message);
      setBulkModal(false);
      fetchData();
    } catch (error) {
      message.error(error.response?.data?.error || '批量回填失败');
    }
  };

  const completedActivities = activities.filter(a => a.status === 'completed');

  const columns = [
    {
      title: '活动',
      key: 'activity',
      width: 200,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.activity_title}</div>
          <div style={{ fontSize: 12, color: '#888' }}>{formatDateTime(r.activity_time)}</div>
        </div>
      )
    },
    {
      title: '活动类型',
      dataIndex: 'activity_type',
      key: 'type',
      width: 100,
      render: (t) => {
        const cfg = ACTIVITY_TYPES[t];
        return <Tag color={cfg?.color}>{cfg?.label || t}</Tag>;
      }
    },
    {
      title: '老人',
      key: 'elder',
      width: 140,
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 500 }}>
            <UserOutlined style={{ color: '#1677ff', marginRight: 4 }} />
            {r.elder_name}
          </div>
          <div style={{ fontSize: 12, color: '#888' }}>
            {r.elder_age}岁 · {r.elder_phone}
          </div>
        </div>
      )
    },
    {
      title: '参与情况',
      dataIndex: 'attended',
      key: 'attended',
      width: 90,
      render: (a) => a ? (
        <Tag color="success" icon={<CheckCircleOutlined />}>已参加</Tag>
      ) : (
        <Tag color="default" icon={<CloseCircleOutlined />}>未参加</Tag>
      )
    },
    {
      title: '满意度',
      dataIndex: 'satisfaction_level',
      key: 'satisfaction',
      width: 150,
      render: (s) => s ? (
        <span>
          <Rate disabled value={s} style={{ fontSize: 14 }} />
          <span style={{ marginLeft: 8, color: '#666' }}>{s}.0</span>
        </span>
      ) : <span style={{ color: '#bbb' }}>未评价</span>
    },
    {
      title: '关联志愿者',
      dataIndex: 'volunteer_name',
      key: 'volunteer',
      width: 110,
      render: (v) => v ? (
        <span style={{ color: '#1677ff' }}><TeamOutlined /> {v}</span>
      ) : <span style={{ color: '#999' }}>-</span>
    },
    {
      title: '服务推荐',
      dataIndex: 'service_recommendations',
      key: 'recommendations',
      ellipsis: true,
      render: (t) => t ? (
        <Tooltip title={t}>
          <span><BulbOutlined style={{ color: '#fa8c16' }} /> 有推荐</span>
        </Tooltip>
      ) : <span style={{ color: '#999' }}>无</span>
    },
    {
      title: '回填时间',
      dataIndex: 'filled_at',
      key: 'filled_at',
      width: 160,
      render: (t) => formatDateTime(t)
    },
    {
      title: '操作',
      key: 'actions',
      width: 160,
      fixed: 'right',
      render: (_, r) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleViewDetail(r.id)}>
            详情
          </Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(r)}>
            编辑
          </Button>
        </Space>
      )
    }
  ];

  const totalCount = records.length;
  const attendedCount = records.filter(r => r.attended).length;
  const avgSatisfaction = (() => {
    const rated = records.filter(r => r.satisfaction_level);
    if (rated.length === 0) return 0;
    return Math.round(rated.reduce((s, r) => s + r.satisfaction_level, 0) / rated.length * 10) / 10;
  })();
  const hasRecommendation = records.filter(r => r.service_recommendations).length;

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title"><FileTextOutlined style={{ marginRight: 8 }} />参与记录管理</h1>
          <p className="page-subtitle">
            活动结束后回填老人参与记录，包括出席情况、健康反馈和服务推荐，用于后续个性化服务
          </p>
        </div>
        <Space>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={() => openBulkFill(filterActivity)}
            disabled={!filterActivity}
          >
            {filterActivity ? '批量回填此活动' : '请先选择活动'}
          </Button>
        </Space>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-value">{totalCount}</div>
          <div className="stat-label">总参与记录数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#52c41a' }}>{attendedCount}</div>
          <div className="stat-label">实际出席人次</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#722ed1' }}>{avgSatisfaction || '-'}</div>
          <div className="stat-label">平均满意度（满分5）</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#fa8c16' }}>{hasRecommendation}</div>
          <div className="stat-label">已生成服务推荐</div>
        </div>
      </div>

      <div className="card">
        <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 16 }}>
          <Col xs={24} md={8}>
            <Select
              placeholder="按活动筛选"
              allowClear
              style={{ width: '100%' }}
              showSearch
              optionFilterProp="children"
              value={filterActivity}
              onChange={setFilterActivity}
            >
              {activities.map(a => (
                <Option key={a.id} value={a.id}>
                  {a.title} - {formatDateTime(a.start_time).split(' ')[0]}
                  [{ACTIVITY_STATUS[a.status]?.label}]
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} md={6}>
            <Select
              placeholder="出席情况"
              allowClear
              style={{ width: '100%' }}
              value={filterAttended}
              onChange={setFilterAttended}
            >
              <Option value={1}>已参加</Option>
              <Option value={0}>未参加</Option>
            </Select>
          </Col>
        </Row>

        <Table
          columns={columns}
          dataSource={records}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          scroll={{ x: 1200 }}
        />
      </div>

      {completedActivities.length > 0 && !filterActivity && (
        <Alert
          type="info"
          showIcon
          message="待回填活动提示"
          description={
            <div>
              以下活动已结束但尚未全部回填记录，建议尽快完成：
              <ul style={{ margin: '8px 0 0 20px' }}>
                {completedActivities.map(a => {
                  const filled = records.filter(r => r.activity_id === a.id).length;
                  return (
                    <li key={a.id} style={{ marginBottom: 4 }}>
                      <a onClick={() => setFilterActivity(a.id)} style={{ cursor: 'pointer' }}>
                        {a.title}
                      </a>
                      （已填 {filled} 条，共 {a.registered_count || 0} 人报名）
                    </li>
                  );
                })}
              </ul>
            </div>
          }
          style={{ marginBottom: 20 }}
        />
      )}

      <Modal
        title="编辑参与记录"
        open={editModal}
        onCancel={() => setEditModal(false)}
        footer={null}
        width={600}
        destroyOnClose
      >
        {currentRecord && (
          <div style={{
            padding: 12, background: '#f5f7fa', borderRadius: 8,
            marginBottom: 16
          }}>
            <Row gutter={[16, 8]}>
              <Col xs={24} md={12}>
                <div style={{ fontSize: 13, color: '#666' }}>活动</div>
                <div style={{ fontWeight: 600 }}>{currentRecord.activity_title}</div>
              </Col>
              <Col xs={24} md={12}>
                <div style={{ fontSize: 13, color: '#666' }}>老人</div>
                <div style={{ fontWeight: 600 }}>
                  {currentRecord.elder_name} · {currentRecord.elder_age}岁
                </div>
              </Col>
            </Row>
          </div>
        )}
        <Form form={form} layout="vertical" onFinish={handleEditSubmit}>
          <Form.Item name="attended" label="是否参加活动" rules={[{ required: true }]}>
            <Radio.Group>
              <Radio value={1}>已参加</Radio>
              <Radio value={0}>未参加</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item noStyle shouldUpdate={(p, c) => p.attended !== c.attended}>
            {({ getFieldValue }) => getFieldValue('attended') === 1 && (
              <>
                <Form.Item name="volunteer_id" label="负责志愿者">
                  <Select placeholder="选择负责照护的志愿者" allowClear showSearch>
                    {activities.filter(a => a.id === currentRecord?.activity_id).length > 0 && (
                      <Option value={currentRecord?.volunteer_id}>{currentRecord?.volunteer_name}</Option>
                    )}
                  </Select>
                </Form.Item>

                <Form.Item name="satisfaction_level" label="活动满意度">
                  <Rate />
                </Form.Item>

                <Form.Item name="activity_feedback" label="活动反馈">
                  <TextArea rows={2} placeholder="老人对活动内容、组织安排的反馈" />
                </Form.Item>

                <Form.Item name="health_notes" label="健康状况备注">
                  <TextArea rows={2} placeholder="活动当天老人的精神状态、身体状况等健康记录" />
                </Form.Item>
              </>
            )}
          </Form.Item>

          <Form.Item
            name="service_recommendations"
            label={<span><HeartOutlined style={{ color: '#eb2f96' }} /> 后续服务推荐（重要）</span>}
            extra="基于本次活动参与情况，推荐后续适合该老人的服务项目"
          >
            <TextArea
              rows={3}
              placeholder="如：建议参加下周的血压监测义诊；推荐参与手工活动锻炼动手能力等"
            />
          </Form.Item>

          <Form.Item name="filled_by" label="回填人" hidden>
            <Input />
          </Form.Item>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setEditModal(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存修改</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title="参与记录详情"
        placement="right"
        width={520}
        onClose={() => setDetailDrawer(false)}
        open={detailDrawer}
      >
        {detailData && (
          <>
            <div style={{
              padding: 16,
              background: 'linear-gradient(135deg, #e6f4ff, #f9f0ff)',
              borderRadius: 12,
              marginBottom: 20
            }}>
              <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>
                {detailData.activity_title}
              </div>
              <Row gutter={[16, 8]}>
                <Col xs={12}>
                  <Tag color={ACTIVITY_TYPES[detailData.activity_type]?.color}>
                    {ACTIVITY_TYPES[detailData.activity_type]?.label}
                  </Tag>
                </Col>
                <Col xs={12} style={{ textAlign: 'right' }}>
                  {detailData.attended ? (
                    <Tag color="success" icon={<CheckCircleOutlined />}>已参加</Tag>
                  ) : (
                    <Tag color="default" icon={<CloseCircleOutlined />}>未参加</Tag>
                  )}
                </Col>
              </Row>
            </div>

            <Divider orientation="left" style={{ margin: '0 0 16px 0' }}>
              老人信息
            </Divider>
            <Descriptions column={1} size="small" style={{ marginBottom: 20 }}>
              <Descriptions.Item label="姓名">{detailData.elder_name}</Descriptions.Item>
              <Descriptions.Item label="年龄/性别">
                {detailData.elder_age || '-'} 岁 /
                {detailData.elder_gender === 'male' ? '男' :
                 detailData.elder_gender === 'female' ? '女' : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="联系电话">{detailData.elder_phone || '-'}</Descriptions.Item>
              <Descriptions.Item label="住址">{detailData.elder_address || '-'}</Descriptions.Item>
              <Descriptions.Item label="行动能力">
                {detailData.mobility_level ? (
                  <Tag color={MOBILITY_LEVELS[detailData.mobility_level]?.color}>
                    {MOBILITY_LEVELS[detailData.mobility_level]?.label}
                  </Tag>
                ) : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="饮食禁忌">
                {detailData.dietary_restrictions || '无'}
              </Descriptions.Item>
            </Descriptions>

            <Divider orientation="left" style={{ margin: '0 0 16px 0' }}>
              参与记录
            </Divider>
            <Descriptions column={1} size="small" style={{ marginBottom: 20 }}>
              <Descriptions.Item label="负责志愿者">{detailData.volunteer_name || '未指定'}</Descriptions.Item>
              <Descriptions.Item label="满意度">
                {detailData.satisfaction_level ? (
                  <span>
                    <Rate disabled value={detailData.satisfaction_level} style={{ fontSize: 14 }} />
                    <span style={{ marginLeft: 8 }}>{detailData.satisfaction_level}.0 / 5.0</span>
                  </span>
                ) : '未评价'}
              </Descriptions.Item>
              <Descriptions.Item label="活动反馈">
                {detailData.activity_feedback || '无'}
              </Descriptions.Item>
              <Descriptions.Item label="健康备注">
                {detailData.health_notes || '无'}
              </Descriptions.Item>
            </Descriptions>

            {detailData.service_recommendations && (
              <>
                <Divider orientation="left" style={{ margin: '0 0 16px 0' }}>
                  <HeartOutlined style={{ color: '#eb2f96' }} /> 后续服务推荐
                </Divider>
                <div style={{
                  padding: 16, background: '#fff0f6',
                  border: '1px solid #ffadd2', borderRadius: 8
                }}>
                  {detailData.service_recommendations}
                </div>
              </>
            )}

            <Divider style={{ margin: '20px 0 16px 0' }} />
            <div style={{ color: '#999', fontSize: 12 }}>
              回填时间：{formatDateTime(detailData.filled_at)}
              {detailData.filled_by_name && ` · 回填人：${detailData.filled_by_name}`}
            </div>
          </>
        )}
      </Drawer>

      <Modal
        title="批量回填参与记录"
        open={bulkModal}
        onCancel={() => setBulkModal(false)}
        onOk={() => bulkForm.submit()}
        okText="确认批量回填"
        width={600}
        destroyOnClose
      >
        {pendingActivity && (
          <>
            <Alert
              type="info"
              showIcon
              message={`将为活动【${pendingActivity.title}】的所有报名老人自动创建参与记录`}
              description="已签到的老人默认为'已参加'，未签到的默认为'未参加'。已存在记录的老人将被跳过。"
              style={{ marginBottom: 16 }}
            />
            <div className="stat-grid" style={{ marginBottom: 16 }}>
              <div className="stat-card" style={{ padding: 14 }}>
                <div className="stat-value" style={{ fontSize: 22 }}>{pendingRegistrations.length}</div>
                <div className="stat-label">报名总数</div>
              </div>
              <div className="stat-card" style={{ padding: 14 }}>
                <div className="stat-value" style={{ fontSize: 22, color: '#52c41a' }}>
                  {pendingRegistrations.filter(r => r.has_checked_in).length}
                </div>
                <div className="stat-label">已签到(出席)</div>
              </div>
              <div className="stat-card" style={{ padding: 14 }}>
                <div className="stat-value" style={{ fontSize: 22, color: '#fa8c16' }}>
                  {pendingRegistrations.length - pendingRegistrations.filter(r => r.has_checked_in).length}
                </div>
                <div className="stat-label">未签到(缺席)</div>
              </div>
              <div className="stat-card" style={{ padding: 14 }}>
                <div className="stat-value" style={{ fontSize: 22, color: '#722ed1' }}>
                  {pendingRecords.length}
                </div>
                <div className="stat-label">已有记录</div>
              </div>
            </div>
            <Form form={bulkForm} layout="vertical">
              <Form.Item
                name="filled_by"
                label="回填人ID"
                initialValue={9}
                hidden
              >
                <Input />
              </Form.Item>
            </Form>
            <div style={{ color: '#999', fontSize: 12, marginTop: 8 }}>
              💡 提示：批量回填后，您仍可在表格中逐条编辑每条记录，补充满意度、服务推荐等详细信息
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}

export default ParticipationRecords;
