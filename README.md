# 考勤ERP

本项目是一个本地桌面版考勤 ERP，技术栈为 Electron、React、TypeScript、Ant Design、Dexie 和 xlsx。

## 功能

- 管理员登录：`admin / 123456`
- 示例员工登录：`chen / 123456`、`li / 123456`
- 员工管理、考勤打卡、考勤记录、请假 / 加班、考勤统计、报表导出、系统设置
- 账号管理、多角色权限、数据管理、审计日志、部门岗位基础资料、账号密码修改
- 首页仪表盘、补卡申请审批、节假日调休、班次与增强考勤规则
- 组织架构字段：上级部门、部门主管、岗位职级
- 主管/部门级数据权限、员工班次分配、工号/账号唯一性和日期/时间/手机号格式校验
- IndexedDB 本地数据初始化与持久化
- SQLite 本地数据库文件同步：应用启动自动回灌，业务变更自动同步，数据管理页可查看路径并手动同步/恢复
- Excel 报表导出：日报、月报、个人明细、异常记录、月度汇总
- 报表打印 / 另存 PDF，发布前检查脚本 `npm run release:check`
- 安装包基础配置：`npm run dist`、`npm run dist:mac`、`npm run dist:win`
- 角色新增与权限配置
- 迁移日志：系统设置中可查看数据结构升级记录

## 开发命令

```bash
npm install --cache .npm-cache
npm run dev
npm test
npm run build
```

当前环境网络受限时，依赖安装可能需要允许 npm 访问网络。
