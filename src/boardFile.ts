import { isCloudFile, type BoardFile } from "./lab";

async function digest(bytes: Uint8Array<ArrayBuffer>) {
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function boardBytes(file: BoardFile, signal?: AbortSignal) {
  let bytes: Uint8Array<ArrayBuffer>;
  if (isCloudFile(file.data)) {
    const res = await fetch(file.data, {
      redirect: "error",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(120000)])
        : AbortSignal.timeout(120000),
    });
    if (!res.ok) throw Error("无法读取工程附件，请重新同步。");
    bytes = new Uint8Array(await res.arrayBuffer());
  } else {
    const raw = atob(file.data);
    bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  }
  if ((await digest(bytes)) !== file.sha256)
    throw Error("工程附件校验失败，请检查备份或重新同步。");
  return bytes;
}
export async function attachBoard(file: File): Promise<BoardFile> {
  if (!/\.epro2$/i.test(file.name) || file.size > 8 * 1024 * 1024)
    throw Error("请选择不超过 8 MB 的 .epro2 工程");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 80 || bytes[1] !== 75 || bytes[2] !== 3 || bytes[3] !== 4)
    throw Error("工程压缩包格式无效");
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768)
    binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { name: file.name, data: btoa(binary), sha256: await digest(bytes) };
}
