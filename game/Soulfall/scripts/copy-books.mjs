// Usage: node scripts/copy-books.mjs <path-to-publish_files>
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = process.argv[2] ?? 'math/publish_files';
const dest = 'frontend/public/books';
mkdirSync(dest, { recursive: true });

const files = readdirSync(src).filter((f) => f.startsWith('books_') && f.endsWith('.jsonl.zst'));
for (const f of files) cpSync(join(src, f), join(dest, f));
console.log(`Copied ${files.length} book files to ${dest}`);
