import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.join(process.cwd(), 'out');

function walkHtml(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkHtml(full, acc);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      acc.push(full);
    }
  }
  return acc;
}

const htmlFiles = walkHtml(outDir);
let updatedCount = 0;

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes('Content-Security-Policy')) continue;

  const hashes = new Set();
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRe.exec(html)) !== null) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    if (/\bsrc\s*=/.test(attrs) || body.trim().length === 0) continue;
    const digest = crypto.createHash('sha256').update(body, 'utf8').digest('base64');
    hashes.add(`'sha256-${digest}'`);
  }

  const hashTokens = Array.from(hashes).join(' ');
  const replacement = hashTokens ? `script-src 'self' ${hashTokens}` : `script-src 'self'`;

  // Rewrite ONLY the HTML <meta http-equiv="Content-Security-Policy"> tag (never touch __next_f script JSON!)
  const nextHtml = html.replace(
    /<meta\s+http-equiv="Content-Security-Policy"[^>]*>/i,
    (metaTag) =>
      metaTag.replace(
        /script-src\s+(?:'|&#x27;|&#39;)self(?:'|&#x27;|&#39;)\s+(?:'|&#x27;|&#39;)unsafe-inline(?:'|&#x27;|&#39;)/,
        replacement
      )
  );

  if (nextHtml === html) {
    throw new Error(`Failed to rewrite <meta Content-Security-Policy> in ${file}`);
  }
  fs.writeFileSync(file, nextHtml, 'utf8');
  updatedCount += 1;
}

console.log(`Hardened script-src SHA-256 CSP across ${updatedCount}/${htmlFiles.length} static HTML files.`);
