import { get, set } from "idb-keyval";
import { seed, uid, type DB } from "./model";
import { mergeFavorites, mergePortfolio } from "./lab";
const url = "/api/inventory";
const original = "electrolab:1";
const linked = "electrolab:cloud:migrated";
const revisions = new WeakMap<DB, number>();
export let previous: DB | undefined;
export let provisional = false;
export let updated = 0;
export let migrated = false;
export const version = (d: DB) => revisions.get(d) ?? 0;
async function request(init: RequestInit, full = false) {
  const reading = !init.method && !full;
  const r = await fetch(reading ? url + "?view=compact" : url, {
    ...init,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(reading ? 45000 : 120000),
  });
  if (r.status === 304) return null;
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw Error("登录已过期，请重新打开个人站点");
  const body = await r.json();
  if (!r.ok)
    throw Object.assign(Error(body.error || "云端请求失败"), {
      status: r.status,
    });
  return body;
}
function adopt(result) {
  const data: DB = result.data ?? seed(false);
  revisions.set(data, result.revision);
  provisional = !!result.provisional;
  updated = result.updated || 0;
  return data;
}
export async function writeCloud(old: DB, next: DB) {
  if (!revisions.has(old)) throw Error("请先刷新库存");
  next.rev = uid();
  const result = await request({
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-ElectroLab": "1",
      "If-Match": '"' + version(old) + '"',
    },
    body: JSON.stringify(next),
  });
  revisions.set(next, result.revision);
  updated = result.updated;
  provisional = false;
}
export async function acknowledgeLocal() {
  await set(linked, true);
  previous = undefined;
}
export async function loadCloud() {
  const [remote, local, done] = await Promise.all([
    request({}),
    get<DB>(original),
    get(linked),
  ]);
  let current = adopt(remote);
  let changes: DB | undefined;
  if (remote.pendingFavorites?.length || remote.pendingRemoval) {
    const existing = current.favorites ?? [];
    const target = remote.pendingRemoval;
    const retained = target
      ? existing.filter(
          (item) =>
            item.id !== target.id ||
            item.kind !== target.kind ||
            item.title !== target.title,
        )
      : existing;
    const favorites = mergeFavorites(retained, remote.pendingFavorites ?? []);
    if (
      retained.length !== existing.length ||
      favorites.length !== retained.length
    ) {
      changes = { ...current, favorites };
    }
  }
  if (remote.pendingPortfolio) {
    const merged = mergePortfolio(changes ?? current, remote.pendingPortfolio);
    if (
      merged.works.length !== (current.works?.length ?? 0) ||
      merged.projects.length !== (current.projects?.length ?? 0)
    )
      changes = merged as DB;
  }
  if (changes) {
    try {
      await writeCloud(current, changes);
      current = changes;
    } catch (error) {
      if (error.status === 409) current = adopt(await request({}));
      else
        alert("资料同步未完成，原有资料仍可查看。请刷新重试。" + error.message);
    }
  }
  if (
    done ||
    !local ||
    !(
      local.parts.length ||
      local.logs.length ||
      local.orders.length ||
      local.imports?.length ||
      local.rev
    )
  )
    return current;
  // Keep the original browser database intact. A live cloud revision always wins over automatic migration.
  if (remote.revision && !remote.provisional) {
    if (local.rev && current.rev === local.rev) await acknowledgeLocal();
    else previous = local;
    return current;
  }
  const copy = structuredClone(local);
  try {
    await writeCloud(current, copy);
  } catch (e) {
    if (e.status !== 409) throw e;
    previous = local;
    return adopt(await request({}));
  }
  await acknowledgeLocal();
  migrated = true;
  return copy;
}
export async function pollCloud(current: DB) {
  return request({
    headers: { "If-None-Match": '"' + version(current) + '"' },
  });
}
export function acceptCloud(current: DB, result: any) {
  return result && result.revision > version(current) ? adopt(result) : current;
}
export async function exportSnapshot(d: DB, name: string) {
  if (version(d)) {
    try {
      const result = await request({}, true);
      if (result.revision !== version(d))
        throw Error("版本已变化，请同步后重试");
      d = result.data;
    } catch (e) {
      alert("未能下载完整备份，请重试。" + e.message);
      return;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(d)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
