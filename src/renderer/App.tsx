import {
  BarChartOutlined,
  AlertOutlined,
  CalendarOutlined,
  ClockCircleOutlined,
  DatabaseOutlined,
  ExportOutlined,
  FileSearchOutlined,
  FormOutlined,
  HomeOutlined,
  LogoutOutlined,
  ScheduleOutlined,
  SolutionOutlined,
  ToolOutlined,
  SettingOutlined,
  TeamOutlined,
  UserOutlined,
  UserSwitchOutlined
} from '@ant-design/icons';
import { Button, Empty, Layout, Menu, Spin, Typography } from 'antd';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AttendancePage } from './pages/AttendancePage';
import { AbnormalCenterPage } from './pages/AbnormalCenterPage';
import { AttendanceCalendarPage } from './pages/AttendanceCalendarPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { CorrectionRequestPage } from './pages/CorrectionRequestPage';
import { DataManagementPage } from './pages/DataManagementPage';
import { DashboardPage } from './pages/DashboardPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { EmployeePage } from './pages/EmployeePage';
import { LeaveOvertimePage } from './pages/LeaveOvertimePage';
import { LoginPage } from './pages/LoginPage';
import { RecordsPage } from './pages/RecordsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SchedulePage } from './pages/SchedulePage';
import { SelfServicePage } from './pages/SelfServicePage';
import { SettingsPage } from './pages/SettingsPage';
import { StatisticsPage } from './pages/StatisticsPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { getAccessibleEmployeeIdsByRole } from './services/accessScope';
import { db, seedDatabase } from './services/db';
import { installGlobalErrorLogger } from './services/errorLogger';
import { hasPermission, type PermissionKey } from './services/permissions';
import { installSQLiteAutoSync, restoreFromSQLiteIfAvailable, syncCurrentDataToSQLite } from './services/sqliteSync';
import type { Department, Employee, Role, User } from './types';

const { Header, Content, Sider } = Layout;

const menuItems = [
  { key: '/dashboard', icon: <HomeOutlined />, label: '首页', permission: 'attendance:view' },
  { key: '/self-service', icon: <SolutionOutlined />, label: '员工自助', permission: 'attendance:view' },
  { key: '/attendance', icon: <ClockCircleOutlined />, label: '考勤打卡', permission: 'attendance:clock' },
  { key: '/employees', icon: <TeamOutlined />, label: '员工管理', permission: 'employee:view' },
  { key: '/users', icon: <UserOutlined />, label: '账号管理', permission: 'user:manage' },
  { key: '/records', icon: <CalendarOutlined />, label: '考勤记录', permission: 'attendance:view' },
  { key: '/calendar', icon: <CalendarOutlined />, label: '考勤日历', permission: 'attendance:view' },
  { key: '/abnormal-center', icon: <AlertOutlined />, label: '异常中心', permission: 'attendance:correct' },
  { key: '/corrections', icon: <FormOutlined />, label: '补卡申请', permission: 'correction:request' },
  { key: '/leave-overtime', icon: <UserSwitchOutlined />, label: '请假 / 加班', permission: 'leave:manage' },
  { key: '/schedules', icon: <ScheduleOutlined />, label: '排班管理', permission: 'settings:manage' },
  { key: '/statistics', icon: <BarChartOutlined />, label: '考勤统计', permission: 'statistics:view' },
  { key: '/reports', icon: <ExportOutlined />, label: '报表导出', permission: 'report:export' },
  { key: '/data-management', icon: <DatabaseOutlined />, label: '数据管理', permission: 'data:manage' },
  { key: '/audit-logs', icon: <FileSearchOutlined />, label: '审计日志', permission: 'audit:view' },
  { key: '/diagnostics', icon: <ToolOutlined />, label: '系统诊断', permission: 'audit:view' },
  { key: '/settings', icon: <SettingOutlined />, label: '系统设置', permission: 'settings:manage' }
] satisfies Array<{ key: string; icon: ReactNode; label: string; permission: PermissionKey }>;

const Forbidden = () => (
  <div className="empty-state">
    <Empty description="当前角色没有访问该功能的权限" />
  </div>
);

const ProtectedRoute = ({
  permissions,
  permission,
  children
}: {
  permissions: string[];
  permission: PermissionKey;
  children: ReactNode;
}) => (hasPermission(permissions, permission) ? children : <Forbidden />);

const Shell = ({ user, onLogout }: { user: User; onLogout: () => void }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [employee, setEmployee] = useState<Employee>();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [role, setRole] = useState<Role>();

  useEffect(() => {
    db.employees.get(user.employeeId).then(setEmployee);
    db.employees.toArray().then(setEmployees);
    db.departments.toArray().then(setDepartments);
    db.roles.get(user.roleId).then(setRole);
  }, [user.employeeId, user.roleId]);

  const permissionKeys = role?.permissions ?? [];
  const accessibleEmployeeIds = getAccessibleEmployeeIdsByRole(user.employeeId, role, employees, departments);
  const canViewAll = hasPermission(permissionKeys, 'data:all');
  const visibleMenuItems = menuItems.filter((item) => hasPermission(permissionKeys, item.permission));
  const defaultPath = visibleMenuItems[0]?.key ?? '/attendance';

  const selectedKey = useMemo(
    () => visibleMenuItems.find((item) => location.pathname.startsWith(item.key))?.key ?? defaultPath,
    [defaultPath, location.pathname, visibleMenuItems]
  );

  return (
    <Layout className="app-shell">
      <Sider width={232} theme="light" className="app-sider">
        <div className="app-logo">
          <span className="logo-symbol">勤</span>
          <div>
            <Typography.Text strong>考勤ERP</Typography.Text>
            <Typography.Text type="secondary">Attendance Suite</Typography.Text>
          </div>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selectedKey]}
          items={visibleMenuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <Typography.Text type="secondary">本地桌面考勤管理系统</Typography.Text>
          <div className="header-user">
            <Typography.Text>{employee?.name ?? user.username}</Typography.Text>
            <Button icon={<LogoutOutlined />} onClick={onLogout}>退出</Button>
          </div>
        </Header>
        <Content className="app-content">
          <Routes>
            <Route path="/" element={<Navigate to={defaultPath} replace />} />
            <Route path="/dashboard" element={<ProtectedRoute permissions={permissionKeys} permission="attendance:view"><DashboardPage /></ProtectedRoute>} />
            <Route path="/self-service" element={<ProtectedRoute permissions={permissionKeys} permission="attendance:view"><SelfServicePage user={user} /></ProtectedRoute>} />
            <Route path="/attendance" element={<ProtectedRoute permissions={permissionKeys} permission="attendance:clock"><AttendancePage user={user} /></ProtectedRoute>} />
            <Route path="/employees" element={<ProtectedRoute permissions={permissionKeys} permission="employee:view"><EmployeePage userId={user.id} canEdit={hasPermission(permissionKeys, 'employee:edit')} accessibleEmployeeIds={accessibleEmployeeIds} /></ProtectedRoute>} />
            <Route path="/users" element={<ProtectedRoute permissions={permissionKeys} permission="user:manage"><UserManagementPage userId={user.id} /></ProtectedRoute>} />
            <Route path="/records" element={<ProtectedRoute permissions={permissionKeys} permission="attendance:view"><RecordsPage user={user} accessibleEmployeeIds={accessibleEmployeeIds} canCorrect={hasPermission(permissionKeys, 'attendance:correct')} /></ProtectedRoute>} />
            <Route path="/calendar" element={<ProtectedRoute permissions={permissionKeys} permission="attendance:view"><AttendanceCalendarPage user={user} accessibleEmployeeIds={accessibleEmployeeIds} canViewAll={canViewAll} /></ProtectedRoute>} />
            <Route path="/abnormal-center" element={<ProtectedRoute permissions={permissionKeys} permission="attendance:correct"><AbnormalCenterPage user={user} accessibleEmployeeIds={accessibleEmployeeIds} /></ProtectedRoute>} />
            <Route path="/corrections" element={<ProtectedRoute permissions={permissionKeys} permission="correction:request"><CorrectionRequestPage user={user} accessibleEmployeeIds={accessibleEmployeeIds} canApprove={hasPermission(permissionKeys, 'correction:approve')} /></ProtectedRoute>} />
            <Route path="/leave-overtime" element={<ProtectedRoute permissions={permissionKeys} permission="leave:manage"><LeaveOvertimePage user={user} accessibleEmployeeIds={accessibleEmployeeIds} canApprove={hasPermission(permissionKeys, 'attendance:correct') || hasPermission(permissionKeys, 'correction:approve')} /></ProtectedRoute>} />
            <Route path="/schedules" element={<ProtectedRoute permissions={permissionKeys} permission="settings:manage"><SchedulePage userId={user.id} accessibleEmployeeIds={accessibleEmployeeIds} /></ProtectedRoute>} />
            <Route path="/statistics" element={<ProtectedRoute permissions={permissionKeys} permission="statistics:view"><StatisticsPage user={user} accessibleEmployeeIds={accessibleEmployeeIds} canViewAll={canViewAll} /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute permissions={permissionKeys} permission="report:export"><ReportsPage accessibleEmployeeIds={accessibleEmployeeIds} canViewAll={canViewAll} /></ProtectedRoute>} />
            <Route path="/data-management" element={<ProtectedRoute permissions={permissionKeys} permission="data:manage"><DataManagementPage userId={user.id} /></ProtectedRoute>} />
            <Route path="/audit-logs" element={<ProtectedRoute permissions={permissionKeys} permission="audit:view"><AuditLogPage /></ProtectedRoute>} />
            <Route path="/diagnostics" element={<ProtectedRoute permissions={permissionKeys} permission="audit:view"><DiagnosticsPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute permissions={permissionKeys} permission="settings:manage"><SettingsPage userId={user.id} /></ProtectedRoute>} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
};

const AppContent = () => {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    installGlobalErrorLogger(user?.id ?? 'system');
  }, [user?.id]);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await restoreFromSQLiteIfAvailable();
        await seedDatabase();
        installSQLiteAutoSync();
        await syncCurrentDataToSQLite();
        const session = await db.sessions.get('current');
        if (session) {
          setUser((await db.users.get(session.userId)) ?? null);
        }
      } catch (error) {
        console.error('应用初始化失败', error);
      } finally {
        setLoading(false);
      }
    };
    bootstrap();
  }, []);

  const handleLogout = async () => {
    await db.sessions.delete('current');
    setUser(null);
  };

  if (loading) {
    return (
      <div className="app-loading">
        <Spin size="large" />
      </div>
    );
  }

  return user ? <Shell user={user} onLogout={handleLogout} /> : <LoginPage onLogin={setUser} />;
};

export default function App() {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}
