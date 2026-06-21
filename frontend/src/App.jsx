import React, { useState } from 'react';
import { Layout, Menu, ConfigProvider } from 'antd';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import {
  CalendarOutlined,
  TeamOutlined,
  CheckCircleOutlined,
  HeartOutlined,
  UserOutlined,
  FileTextOutlined
} from '@ant-design/icons';
import ActivityList from './pages/ActivityList.jsx';
import ActivityDetail from './pages/ActivityDetail.jsx';
import RegistrationForm from './pages/RegistrationForm.jsx';
import CheckInPage from './pages/CheckInPage.jsx';
import VolunteerElderList from './pages/VolunteerElderList.jsx';
import ParticipationRecords from './pages/ParticipationRecords.jsx';
import ElderRecommendations from './pages/ElderRecommendations.jsx';

const { Header, Sider, Content } = Layout;

function App() {
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();

  const selectedKey = (() => {
    if (location.pathname.startsWith('/activities')) return 'activities';
    if (location.pathname.startsWith('/check-in')) return 'check-in';
    if (location.pathname.startsWith('/volunteer')) return 'volunteer';
    if (location.pathname.startsWith('/records')) return 'records';
    if (location.pathname.startsWith('/recommendations')) return 'recommendations';
    return 'activities';
  })();

  const menuItems = [
    {
      key: 'activities',
      icon: <CalendarOutlined />,
      label: <Link to="/activities">活动管理</Link>
    },
    {
      key: 'check-in',
      icon: <CheckCircleOutlined />,
      label: <Link to="/check-in">活动签到</Link>
    },
    {
      key: 'volunteer',
      icon: <TeamOutlined />,
      label: <Link to="/volunteer">志愿者照护</Link>
    },
    {
      key: 'records',
      icon: <FileTextOutlined />,
      label: <Link to="/records">参与记录</Link>
    },
    {
      key: 'recommendations',
      icon: <HeartOutlined />,
      label: <Link to="/recommendations">服务推荐</Link>
    }
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} theme="light">
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: collapsed ? 14 : 16,
          fontWeight: 700,
          color: '#1677ff',
          borderBottom: '1px solid #f0f0f0'
        }}>
          {collapsed ? '养老' : '社区养老平台'}
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={menuItems}
          style={{ borderRight: 0, marginTop: 8 }}
        />
      </Sider>
      <Layout>
        <Header style={{
          background: 'white',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f0f0f0'
        }}>
          <div style={{ fontSize: 18, fontWeight: 600 }}>
            社区养老协作平台 - 活动管理系统
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <UserOutlined style={{ fontSize: 20, color: '#666' }} />
            <span>管理员</span>
          </div>
        </Header>
        <Content style={{ overflow: 'auto' }}>
          <Routes>
            <Route path="/" element={<ActivityList />} />
            <Route path="/activities" element={<ActivityList />} />
            <Route path="/activities/:id" element={<ActivityDetail />} />
            <Route path="/activities/:id/register" element={<RegistrationForm />} />
            <Route path="/check-in" element={<CheckInPage />} />
            <Route path="/volunteer" element={<VolunteerElderList />} />
            <Route path="/records" element={<ParticipationRecords />} />
            <Route path="/recommendations" element={<ElderRecommendations />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}

export default App;
