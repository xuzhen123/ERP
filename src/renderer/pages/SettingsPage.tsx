import { Button, Checkbox, Form, Input, InputNumber, Select, Space, Switch, Tabs, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { writeAuditLog } from '../services/audit';
import { hashPassword, validateLogin } from '../services/auth';
import { db, defaultRule, defaultSecuritySetting, getDefaultRule } from '../services/db';
import { permissions } from '../services/permissions';
import { isDateText, isTimeText } from '../services/validation';
import type { ApprovalSetting, AttendanceRule, Department, Employee, Holiday, MigrationLog, Position, ReportTemplate, Role, SecuritySetting, Shift, User } from '../types';

export const SettingsPage = ({ userId = 'system' }: { userId?: string }) => {
  const [ruleForm] = Form.useForm<AttendanceRule>();
  const [roleForm] = Form.useForm<Role>();
  const [passwordForm] = Form.useForm<{ oldPassword: string; newPassword: string; confirmPassword: string }>();
  const [departmentForm] = Form.useForm<Department>();
  const [positionForm] = Form.useForm<Position>();
  const [holidayForm] = Form.useForm<Holiday>();
  const [shiftForm] = Form.useForm<Shift>();
  const [approvalForm] = Form.useForm<ApprovalSetting>();
  const [reportTemplateForm] = Form.useForm<ReportTemplate>();
  const [securityForm] = Form.useForm<SecuritySetting>();
  const [roles, setRoles] = useState<Role[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [migrationLogs, setMigrationLogs] = useState<MigrationLog[]>([]);

  const load = async () => {
    ruleForm.setFieldsValue(await getDefaultRule());
    approvalForm.setFieldsValue((await db.approvalSettings.get('default')) ?? { id: 'default', mode: '部门主管', requireComment: true, allowApplicantWithdraw: true });
    reportTemplateForm.setFieldsValue((await db.reportTemplates.get('default')) ?? { id: 'default', companyName: '', reportNoPrefix: 'ATT', preparedBy: '', footerNote: '' });
    securityForm.setFieldsValue((await db.securitySettings.get('default')) ?? defaultSecuritySetting);
    setRoles(await db.roles.toArray());
    setUsers(await db.users.toArray());
    setEmployees(await db.employees.toArray());
    setDepartments(await db.departments.toArray());
    setPositions(await db.positions.toArray());
    setHolidays(await db.holidays.orderBy('date').toArray());
    setShifts(await db.shifts.toArray());
    setMigrationLogs(await db.migrationLogs.orderBy('createdAt').reverse().toArray());
  };

  useEffect(() => {
    load();
  }, []);

  const permissionGroups = useMemo(
    () =>
      permissions.reduce<Record<string, typeof permissions>>((groups, permission) => {
        groups[permission.group] = groups[permission.group] ?? [];
        groups[permission.group].push(permission);
        return groups;
      }, {}),
    []
  );
  const approverOptions = users.map((user) => ({
    label: `${employees.find((employee) => employee.id === user.employeeId)?.name ?? user.username}（${user.username}）`,
    value: user.id
  }));

  const saveRule = async () => {
    const values = await ruleForm.validateFields();
    if (![values.workStart, values.workEnd, values.lunchStart, values.lunchEnd].every((value) => isTimeText(String(value)))) {
      message.error('考勤时间格式应为 HH:mm');
      return;
    }
    const normalized = {
      ...defaultRule,
      ...values,
      id: 'default',
      lateGraceMinutes: Number(values.lateGraceMinutes ?? defaultRule.lateGraceMinutes),
      earlyLeaveGraceMinutes: Number(values.earlyLeaveGraceMinutes ?? defaultRule.earlyLeaveGraceMinutes),
      absentAfterMinutes: Number(values.absentAfterMinutes ?? defaultRule.absentAfterMinutes),
      flexibleMinutes: Number(values.flexibleMinutes ?? defaultRule.flexibleMinutes)
    };
    await db.attendanceRules.put(normalized);
    await writeAuditLog(userId, '系统设置', '保存考勤规则', 'default', JSON.stringify(normalized));
    message.success('考勤规则已保存');
  };

  const saveRole = async () => {
    const values = await roleForm.validateFields();
    await db.roles.put({
      ...values,
      id: values.id || `role-${crypto.randomUUID()}`,
      dataScope: values.dataScope ?? '仅本人',
      visibleFields: values.visibleFields ?? [],
      permissions: values.permissions ?? []
    });
    await writeAuditLog(userId, '系统设置', '保存角色', values.name, values.description);
    message.success('角色权限已保存');
    roleForm.resetFields();
    load();
  };

  const changePassword = async () => {
    const values = await passwordForm.validateFields();
    if (values.newPassword !== values.confirmPassword) {
      message.error('两次输入的新密码不一致');
      return;
    }
    const user = await db.users.get(userId);
    if (!user || !(await validateLogin([user], user.username, values.oldPassword))) {
      message.error('原密码不正确');
      return;
    }
    await db.users.put({ ...user, password: await hashPassword(values.newPassword), mustChangePassword: false });
    await writeAuditLog(userId, '账号安全', '修改密码', user.username, '用户修改登录密码');
    passwordForm.resetFields();
    message.success('密码已修改');
  };

  const saveDepartment = async () => {
    const values = await departmentForm.validateFields();
    if (departments.some((department) => department.name === values.name && department.id !== values.id)) {
      message.error('部门名称已存在');
      return;
    }
    await db.departments.put({ ...values, id: values.id || `dept-${crypto.randomUUID()}`, enabled: values.enabled ?? true });
    await writeAuditLog(userId, '基础资料', '保存部门', values.name);
    departmentForm.resetFields();
    load();
  };

  const savePosition = async () => {
    const values = await positionForm.validateFields();
    if (positions.some((position) => position.name === values.name && position.id !== values.id)) {
      message.error('岗位名称已存在');
      return;
    }
    await db.positions.put({ ...values, id: values.id || `pos-${crypto.randomUUID()}`, enabled: values.enabled ?? true });
    await writeAuditLog(userId, '基础资料', '保存岗位', values.name);
    positionForm.resetFields();
    load();
  };

  const saveHoliday = async () => {
    const values = await holidayForm.validateFields();
    if (!isDateText(values.date)) {
      message.error('日期格式应为 YYYY-MM-DD');
      return;
    }
    const holiday = { ...values, id: values.id || `holiday-${values.date}` };
    await db.holidays.put(holiday);
    const rule = await getDefaultRule();
    if (holiday.type === '节假日') {
      await db.attendanceRules.put({
        ...rule,
        restDays: Array.from(new Set([...rule.restDays, holiday.date])),
        specialWorkdays: rule.specialWorkdays.filter((date) => date !== holiday.date)
      });
    } else {
      await db.attendanceRules.put({
        ...rule,
        specialWorkdays: Array.from(new Set([...rule.specialWorkdays, holiday.date])),
        restDays: rule.restDays.filter((date) => date !== holiday.date)
      });
    }
    await writeAuditLog(userId, '系统设置', '保存节假日调休', holiday.date, holiday.name);
    holidayForm.resetFields();
    load();
  };

  const saveShift = async () => {
    const values = await shiftForm.validateFields();
    if (![values.workStart, values.workEnd, values.lunchStart, values.lunchEnd].every((value) => isTimeText(String(value)))) {
      message.error('班次时间格式应为 HH:mm');
      return;
    }
    await db.shifts.put({
      ...values,
      id: values.id || `shift-${crypto.randomUUID()}`,
      flexibleMinutes: Number(values.flexibleMinutes ?? 0),
      enabled: values.enabled ?? true
    });
    await writeAuditLog(userId, '系统设置', '保存班次', values.name);
    shiftForm.resetFields();
    load();
  };

  const saveApprovalSetting = async () => {
    const values = await approvalForm.validateFields();
    await db.approvalSettings.put({
      ...values,
      id: 'default',
      requireComment: values.requireComment ?? true,
      allowApplicantWithdraw: values.allowApplicantWithdraw ?? true
    });
    await writeAuditLog(userId, '系统设置', '保存审批配置', 'default', values.mode);
    message.success('审批配置已保存');
  };

  const saveReportTemplate = async () => {
    const values = await reportTemplateForm.validateFields();
    await db.reportTemplates.put({ ...values, id: 'default' });
    await writeAuditLog(userId, '系统设置', '保存报表模板', 'default', values.companyName);
    message.success('报表模板已保存');
  };

  const saveSecuritySetting = async () => {
    const values = await securityForm.validateFields();
    await db.securitySettings.put({
      ...values,
      id: 'default',
      autoBackupMinutes: Number(values.autoBackupMinutes ?? defaultSecuritySetting.autoBackupMinutes),
      autoBackupEnabled: values.autoBackupEnabled ?? false,
      confirmDangerousActions: values.confirmDangerousActions ?? true
    });
    await writeAuditLog(userId, '系统设置', '保存安全策略', 'default', values.backupPasswordHint);
    message.success('安全策略已保存');
  };

  return (
    <Space direction="vertical" size={16} className="page-stack">
      <Typography.Title level={2}>系统设置</Typography.Title>
      <Tabs
        items={[
          {
            key: 'rule',
            label: '考勤规则',
            children: (
              <div className="settings-panel">
                <Form form={ruleForm} layout="vertical">
                  <Form.Item name="workStart" label="上班时间" rules={[{ required: true }]}>
                    <Input placeholder="09:00" />
                  </Form.Item>
                  <Form.Item name="workEnd" label="下班时间" rules={[{ required: true }]}>
                    <Input placeholder="18:00" />
                  </Form.Item>
                  <Form.Item name="lunchStart" label="午休开始">
                    <Input placeholder="12:00" />
                  </Form.Item>
                  <Form.Item name="lunchEnd" label="午休结束">
                    <Input placeholder="13:30" />
                  </Form.Item>
                  <Form.Item name="lateGraceMinutes" label="迟到宽限分钟">
                    <Input placeholder="5" />
                  </Form.Item>
                  <Form.Item name="earlyLeaveGraceMinutes" label="早退宽限分钟">
                    <Input placeholder="5" />
                  </Form.Item>
                  <Form.Item name="absentAfterMinutes" label="旷工判定分钟">
                    <Input placeholder="180" />
                  </Form.Item>
                  <Form.Item name="flexibleMinutes" label="弹性上下班分钟">
                    <Input placeholder="0" />
                  </Form.Item>
                  <Form.Item name="workdays" label="工作日">
                    <Select
                      mode="multiple"
                      options={[
                        { label: '周日', value: 0 },
                        { label: '周一', value: 1 },
                        { label: '周二', value: 2 },
                        { label: '周三', value: 3 },
                        { label: '周四', value: 4 },
                        { label: '周五', value: 5 },
                        { label: '周六', value: 6 }
                      ]}
                    />
                  </Form.Item>
                  <Form.Item name="restDays" label="特殊休息日">
                    <Select mode="tags" placeholder="输入日期后回车，例如 2026-10-01" />
                  </Form.Item>
                  <Form.Item name="specialWorkdays" label="特殊工作日">
                    <Select mode="tags" placeholder="输入日期后回车，例如 2026-09-27" />
                  </Form.Item>
                  <Button type="primary" onClick={saveRule}>保存规则</Button>
                </Form>
              </div>
            )
          },
          {
            key: 'roles',
            label: '角色权限',
            children: (
              <div className="settings-split">
                <div className="settings-panel">
                  <Typography.Title level={4}>已有角色</Typography.Title>
                  <Space direction="vertical" className="full-width">
                    {roles.map((role) => (
                      <Button key={role.id} block onClick={() => roleForm.setFieldsValue(role)}>
                        {role.name}
                      </Button>
                    ))}
                  </Space>
                </div>
                <div className="settings-panel">
                  <Typography.Title level={4}>新增 / 编辑角色</Typography.Title>
                  <Form form={roleForm} layout="vertical">
                    <Form.Item name="id" hidden><Input /></Form.Item>
                    <Form.Item name="name" label="角色名称" rules={[{ required: true, message: '请输入角色名称' }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="description" label="说明">
                      <Input.TextArea rows={2} />
                    </Form.Item>
                    <Form.Item name="dataScope" label="数据范围" initialValue="仅本人">
                      <Select options={['全部数据', '本部门', '直属下属', '仅本人'].map((value) => ({ value }))} />
                    </Form.Item>
                    <Form.Item name="visibleFields" label="可见字段">
                      <Select
                        mode="multiple"
                        options={['工号', '姓名', '部门', '职位', '手机号', '入职日期', '考勤状态', '审批意见'].map((value) => ({ value }))}
                      />
                    </Form.Item>
                    <Form.Item name="permissions" label="权限">
                      <Checkbox.Group className="permission-groups">
                        {Object.entries(permissionGroups).map(([group, items]) => (
                          <div key={group} className="permission-group">
                            <Typography.Text strong>{group}</Typography.Text>
                            <Space wrap>
                              {items.map((permission) => (
                                <Checkbox key={permission.key} value={permission.key}>{permission.name}</Checkbox>
                              ))}
                            </Space>
                          </div>
                        ))}
                      </Checkbox.Group>
                    </Form.Item>
                    <Button type="primary" onClick={saveRole}>保存角色</Button>
                  </Form>
                </div>
              </div>
            )
          },
          {
            key: 'security',
            label: '账号安全',
            children: (
              <div className="settings-split">
                <div className="settings-panel">
                  <Typography.Title level={4}>修改密码</Typography.Title>
                  <Form form={passwordForm} layout="vertical">
                    <Form.Item name="oldPassword" label="原密码" rules={[{ required: true, message: '请输入原密码' }]}>
                      <Input.Password />
                    </Form.Item>
                    <Form.Item name="newPassword" label="新密码" rules={[{ required: true, min: 6, message: '新密码至少 6 位' }]}>
                      <Input.Password />
                    </Form.Item>
                    <Form.Item name="confirmPassword" label="确认新密码" rules={[{ required: true, message: '请再次输入新密码' }]}>
                      <Input.Password />
                    </Form.Item>
                    <Button type="primary" onClick={changePassword}>修改密码</Button>
                  </Form>
                </div>
                <div className="settings-panel">
                  <Typography.Title level={4}>安全策略</Typography.Title>
                  <Form form={securityForm} layout="vertical">
                    <Form.Item name="backupPasswordHint" label="备份密码提示">
                      <Input />
                    </Form.Item>
                    <Form.Item name="autoBackupEnabled" label="启用自动备份提醒" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                    <Form.Item name="autoBackupMinutes" label="自动备份提醒间隔（分钟）">
                      <InputNumber min={15} className="full-width" />
                    </Form.Item>
                    <Form.Item name="confirmDangerousActions" label="危险操作二次确认" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                    <Button type="primary" onClick={saveSecuritySetting}>保存安全策略</Button>
                  </Form>
                </div>
              </div>
            )
          },
          {
            key: 'approval',
            label: '审批配置',
            children: (
              <div className="settings-panel">
                <Form form={approvalForm} layout="vertical">
                  <Form.Item name="mode" label="审批模式" initialValue="部门主管">
                    <Select options={[{ value: '部门主管' }, { value: '指定审批人' }]} />
                  </Form.Item>
                  <Form.Item name="leaveApproverUserId" label="请假/加班默认审批人">
                    <Select allowClear options={approverOptions} />
                  </Form.Item>
                  <Form.Item name="correctionApproverUserId" label="补卡默认审批人">
                    <Select allowClear options={approverOptions} />
                  </Form.Item>
                  <Form.Item name="requireComment" label="审批意见必填" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                  <Form.Item name="allowApplicantWithdraw" label="允许申请人撤回待审批单据" valuePropName="checked">
                    <Switch />
                  </Form.Item>
                  <Button type="primary" onClick={saveApprovalSetting}>保存审批配置</Button>
                </Form>
              </div>
            )
          },
          {
            key: 'dictionary',
            label: '部门岗位',
            children: (
              <div className="settings-split">
                <div className="settings-panel">
                  <Typography.Title level={4}>部门</Typography.Title>
                  <Space direction="vertical" className="full-width">
                    {departments.map((department) => (
                      <Button key={department.id} block onClick={() => departmentForm.setFieldsValue(department)}>
                        {department.name}{department.enabled ? '' : '（停用）'}
                      </Button>
                    ))}
                  </Space>
                  <Form form={departmentForm} layout="vertical" className="form-section">
                    <Form.Item name="id" hidden><Input /></Form.Item>
                    <Form.Item name="name" label="部门名称" rules={[{ required: true, message: '请输入部门名称' }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="enabled" label="状态" initialValue>
                      <Select options={[{ label: '启用', value: true }, { label: '停用', value: false }]} />
                    </Form.Item>
                    <Form.Item name="parentId" label="上级部门">
                      <Select allowClear options={departments.map((department) => ({ label: department.name, value: department.id }))} />
                    </Form.Item>
                    <Form.Item name="managerEmployeeId" label="部门主管">
                      <Select allowClear options={employees.map((employee) => ({ label: employee.name, value: employee.id }))} />
                    </Form.Item>
                    <Button type="primary" onClick={saveDepartment}>保存部门</Button>
                  </Form>
                </div>
                <div className="settings-panel">
                  <Typography.Title level={4}>岗位</Typography.Title>
                  <Space direction="vertical" className="full-width">
                    {positions.map((position) => (
                      <Button key={position.id} block onClick={() => positionForm.setFieldsValue(position)}>
                        {position.name}{position.enabled ? '' : '（停用）'}
                      </Button>
                    ))}
                  </Space>
                  <Form form={positionForm} layout="vertical" className="form-section">
                    <Form.Item name="id" hidden><Input /></Form.Item>
                    <Form.Item name="name" label="岗位名称" rules={[{ required: true, message: '请输入岗位名称' }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="departmentId" label="所属部门">
                      <Select allowClear options={departments.map((department) => ({ label: department.name, value: department.id }))} />
                    </Form.Item>
                    <Form.Item name="level" label="职级">
                      <Input placeholder="专员 / 主管 / 经理" />
                    </Form.Item>
                    <Form.Item name="enabled" label="状态" initialValue>
                      <Select options={[{ label: '启用', value: true }, { label: '停用', value: false }]} />
                    </Form.Item>
                    <Button type="primary" onClick={savePosition}>保存岗位</Button>
                  </Form>
                </div>
              </div>
            )
          },
          {
            key: 'holiday',
            label: '节假日调休',
            children: (
              <div className="settings-split">
                <div className="settings-panel">
                  <Typography.Title level={4}>节假日 / 调休</Typography.Title>
                  <Space direction="vertical" className="full-width">
                    {holidays.map((holiday) => (
                      <Button key={holiday.id} block onClick={() => holidayForm.setFieldsValue(holiday)}>
                        {holiday.date} {holiday.name}（{holiday.type}）
                      </Button>
                    ))}
                  </Space>
                  <Form form={holidayForm} layout="vertical" className="form-section">
                    <Form.Item name="id" hidden><Input /></Form.Item>
                    <Form.Item name="date" label="日期" rules={[{ required: true, message: '请输入日期' }]}>
                      <Input placeholder="2026-10-01" />
                    </Form.Item>
                    <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="type" label="类型" initialValue="节假日">
                      <Select options={[{ value: '节假日' }, { value: '调休上班' }]} />
                    </Form.Item>
                    <Button type="primary" onClick={saveHoliday}>保存日期</Button>
                  </Form>
                </div>
                <div className="settings-panel">
                  <Typography.Title level={4}>班次</Typography.Title>
                  <Space direction="vertical" className="full-width">
                    {shifts.map((shift) => (
                      <Button key={shift.id} block onClick={() => shiftForm.setFieldsValue(shift)}>
                        {shift.name} {shift.workStart}-{shift.workEnd}
                      </Button>
                    ))}
                  </Space>
                  <Form form={shiftForm} layout="vertical" className="form-section">
                    <Form.Item name="id" hidden><Input /></Form.Item>
                    <Form.Item name="name" label="班次名称" rules={[{ required: true, message: '请输入班次名称' }]}>
                      <Input />
                    </Form.Item>
                    <Form.Item name="workStart" label="上班时间" rules={[{ required: true }]}>
                      <Input placeholder="09:00" />
                    </Form.Item>
                    <Form.Item name="workEnd" label="下班时间" rules={[{ required: true }]}>
                      <Input placeholder="18:00" />
                    </Form.Item>
                    <Form.Item name="lunchStart" label="午休开始"><Input placeholder="12:00" /></Form.Item>
                    <Form.Item name="lunchEnd" label="午休结束"><Input placeholder="13:30" /></Form.Item>
                    <Form.Item name="flexibleMinutes" label="弹性分钟" initialValue={0}><Input /></Form.Item>
                    <Form.Item name="enabled" label="状态" initialValue><Select options={[{ label: '启用', value: true }, { label: '停用', value: false }]} /></Form.Item>
                    <Button type="primary" onClick={saveShift}>保存班次</Button>
                  </Form>
                </div>
              </div>
            )
          },
          {
            key: 'migration',
            label: '迁移日志',
            children: (
              <div className="settings-panel">
                <Typography.Title level={4}>数据迁移记录</Typography.Title>
                <Space direction="vertical" className="full-width">
                  {migrationLogs.map((log) => (
                    <Typography.Text key={log.id}>
                      v{log.version} / {log.name} / {log.status} / {log.createdAt} / {log.detail}
                    </Typography.Text>
                  ))}
                </Space>
              </div>
            )
          }
          ,
          {
            key: 'report-template',
            label: '报表模板',
            children: (
              <div className="settings-panel">
                <Form form={reportTemplateForm} layout="vertical">
                  <Form.Item name="companyName" label="公司抬头" rules={[{ required: true, message: '请输入公司抬头' }]}>
                    <Input />
                  </Form.Item>
                  <Form.Item name="reportNoPrefix" label="报表编号前缀">
                    <Input />
                  </Form.Item>
                  <Form.Item name="preparedBy" label="制表部门 / 制表人">
                    <Input />
                  </Form.Item>
                  <Form.Item name="footerNote" label="页脚说明">
                    <Input.TextArea rows={3} />
                  </Form.Item>
                  <Button type="primary" onClick={saveReportTemplate}>保存报表模板</Button>
                </Form>
              </div>
            )
          }
        ]}
      />
    </Space>
  );
};
