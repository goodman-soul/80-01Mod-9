import React, { useState, useEffect } from 'react';
import {
  Card, Select, Row, Col, Avatar, Tag, Progress, Button, Table, Empty,
  Divider, Rate, Alert, Tabs, Space, List, Statistic
} from 'antd';
import {
  HeartOutlined, UserOutlined, BulbOutlined, StarOutlined,
  CalendarOutlined, TeamOutlined, ThunderboltOutlined,
  MedicineBoxOutlined, SmileOutlined, SafetyCertificateOutlined
} from '@ant-design/icons';
import { participationRecordsApi, usersApi } from '../api';
import { ACTIVITY_TYPES, formatDate, formatDateTime } from '../utils/constants';

const { Option } = Select;
const { TabPane } = Tabs;

function ElderRecommendations() {
  const [elders, setElders] = useState([]);
  const [selectedElder, setSelectedElder] = useState(null);
  const [recommendationData, setRecommendationData] = useState(null);
  const [historyData, setHistoryData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [allData, setAllData] = useState([]);

  useEffect(() => {
    const fetchElders = async () => {
      try {
        const data = await usersApi.list('elder');
        setElders(data);
        if (data.length > 0) {
          setSelectedElder(data[0].id);
        }
      } catch (error) {
        console.error(error);
      }
    };
    fetchElders();
  }, []);

  useEffect(() => {
    if (!selectedElder) return;
    fetchData();
  }, [selectedElder]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [rec, hist] = await Promise.all([
        participationRecordsApi.getRecommendations(selectedElder),
        usersApi.getParticipationHistory(selectedElder)
      ]);
      setRecommendationData(rec);
      setHistoryData(hist);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const selectedElderInfo = elders.find(e => e.id === selectedElder);

  const activityColumns = [
    {
      title: '活动名称',
      dataIndex: 'activity_title',
      key: 'title',
      render: (t) => <span style={{ fontWeight: 500 }}>{t}</span>
    },
    {
      title: '类型',
      dataIndex: 'activity_type',
      key: 'type',
      width: 100,
      render: (t) => {
        const cfg = ACTIVITY_TYPES[t];
        return <Tag color={cfg?.color}>{cfg?.label || t}</Tag>;
      }
    },
    {
      title: '活动时间',
      dataIndex: 'activity_time',
      key: 'time',
      width: 120,
      render: (t) => formatDate(t)
    },
    {
      title: '出席情况',
      dataIndex: 'attended',
      key: 'attended',
      width: 90,
      render: (a) => a ? (
        <Tag color="success">已参加</Tag>
      ) : <Tag color="default">未参加</Tag>
    },
    {
      title: '满意度',
      dataIndex: 'satisfaction_level',
      key: 'satis',
      width: 150,
      render: (s) => s ? (
        <span>
          <Rate disabled value={s} style={{ fontSize: 13 }} />
        </span>
      ) : <span style={{ color: '#999' }}>未评价</span>
    }
  ];

  const getActivityIcon = (type) => {
    switch (type) {
      case 'health_lecture': return <MedicineBoxOutlined />;
      case 'haircut': return <SmileOutlined />;
      case 'festival_meal': return <HeartOutlined />;
      default: return <StarOutlined />;
    }
  };

  const recommendationItems = recommendationData?.activity_preferences || [];
  const serviceRecs = recommendationData?.service_recommendations || [];
  const history = historyData?.history || [];

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title"><HeartOutlined style={{ marginRight: 8 }} />个性化服务推荐</h1>
          <p className="page-subtitle">
            基于老人的活动参与记录和历史反馈数据，智能推荐最适合的后续服务
          </p>
        </div>
      </div>

      <div className="card">
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} md={10}>
            <div style={{ fontSize: 14, color: '#555', marginBottom: 6 }}>
              <UserOutlined style={{ color: '#1677ff' }} /> 选择老人
            </div>
            <Select
              style={{ width: '100%' }}
              size="large"
              showSearch
              optionFilterProp="children"
              value={selectedElder}
              onChange={setSelectedElder}
              placeholder="请选择老人查看推荐服务"
            >
              {elders.map(e => (
                <Option key={e.id} value={e.id}>
                  {e.name} - {e.age || '-'}岁 {e.phone ? `(${e.phone})` : ''}
                </Option>
              ))}
            </Select>
          </Col>
        </Row>
      </div>

      {selectedElderInfo && (
        <>
          <div className="card">
            <Row gutter={[24, 16]}>
              <Col xs={24} md={8} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <Avatar size={72} icon={<UserOutlined />} style={{ backgroundColor: '#1677ff' }} />
                <div>
                  <div style={{ fontSize: 22, fontWeight: 700 }}>
                    {selectedElderInfo.name}
                  </div>
                  <div style={{ color: '#666', marginTop: 4 }}>
                    {selectedElderInfo.age || '-'} 岁 ·
                    {selectedElderInfo.gender === 'male' ? ' 男' :
                     selectedElderInfo.gender === 'female' ? ' 女' : ''}
                  </div>
                  <div style={{ color: '#888', fontSize: 13, marginTop: 2 }}>
                    📞 {selectedElderInfo.phone || '无电话'} · 📍 {selectedElderInfo.address || '未登记'}
                  </div>
                </div>
              </Col>
              <Col xs={24} md={16}>
                <div className="stat-grid" style={{ marginBottom: 0 }}>
                  <div className="stat-card" style={{ padding: 16 }}>
                    <div className="stat-value" style={{ fontSize: 24 }}>{history.length}</div>
                    <div className="stat-label">总参与活动数</div>
                  </div>
                  <div className="stat-card" style={{ padding: 16 }}>
                    <div className="stat-value" style={{ fontSize: 24, color: '#52c41a' }}>
                      {history.filter(h => h.attended).length}
                    </div>
                    <div className="stat-label">实际出席次数</div>
                  </div>
                  <div className="stat-card" style={{ padding: 16 }}>
                    <div className="stat-value" style={{ fontSize: 24, color: '#722ed1' }}>
                      {(() => {
                        const rated = history.filter(h => h.satisfaction_level);
                        if (rated.length === 0) return '-';
                        return (Math.round(rated.reduce((s, h) => s + h.satisfaction_level, 0) / rated.length * 10) / 10).toString();
                      })()}
                    </div>
                    <div className="stat-label">平均满意度</div>
                  </div>
                </div>
              </Col>
            </Row>
          </div>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <div className="card">
                <div className="card-title">
                  <StarOutlined style={{ color: '#fa8c16', marginRight: 6 }} />
                  活动偏好分析
                </div>
                {recommendationItems.length === 0 ? (
                  <div style={{ padding: 30, textAlign: 'center' }}>
                    <BulbOutlined style={{ fontSize: 40, color: '#ddd' }} />
                    <p style={{ marginTop: 12, color: '#999' }}>
                      参与活动次数较少，暂无偏好分析数据
                    </p>
                    <p style={{ fontSize: 12, color: '#bbb' }}>
                      建议参加更多活动以获得个性化推荐
                    </p>
                  </div>
                ) : (
                  <>
                    <Alert
                      type="info"
                      showIcon
                      message="基于历史活动数据分析"
                      description="以下为老人参与频率较高且满意度较好的活动类型，建议优先推荐同类型活动"
                      style={{ marginBottom: 16 }}
                    />
                    {recommendationItems.map((item, idx) => (
                      <div key={idx} style={{
                        padding: 16,
                        border: '1px solid #e8e8e8',
                        borderRadius: 10,
                        marginBottom: 12,
                        background: idx === 0 ? '#fffbe6' : 'white'
                      }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 12
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{
                              width: 40, height: 40, borderRadius: 10,
                              background: idx === 0 ? '#ffc53d' : '#1677ff',
                              color: 'white', display: 'flex',
                              alignItems: 'center', justifyContent: 'center',
                              fontSize: 20
                            }}>
                              {idx === 0 ? (
                                <ThunderboltOutlined />
                              ) : (
                                <span>{idx + 1}</span>
                              )}
                            </div>
                            <div>
                              <div style={{ fontSize: 16, fontWeight: 600 }}>
                                {getActivityIcon(item.type)} {item.type_label}
                              </div>
                              {idx === 0 && (
                                <Tag color="orange" style={{ marginTop: 4 }}>最推荐</Tag>
                              )}
                            </div>
                          </div>
                          <Tag color={item.recommendation_level === '强烈推荐' ? 'red' :
                                     item.recommendation_level === '推荐' ? 'blue' : 'default'}>
                            {item.recommendation_level}
                          </Tag>
                        </div>
                        <Row gutter={[16, 8]}>
                          <Col xs={12}>
                            <div style={{ fontSize: 12, color: '#888' }}>参与次数</div>
                            <div style={{ fontSize: 18, fontWeight: 600 }}>{item.participation_count} 次</div>
                          </Col>
                          <Col xs={12}>
                            <div style={{ fontSize: 12, color: '#888' }}>平均满意度</div>
                            <div style={{ fontSize: 18, fontWeight: 600, color: '#fa8c16' }}>
                              {item.avg_satisfaction ? `${item.avg_satisfaction} 分` : '暂无'}
                            </div>
                          </Col>
                        </Row>
                        <Progress
                          percent={Math.min(100, (item.participation_count / 5) * 100)}
                          showInfo={false}
                          strokeColor={idx === 0 ? '#faad14' : '#1677ff'}
                          style={{ marginTop: 8 }}
                        />
                      </div>
                    ))}
                  </>
                )}
              </div>
            </Col>

            <Col xs={24} lg={12}>
              <div className="card">
                <div className="card-title">
                  <BulbOutlined style={{ color: '#722ed1', marginRight: 6 }} />
                  个性化服务推荐
                </div>
                {serviceRecs.length === 0 ? (
                  <div style={{ padding: 30, textAlign: 'center' }}>
                    <SafetyCertificateOutlined style={{ fontSize: 40, color: '#ddd' }} />
                    <p style={{ marginTop: 12, color: '#999' }}>
                      暂无服务推荐
                    </p>
                    <p style={{ fontSize: 12, color: '#bbb' }}>
                      参与记录回填时填写服务推荐后将在此显示
                    </p>
                  </div>
                ) : (
                  <>
                    <Alert
                      type="success"
                      showIcon
                      message="根据历次活动反馈生成"
                      description="以下为活动工作人员/志愿者根据实际参与情况给出的服务建议"
                      style={{ marginBottom: 16 }}
                    />
                    <List
                      dataSource={serviceRecs}
                      renderItem={(item, idx) => (
                        <List.Item key={idx} style={{ padding: '12px 0' }}>
                          <List.Item.Meta
                            avatar={
                              <Avatar style={{
                                backgroundColor: ['#1677ff', '#52c41a', '#722ed1', '#fa8c16', '#eb2f96'][idx % 5],
                                verticalAlign: 'middle'
                              }} icon={<BulbOutlined />} />
                            }
                            title={
                              <Space>
                                <span style={{ fontWeight: 600 }}>{item.activity_title}</span>
                                <Tag style={{ margin: 0 }}>{formatDate(item.activity_time)}</Tag>
                              </Space>
                            }
                            description={
                              <div style={{ padding: 12, background: '#f6ffed', borderRadius: 6, marginTop: 8 }}>
                                {item.recommendation}
                              </div>
                            }
                          />
                        </List.Item>
                      )}
                    />
                  </>
                )}
              </div>

              <div className="card" style={{ marginTop: 16 }}>
                <div className="card-title">
                  <CalendarOutlined style={{ color: '#1677ff', marginRight: 6 }} />
                  参与摘要
                </div>
                {recommendationData?.participation_summary?.length > 0 ? (
                  <div>
                    {recommendationData.participation_summary.map((s, i) => (
                      <div key={i} style={{
                        padding: '10px 14px',
                        background: i === 0 ? '#e6f4ff' : '#f5f7fa',
                        borderRadius: 8,
                        marginBottom: 8,
                        fontSize: 14,
                        color: '#333'
                      }}>
                        {i === 0 && <TeamOutlined style={{ color: '#1677ff', marginRight: 6 }} />}
                        {i === 1 && <StarOutlined style={{ color: '#fa8c16', marginRight: 6 }} />}
                        {s}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ color: '#999', textAlign: 'center', padding: 20 }}>
                    暂无参与数据
                  </div>
                )}
              </div>
            </Col>
          </Row>

          <div className="card">
            <Tabs defaultActiveKey="all">
              <TabPane tab="全部历史记录" key="all">
                <Table
                  columns={activityColumns}
                  dataSource={history}
                  rowKey="id"
                  pagination={{ pageSize: 8 }}
                  scroll={{ x: 700 }}
                />
              </TabPane>
              <TabPane tab={`已参加 (${history.filter(h => h.attended).length})`} key="attended">
                <Table
                  columns={activityColumns}
                  dataSource={history.filter(h => h.attended)}
                  rowKey="id"
                  pagination={{ pageSize: 8 }}
                  scroll={{ x: 700 }}
                />
              </TabPane>
              <TabPane tab={`有服务推荐 (${serviceRecs.length})`} key="recommended">
                {serviceRecs.length === 0 ? (
                  <Empty description="暂无服务推荐记录" />
                ) : (
                  <List
                    dataSource={serviceRecs}
                    renderItem={(item, idx) => (
                      <List.Item style={{ padding: 16 }}>
                        <List.Item.Meta
                          avatar={<Tag color="purple">推荐 {idx + 1}</Tag>}
                          title={item.activity_title}
                          description={
                            <div>
                              <div style={{ color: '#888', fontSize: 12, marginBottom: 6 }}>
                                {formatDateTime(item.activity_time)}
                              </div>
                              <div style={{ padding: 12, background: '#f9f0ff', borderRadius: 6, color: '#531dab' }}>
                                {item.recommendation}
                              </div>
                            </div>
                          }
                        />
                      </List.Item>
                    )}
                  />
                )}
              </TabPane>
            </Tabs>
          </div>
        </>
      )}
    </div>
  );
}

export default ElderRecommendations;
