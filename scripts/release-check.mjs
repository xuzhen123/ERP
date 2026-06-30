import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import process from 'node:process';

const root = process.cwd();
const checks = [];
const warnings = [];

const ok = (label) => checks.push(label);
const warn = (label) => warnings.push(label);

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor >= 20) {
  ok(`Node.js ${process.versions.node}`);
} else {
  throw new Error(`Node.js 版本过低：${process.versions.node}，建议使用 20 或更高版本`);
}

const npmVersion = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim();
ok(`npm ${npmVersion}`);

for (const file of ['out/main/index.js', 'out/preload/index.mjs', 'out/renderer/index.html', 'package.json']) {
  if (!existsSync(join(root, file))) {
    throw new Error(`缺少构建产物：${file}`);
  }
  ok(`存在 ${file}`);
}

try {
  const pythonVersion = execFileSync('python3', ['--version'], { encoding: 'utf8' }).trim();
  ok(`${pythonVersion} 可用于 SQLite fallback`);
} catch {
  warn('未检测到 python3；如 Electron 运行时不支持 node:sqlite，SQLite fallback 将不可用');
}

console.log('\n发布前自检通过：');
for (const item of checks) console.log(`  ✓ ${item}`);
if (warnings.length > 0) {
  console.log('\n提醒：');
  for (const item of warnings) console.log(`  ! ${item}`);
}
