# 发布说明

## 当前发布流程

```bash
npm run release:check
```

该命令会先运行核心测试，再执行 Electron/Vite 构建，适合作为发布前检查。

## 桌面安装包规划

已预置 electron-builder 配置，可使用：

```bash
npm run dist
npm run dist:mac
npm run dist:win
```

- macOS：后续接入签名、DMG/ZIP 产物、自动更新。
- Windows：后续接入 NSIS 安装包、应用图标、自动更新。
- 数据：业务数据会同步到本机 SQLite 文件，可在“数据管理”页查看路径并手动同步/恢复。

## 发布前检查

- 使用 `admin / 123456` 检查管理员功能。
- 使用 `chen / 123456` 检查员工自助流程。
- 在“数据管理”页确认 SQLite 状态可用。
- 导出 Excel 和打印报表各验证一次。
