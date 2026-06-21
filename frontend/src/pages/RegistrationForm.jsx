import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  Card, Form, Select, Input, Checkbox, Button, Space, Breadcrumb, message, Row, Col,
  Radio, Alert, Tag
} from 'antd';
import { ArrowLeftOutlined, UserOutlined, CalendarOutlined, EnvironmentOutlined } from '@ant-design/icons';
import { activitiesApi, registrationsApi } from '../api';
import { ACTIVITY_TYPES, formatDateTime } from '../utils/constants';

const { Option } = Select;
const { TextArea } = Input;

function RegistrationForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activity, setActivity] = useState(null);
  const [elders, setElders] = useState([]);
  const [existingElders, setExistingElders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [act, regs, elderList] = await Promise.all([
        activitiesApi.get(id),
        activitiesApi.getRegistrations(id),
        fetch(`/api/users?role=elder`).then(r => r.json())
      ]);
      setActivity(act);
      setExistingElders(regs.map(r => r.elder_id));
      setElders(elderList);
    } catch (error) {
      console.error('加载数据失败:', error);
      message.error('加载数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const handleSubmit = async (values) => {
    setSubmitting(true);
    try {
      const result = await registrationsApi.create({
        activity_id: parseInt(id),
        elder_id: values.elder_id,
        mobility_level: values.mobility_level,
        needs_wheelchair_seat: values.needs_wheelchair_seat ? 1 : 0,
        dietary_restrictions: values.dietary_restrictions,
        pickup_service: values.pickup_service ? 1 : 0,
        pickup_address: values.pickup_address,
        emergency_contact: values.emergency_contact,
        emergency_phone: values.emergency_phone,
        additional_notes: values.additional_notes
      });
      message.success(result.message);
      navigate(`/activities/${id}`);
    } catch (error) {
      message.error(error.response?.data?.error || '报名失败');
    } finally {
      setSubmitting(false);
    }
  };

  const mobilityOptions = [
    { value: 'normal', label: '行动自如 - 无需协助', color: 'green' },
    { value: 'assisted', label: '需辅助行走 - 需要拐杖/搀扶', color: 'gold' },
    { value: 'wheelchair', label: '轮椅出行 - 需要使用轮椅', color: 'orange' },
    { value: 'bedridden', label: '卧床不起 - 需上门服务（如适用）', color: 'red' }
  ];

  if (loading || !activity) {
    return <div style={{ padding: 40, textAlign: 'center' }}>加载中...</div>;
  }

  const availableElders = elders.filter(e => !existingElders.includes(e.id));
  const typeConfig = ACTIVITY_TYPES[activity.type];
  const isFull = activity.max_participants && activity.registered_count >= activity.max_participants;

  return (
    <div className="page-container">
      <div className="breadcrumb-nav">
        <Breadcrumb items={[
          { title: <Link to="/activities">活动列表</Link> },
          { title: <Link to={`/activities/${id}`}>{activity.title}</Link> },
          { title: '活动报名' }
        ]} />
      </div>

      <div className="page-header">
        <div>
          <Link to={`/activities/${id}`}>
            <Button icon={<ArrowLeftOutlined />}>返回活动详情</Button>
          </Link>
          <h1 className="page-title" style={{ marginTop: 12 }}>活动报名登记</h1>
          <p className="page-subtitle">请登记老人的详细信息和特殊需求，以便活动当天提供更好的照护服务</p>
        </div>
      </div>

      {isFull && (
        <Alert
          type="warning"
          message="活动报名名额已满"
          showIcon
          style={{ marginBottom: 20 }}
        />
      )}

      <div className="card">
        <div style={{
          padding: 20,
          background: 'linear-gradient(135deg, #e6f4ff 0%, #f0f5ff 100%)',
          borderRadius: 12,
          marginBottom: 24
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div style={{
              width: 64, height: 64, borderRadius: 16,
              background: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 32
            }}>
              🎉
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: '#1a1a1a' }}>{activity.title}</div>
              <Space style={{ marginTop: 8 }} wrap>
                <Tag color={typeConfig?.color}>{typeConfig?.label}</Tag>
                <span style={{ color: '#555' }}><CalendarOutlined /> {formatDateTime(activity.start_time)}</span>
                <span style={{ color: '#555' }}><EnvironmentOutlined /> {activity.location}</span>
              </Space>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, color: '#666' }}>报名进度</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: '#1677ff' }}>
                {activity.registered_count || 0}
                {activity.max_participants ? ` / ${activity.max_participants}` : ''}
              </div>
            </div>
          </div>
        </div>

        {availableElders.length === 0 ? (
          <Alert
            type="info"
            message="所有社区老人都已报名此活动"
            description="暂无更多老人可报名"
            showIcon
          />
        ) : (
          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            style={{ maxWidth: 900 }}
          >
            <div className="card-title">
              <UserOutlined style={{ color: '#1677ff', marginRight: 6 }} />
              基本信息
            </div>

            <Form.Item
              name="elder_id"
              label="选择报名老人"
              rules={[{ required: true, message: '请选择报名的老人' }]}
            >
              <Select placeholder="请选择老人" showSearch optionFilterProp="children">
                {availableElders.map(elder => (
                  <Option key={elder.id} value={elder.id}>
                    {elder.name} - {elder.age || '-'}岁
                    {elder.phone ? ` (${elder.phone})` : ''}
                    {elder.address ? ` · ${elder.address}` : ''}
                  </Option>
                ))}
              </Select>
            </Form.Item>

            <div className="section-divider"></div>

            <div className="card-title">
              🚶‍♂️ 行动能力评估（重要）
            </div>
            <p style={{ color: '#666', fontSize: 13, marginTop: -8, marginBottom: 16 }}>
              请根据老人的实际行动能力选择，这将影响活动当天的安排和志愿者分配
            </p>

            <Form.Item
              name="mobility_level"
              rules={[{ required: true, message: '请选择行动能力等级' }]}
            >
              <Radio.Group style={{ width: '100%' }}>
                <Row gutter={[12, 12]}>
                  {mobilityOptions.map(opt => (
                    <Col xs={24} md={12} key={opt.value}>
                      <Radio value={opt.value} style={{
                        width: '100%', padding: '14px 16px',
                        border: `1px solid #e8e8e8`, borderRadius: 10,
                        margin: 0, display: 'block',
                        height: '100%'
                      }}>
                        <div style={{ fontWeight: 500 }}>
                          <Tag color={opt.color}>{opt.label.split(' - ')[0]}</Tag>
                        </div>
                        <div style={{ color: '#666', fontSize: 13, marginTop: 4, paddingLeft: 22 }}>
                          {opt.label.split(' - ')[1]}
                        </div>
                      </Radio>
                    </Col>
                  ))}
                </Row>
              </Radio.Group>
            </Form.Item>

            <Form.Item
              name="needs_wheelchair_seat"
              valuePropName="checked"
            >
              <Checkbox style={{ fontSize: 14 }}>
                需要预留轮椅位空间（如轮椅使用者或行动困难需就近就坐）
              </Checkbox>
            </Form.Item>

            <div className="section-divider"></div>

            <div className="card-title">
              🍽️ 饮食禁忌与健康信息
            </div>

            <Form.Item name="dietary_restrictions" label="饮食禁忌/特殊饮食习惯">
              <Select
                mode="tags"
                placeholder="可选择或输入，如：糖尿病饮食、低盐低脂、素食、海鲜过敏等"
                tokenSeparators={[',', '，', '、']}
              >
                <Option value="糖尿病饮食">糖尿病饮食</Option>
                <Option value="低盐低脂">低盐低脂</Option>
                <Option value="高血压饮食">高血压饮食</Option>
                <Option value="素食">素食</Option>
                <Option value="海鲜过敏">海鲜过敏</Option>
                <Option value="坚果过敏">坚果过敏</Option>
                <Option value="流质饮食">流质饮食</Option>
                <Option value="低糖饮食">低糖饮食</Option>
              </Select>
            </Form.Item>

            <div className="section-divider"></div>

            <div className="card-title">
              🚗 接送服务需求
            </div>

            <Form.Item name="pickup_service" valuePropName="checked">
              <Checkbox style={{ fontSize: 14 }}>
                需要提供上门接送服务
              </Checkbox>
            </Form.Item>

            <Form.Item noStyle shouldUpdate={(prev, curr) => prev.pickup_service !== curr.pickup_service}>
              {({ getFieldValue }) => getFieldValue('pickup_service') ? (
                <Form.Item
                  name="pickup_address"
                  label="接送地址"
                  rules={[{ required: true, message: '请填写接送地址' }]}
                  extra="请填写详细的门牌号，便于志愿者上门接送"
                >
                  <TextArea rows={2} placeholder="例：阳光社区3栋2单元502室" />
                </Form.Item>
              ) : null}
            </Form.Item>

            <div className="section-divider"></div>

            <div className="card-title">
              📞 紧急联系信息
            </div>

            <Row gutter={16}>
              <Col xs={24} md={12}>
                <Form.Item name="emergency_contact" label="紧急联系人姓名">
                  <Input placeholder="请填写家属/监护人姓名" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="emergency_phone" label="紧急联系电话">
                  <Input placeholder="请填写联系电话" />
                </Form.Item>
              </Col>
            </Row>

            <div className="section-divider"></div>

            <Form.Item name="additional_notes" label="其他注意事项/补充说明">
              <TextArea
                rows={3}
                placeholder="请填写其他需要志愿者注意的信息，如听力不好、需定时服药、有老年痴呆倾向等"
              />
            </Form.Item>

            <div style={{
              padding: 20,
              background: '#f6ffed',
              border: '1px solid #b7eb8f',
              borderRadius: 10,
              marginTop: 24,
              marginBottom: 24
            }}>
              <div style={{ fontWeight: 600, color: '#389e0d', marginBottom: 8 }}>
                ⚠️ 信息确认
              </div>
              <div style={{ color: '#555', fontSize: 13, lineHeight: 1.8 }}>
                以上信息将用于：<br />
                1. 活动前评估老人参与活动的适配性<br />
                2. 活动当天合理分配照护志愿者<br />
                3. 针对特殊需求提供个性化服务<br />
                4. 紧急情况下联系家属
              </div>
            </div>

            <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
              <Space size="large">
                <Link to={`/activities/${id}`}>
                  <Button size="large">取消报名</Button>
                </Link>
                <Button
                  type="primary"
                  size="large"
                  htmlType="submit"
                  loading={submitting}
                  disabled={isFull}
                >
                  确认提交报名
                </Button>
              </Space>
            </Form.Item>
          </Form>
        )}
      </div>
    </div>
  );
}

export default RegistrationForm;
