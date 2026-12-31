/**
 * Minimal ZIP reader with no dependencies. Supports stored (0) and deflate (8)
 * entries, which covers ZIPs made by Windows, macOS, Google Drive and Python.
 */

export interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  localHeaderOffset: number;
}

function u16(b: Uint8Array, o: number) {
  return (b[o] ?? 0) | ((b[o + 1] ?? 0) << 8);
}
function u32(b: Uint8Array, o: number) {
  return ((b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16) | ((b[o + 3] ?? 0) << 24)) >>> 0;
}

export function listZipEntries(buf: Uint8Array): ZipEntry[] {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (u32(buf, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Bu ZIP fayl emas yoki fayl buzilgan");
  const count = u16(buf, eocd + 10);
  let p = u32(buf, eocd + 16);
  const dec = new TextDecoder();
  const out: ZipEntry[] = [];
  for (let i = 0; i < count; i++) {
    if (u32(buf, p) !== 0x02014b50) throw new Error("ZIP katalogi buzilgan");
    const method = u16(buf, p + 10);
    const compressedSize = u32(buf, p + 20);
    const nameLen = u16(buf, p + 28);
    const extraLen = u16(buf, p + 30);
    const commentLen = u16(buf, p + 32);
    const localHeaderOffset = u32(buf, p + 42);
    const name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
    out.push({ name, method, compressedSize, localHeaderOffset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

export async function readZipEntry(buf: Uint8Array, e: ZipEntry): Promise<Uint8Array> {
  const o = e.localHeaderOffset;
  if (u32(buf, o) !== 0x04034b50) throw new Error(`ZIP yozuvi buzilgan: ${e.name}`);
  const start = o + 30 + u16(buf, o + 26) + u16(buf, o + 28);
  const data = buf.slice(start, start + e.compressedSize);
  if (e.method === 0) return data;
  if (e.method === 8) {
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error(`Qo'llab-quvvatlanmaydigan siqish usuli (${e.method}): ${e.name}`);
}

/** Returns every file in the ZIP by its path. Folders and macOS metadata are skipped. */
export async function unzip(buf: Uint8Array): Promise<Map<string, Uint8Array>> {
  const files = new Map<string, Uint8Array>();
  for (const e of listZipEntries(buf)) {
    if (e.name.endsWith("/") || e.name.startsWith("__MACOSX/")) continue;
    files.set(e.name, await readZipEntry(buf, e));
  }
  return files;
}
