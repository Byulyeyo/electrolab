// One owner-private workspace. Bind the first authenticated writer to its stable Sites ID.
const latest =
  "SELECT * FROM inventory_versions ORDER BY revision DESC LIMIT 1";
const options = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const reply = (value, status = 200) =>
  Response.json(value, { status, headers: options });
const denied = () => reply({ error: "请使用站点所有者账号登录" }, 403);
function valid(d) {
  return (
    d?.version === 1 &&
    Array.isArray(d.parts) &&
    Array.isArray(d.orders) &&
    Array.isArray(d.logs) &&
    Array.isArray(d.places) &&
    d.places.includes("未指定") &&
    d.cats &&
    typeof d.cats === "object" &&
    typeof d.user === "string" &&
    new Set(d.parts.map((p) => p.id)).size === d.parts.length &&
    d.parts.every(
      (p) =>
        typeof p.id === "string" &&
        typeof p.model === "string" &&
        p.bins &&
        Object.values(p.bins).every((n) => Number.isSafeInteger(n) && n >= 0),
    )
  );
}
// Full snapshots remain self-contained. Only the transport uses content references.
const mediaPrefix = "/api/inventory?asset=";
function mediaFields(data) {
  const fields = [];
  for (const item of [
    data.profile,
    ...(data.works || []),
    ...(data.favorites || []),
  ]) {
    if (item?.photo) fields.push([item, "photo"]);
    if (item?.attachment?.data) fields.push([item.attachment, "data"]);
  }
  return fields;
}
async function snapshot(db, head) {
  const { results } = await db
    .prepare(
      "SELECT payload FROM inventory_parts WHERE revision=? ORDER BY ordinal",
    )
    .bind(head.revision)
    .all();
  if (results.length !== head.pieces) throw Error("snapshot changed");
  return JSON.parse(results.map((x) => x.payload).join(""));
}
// Never cache a request, response or database handle. Check owner and current revision first.
let recent;
async function compact(db, head) {
  const key = JSON.stringify([
    head.owner,
    head.revision,
    head.updated,
    head.pieces,
  ]);
  if (head.owner && recent?.key === key && recent.until > Date.now())
    return recent;
  const data = await snapshot(db, head),
    media = new Map();
  for (const [item, field] of mediaFields(data)) {
    const value = item[field];
    if (
      field === "photo" &&
      !/^data:image\/(png|jpeg|webp);base64,/.test(value)
    )
      continue;
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(value),
    );
    const ref =
      mediaPrefix +
      Array.from(new Uint8Array(digest), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
    media.set(ref, { field, value });
    item[field] = ref;
  }
  const result = { key, data, media, until: Date.now() + 60000 };
  if (head.owner) recent = result;
  return result;
}
function serveMedia(entry) {
  if (!entry) return reply({ error: "附件已更新，请刷新" }, 404);
  const photo = entry.field === "photo";
  const value = entry.value;
  const bytes = atob(photo ? value.slice(value.indexOf(",") + 1) : value);
  const buffer = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) buffer[i] = bytes.charCodeAt(i);
  return new Response(buffer, {
    headers: {
      ...options,
      "Content-Type": photo
        ? value.slice(5, value.indexOf(";"))
        : "application/octet-stream",
    },
  });
}
export async function inventory(req, db, initialDigest = "", batch = null) {
  const { pathname, origin } = new URL(req.url);
  const bootstrap =
    pathname === "/api/initial" && req.method === "POST" && !!initialDigest;
  const user = req.headers.get("oai-authenticated-user-id");
  if (!bootstrap && (!user || pathname !== "/api/inventory")) return denied();
  if (req.headers.has("origin") && req.headers.get("origin") !== origin)
    return denied();
  if (
    req.method !== "GET" &&
    (!req.headers.get("content-type")?.startsWith("application/json") ||
      req.headers.get("x-electrolab") !== "1")
  )
    return denied();
  const head = await db.prepare(latest).first();
  if (head?.owner && head.owner !== user) return denied();
  const revision = head?.revision || 0;
  if (req.method === "GET") {
    if (req.headers.get("If-None-Match") === '"' + revision + '"')
      return new Response(null, { status: 304, headers: options });
    if (!head) return reply({ revision: 0, data: null });
    const params = new URL(req.url).searchParams;
    if (params.has("asset"))
      return serveMedia(
        (await compact(db, head)).media.get(mediaPrefix + params.get("asset")),
      );
    const data =
      params.get("view") === "compact"
        ? (await compact(db, head)).data
        : await snapshot(db, head);
    return reply({
      revision,
      provisional: !!head.provisional,
      updated: head.updated,
      // Pin the batch to one owner revision. Later deletions and restores stay final.
      pendingFavorites:
        head.owner && batch?.revision === revision
          ? batch.favorites
          : undefined,
      pendingPortfolio:
        head.owner && batch?.revision === revision
          ? batch.portfolio
          : undefined,
      pendingRemoval:
        head.owner && batch?.revision === revision ? batch.remove : undefined,
      data,
    });
  }
  if (!bootstrap && req.method !== "PUT") return reply({}, 405);
  let raw = await req.text();
  if (bootstrap) {
    // Optional one-use import: the private build pins only a digest, never the backup.
    const digest = Array.from(
      new Uint8Array(
        await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
    if (digest !== initialDigest) return denied();
  }
  const expected = bootstrap
    ? 0
    : Number(req.headers.get("If-Match")?.match(/^"(\d+)"$/)?.[1]);
  const conflict = () =>
    reply(
      {
        error: "另一台设备已更新库存，本次未写入。请关闭编辑窗口并同步后重试。",
      },
      409,
    );
  if (expected !== revision) return conflict();
  let d;
  try {
    d = JSON.parse(raw);
    if (!valid(d)) throw Error();
  } catch {
    return reply({ error: "库存格式无效" }, 400);
  }
  // Resolve references before persisting. Never save a partial or dangling snapshot.
  const refs = mediaFields(d).filter(([item, field]) =>
    String(item[field]).startsWith(mediaPrefix),
  );
  if (refs.length) {
    if (!head || bootstrap) return conflict();
    const { media } = await compact(db, head);
    for (const [item, field] of refs) {
      const entry = media.get(item[field]);
      if (entry?.field !== field) return conflict();
      item[field] = entry.value;
    }
    raw = JSON.stringify(d);
  }
  if (new TextEncoder().encode(raw).length > 12 * 1024 * 1024)
    return reply({ error: "库存超过 12 MB，请先将较大的图片改为链接" }, 413);
  const chunks = [];
  for (let i = 0; i < raw.length;) {
    let j = Math.min(i + 240000, raw.length);
    if (j < raw.length && /[\uD800-\uDBFF]/.test(raw[j - 1])) --j;
    chunks.push(raw.slice(i, j));
    i = j;
  }
  // D1 batch is atomic. A stale writer cannot insert an existing primary key.
  const next = revision + 1,
    now = Date.now();
  const statements = [
    db
      .prepare(
        "INSERT INTO inventory_versions(revision,owner,provisional,updated,pieces) VALUES(?,?,?,?,?)",
      )
      .bind(next, bootstrap ? "" : user, bootstrap ? 1 : 0, now, chunks.length),
    ...chunks.map((s, i) =>
      db
        .prepare(
          "INSERT INTO inventory_parts(revision,ordinal,payload) VALUES(?,?,?)",
        )
        .bind(next, i, s),
    ),
    db.prepare("DELETE FROM inventory_parts WHERE revision < ?").bind(next - 2),
    db
      .prepare("DELETE FROM inventory_versions WHERE revision < ?")
      .bind(next - 2),
  ];
  try {
    await db.batch(statements);
  } catch (e) {
    if ((await db.prepare(latest).first())?.revision !== revision)
      return conflict();
    throw e;
  }
  return reply({ revision: next, updated: now });
}
