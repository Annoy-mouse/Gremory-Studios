import { decompress } from 'fzstd';
import type { Book } from './types';
import type { ModeId } from '../config/modes';

/** Dev-only: load books_<mode>.jsonl.zst from /public/books to replay rounds locally. */
export async function loadBooks(mode: ModeId): Promise<Book[]> {
  const res = await fetch(`./books/books_${mode}.jsonl.zst`);
  if (!res.ok) throw new Error(`Missing books for ${mode}`);
  const bytes = decompress(new Uint8Array(await res.arrayBuffer()));
  return new TextDecoder()
    .decode(bytes)
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Book);
}
