import { existsSync, readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
let failed = false;
for (const [name, command] of Object.entries(manifest.scripts ?? {})) {
  const paths = command.matchAll(/\btest\/[\w/.-]+\.test\.[cm]?[jt]sx?\b/g);
  for (const [path] of paths) {
    if (!existsSync(new URL('../' + path, import.meta.url))) {
      console.error(`${name}: test file does not exist: ${path}`);
      failed = true;
    }
  }
}
if (failed) process.exitCode = 1;
