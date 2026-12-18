import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidDir = path.join(root, 'android');
const tasks = process.argv.slice(2);

if (tasks.length === 0) {
  console.error('Usage: node scripts/build-android.mjs <gradle-task...>');
  process.exit(1);
}

const env = { ...process.env };
if (env.JAVA_HOME) {
  const javaBin = path.join(env.JAVA_HOME, 'bin');
  env.PATH = `${javaBin}${path.delimiter}${env.PATH || ''}`;
}

const isWin = process.platform === 'win32';
const gradlew = path.join(androidDir, isWin ? 'gradlew.bat' : 'gradlew');
if (!fs.existsSync(gradlew)) {
  console.error(`Gradle wrapper not found at ${gradlew}`);
  process.exit(1);
}

const result = spawnSync(
  isWin ? 'cmd.exe' : gradlew,
  isWin ? ['/c', 'gradlew.bat', ...tasks] : tasks,
  {
    cwd: androidDir,
    env,
    stdio: 'inherit',
  }
);

process.exit(result.status ?? 1);
