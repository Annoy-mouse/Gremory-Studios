import { createReadStream, createWriteStream } from 'node:fs';
import { open, stat } from 'node:fs/promises';
import { crc32, createDeflateRaw, createInflateRaw } from 'node:zlib';
import { once } from 'node:events';

/**
 * Minimal ZIP writer/reader (no dependency). Writes files flat at the archive
 * root. Already-compressed .zst files are stored; text files are deflated.
 * Archives over 4 GB (ZIP64) are refused rather than written incorrectly.
 */

const LIMIT = 0xffffffff;

interface Entry {
  name: string;
  method: 0 | 8;
  crc: number;
  compSize: number;
  size: number;
  offset: number;
}

function dosTime(d: Date): { time: number; date: number } {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

export async function writeZip(target: string, files: { name: string; path: string }[]): Promise<{ bytes: number }> {
  const out = createWriteStream(target);
  let offset = 0;
  const entries: Entry[] = [];
  const now = dosTime(new Date());

  const write = async (buf: Buffer) => {
    if (!out.write(buf)) await once(out, 'drain');
    offset += buf.length;
  };

  try {
    for (const f of files) {
      const size = (await stat(f.path)).size;
      if (size >= LIMIT) throw new Error(`${f.name} is larger than 4 GB, which needs ZIP64. Use Save Publish Files instead.`);
      const method: 0 | 8 = f.name.endsWith('.zst') ? 0 : 8;
      // First pass: CRC and compressed size (streamed).
      let crc = 0;
      let compSize = 0;
      if (method === 8) {
        const def = createDeflateRaw({ level: 6 });
        def.on('data', (d: Buffer) => (compSize += d.length));
        for await (const chunk of createReadStream(f.path)) {
          crc = crc32(chunk as Buffer, crc);
          if (!def.write(chunk)) await once(def, 'drain');
        }
        def.end();
        await once(def, 'end');
      } else {
        for await (const chunk of createReadStream(f.path)) crc = crc32(chunk as Buffer, crc);
        compSize = size;
      }
      if (offset + compSize + 30 + f.name.length >= LIMIT) throw new Error('The archive would be larger than 4 GB, which needs ZIP64. Use Save Publish Files instead.');

      const name = Buffer.from(f.name, 'utf8');
      const header = Buffer.alloc(30);
      header.writeUInt32LE(0x04034b50, 0);
      header.writeUInt16LE(20, 4);
      header.writeUInt16LE(0x0800, 6); // UTF-8 names
      header.writeUInt16LE(method, 8);
      header.writeUInt16LE(now.time, 10);
      header.writeUInt16LE(now.date, 12);
      header.writeUInt32LE(crc >>> 0, 14);
      header.writeUInt32LE(compSize, 18);
      header.writeUInt32LE(size, 22);
      header.writeUInt16LE(name.length, 26);
      header.writeUInt16LE(0, 28);
      const entryOffset = offset;
      await write(header);
      await write(name);

      // Second pass: data.
      if (method === 8) {
        const def = createDeflateRaw({ level: 6 });
        const done = (async () => {
          for await (const d of def) await write(d as Buffer);
        })();
        for await (const chunk of createReadStream(f.path)) if (!def.write(chunk)) await once(def, 'drain');
        def.end();
        await done;
      } else {
        for await (const chunk of createReadStream(f.path)) await write(chunk as Buffer);
      }
      entries.push({ name: f.name, method, crc: crc >>> 0, compSize, size, offset: entryOffset });
    }

    const cdStart = offset;
    for (const e of entries) {
      const name = Buffer.from(e.name, 'utf8');
      const h = Buffer.alloc(46);
      h.writeUInt32LE(0x02014b50, 0);
      h.writeUInt16LE(20, 4);
      h.writeUInt16LE(20, 6);
      h.writeUInt16LE(0x0800, 8);
      h.writeUInt16LE(e.method, 10);
      h.writeUInt16LE(now.time, 12);
      h.writeUInt16LE(now.date, 14);
      h.writeUInt32LE(e.crc, 16);
      h.writeUInt32LE(e.compSize, 20);
      h.writeUInt32LE(e.size, 24);
      h.writeUInt16LE(name.length, 28);
      h.writeUInt32LE(e.offset, 42);
      await write(h);
      await write(name);
    }
    const cdSize = offset - cdStart;
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(entries.length, 8);
    end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(cdSize, 12);
    end.writeUInt32LE(cdStart, 16);
    await write(end);
    out.end();
    await once(out, 'close');
    return { bytes: offset };
  } catch (err) {
    out.destroy();
    throw err;
  }
}

/** Re-reads an archive and checks every entry's CRC. Returns the entry names. */
export async function verifyZip(path: string): Promise<{ name: string; size: number }[]> {
  const fh = await open(path, 'r');
  try {
    const { size } = await fh.stat();
    const tail = Buffer.alloc(Math.min(size, 22 + 65535));
    await fh.read(tail, 0, tail.length, size - tail.length);
    const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (eocd < 0) throw new Error('End of archive record not found');
    const count = tail.readUInt16LE(eocd + 10);
    const cdSize = tail.readUInt32LE(eocd + 12);
    const cdOffset = tail.readUInt32LE(eocd + 16);
    const cd = Buffer.alloc(cdSize);
    await fh.read(cd, 0, cdSize, cdOffset);
    const result: { name: string; size: number }[] = [];
    let p = 0;
    for (let i = 0; i < count; i++) {
      if (cd.readUInt32LE(p) !== 0x02014b50) throw new Error('Corrupt central directory');
      const method = cd.readUInt16LE(p + 10);
      const crc = cd.readUInt32LE(p + 16);
      const comp = cd.readUInt32LE(p + 20);
      const usize = cd.readUInt32LE(p + 24);
      const nlen = cd.readUInt16LE(p + 28);
      const elen = cd.readUInt16LE(p + 30);
      const clen = cd.readUInt16LE(p + 32);
      const off = cd.readUInt32LE(p + 42);
      const name = cd.subarray(p + 46, p + 46 + nlen).toString('utf8');
      p += 46 + nlen + elen + clen;
      const lh = Buffer.alloc(30);
      await fh.read(lh, 0, 30, off);
      const dataStart = off + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28);
      const raw = createReadStream(path, { start: dataStart, end: dataStart + comp - 1 });
      const stream = method === 8 ? raw.pipe(createInflateRaw()) : raw;
      let c = 0;
      let n = 0;
      for await (const chunk of stream) {
        c = crc32(chunk as Buffer, c);
        n += (chunk as Buffer).length;
      }
      if (c >>> 0 !== crc || n !== usize) throw new Error(`${name}: checksum mismatch`);
      result.push({ name, size: usize });
    }
    return result;
  } finally {
    await fh.close();
  }
}
