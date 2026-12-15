export const stages = ["计划中", "进行中", "已完成", "已暂停"];
export type Profile = {
  headline: string;
  about: string;
  skills: string;
  link: string;
  photo: string;
  organization: string;
};
export type Entry = {
  id: string;
  title: string;
  summary: string;
  tags: string;
  link: string;
  featured: boolean;
};
export type Project = Entry & {
  status: string;
  start: string;
  end: string;
  role: string;
  results: string;
  notes: { id: string; date: string; text: string }[];
};
export type BoardFile = { name: string; data: string; sha256: string };
export type Work = Entry & {
  attachment?: BoardFile;
  projectId: string;
  kind: string;
  version: string;
  date: string;
  design: string;
  tests: string;
  photo: string;
  source: string;
};
export type Favorite = Entry & {
  kind: "star" | "album";
  description?: string;
  tracks?: string;
  release?: string;
  subtitle: string;
  highlight: string;
  photo: string;
};
export type Lab = {
  favorites?: Favorite[];
  stockDark?: boolean;
  noMotion?: boolean;
  profile?: Profile;
  projects?: Project[];
  works?: Work[];
};
export const normName = (s: string) => s.trim().toLowerCase();
export function checkURL(url: string) {
  if (!url) return;
  const u = new URL(url);
  if (!["http:", "https:"].includes(u.protocol) || u.username || u.password)
    throw Error("请填写有效的 http 或 https 链接");
}
// Optional track rows use "title | duration | audio URL". Text-only rows are valid.
export function trackRows(text = "") {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title, duration = "", url = "", ...extra] = line
        .split("|")
        .map((s) => s.trim());
      if (!title || extra.length) throw Error("请检查曲目名称和分隔符");
      if (url) checkURL(url);
      return { title, duration, url };
    });
}
export const isCloudFile = (value: string) =>
  /^\/api\/inventory\?asset=[a-f0-9]{64}$/.test(value);
export function validateLab(db: Lab, allowReferences = false) {
  const projects = db.projects ?? [],
    works = db.works ?? [];
  function checkFields(obj, keys: string) {
    if (!obj || keys.split(" ").some((k) => typeof obj[k] !== "string"))
      throw Error("请检查介绍或项目资料格式");
    if ("link" in obj) checkURL(obj.link);
    if (
      obj.photo &&
      !(allowReferences && isCloudFile(obj.photo)) &&
      !/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(obj.photo)
    )
      throw Error("图片格式无效");
  }
  if (db.profile !== undefined)
    checkFields(db.profile, "headline about skills organization link photo");
  for (const rows of [projects, works, db.favorites ?? []]) {
    if (
      !Array.isArray(rows) ||
      new Set(rows.map((e) => e.id)).size !== rows.length
    )
      throw Error("请检查项目、作品或收藏编号");
    for (const x of rows) {
      checkFields(x, "id title summary tags link");
      if (!x.id || !x.title.trim() || typeof x.featured !== "boolean")
        throw Error("请检查标题和展示设置");
    }
  }
  if (new Set(projects.map((p) => normName(p.title))).size !== projects.length)
    throw Error("项目名称已存在");
  for (const p of projects) {
    checkFields(p, "role start end results status");
    if (!stages.includes(p.status) || !Array.isArray(p.notes))
      throw Error("项目状态或日志无效");
    if (p.start && p.end && p.start > p.end)
      throw Error("结束日期不能早于开始日期");
    for (const n of p.notes) checkFields(n, "date text id");
  }
  for (const f of db.favorites ?? []) {
    checkFields(f, "kind subtitle highlight photo");
    if (f.description !== undefined && typeof f.description !== "string")
      throw Error("收藏简介格式无效");
    if (f.release !== undefined && typeof f.release !== "string")
      throw Error("发行信息无效");
    if (f.tracks !== undefined) {
      if (typeof f.tracks !== "string") throw Error("曲目格式无效");
      trackRows(f.tracks);
    }
    if (!["star", "album"].includes(f.kind)) throw Error("收藏类型无效");
  }
  for (const w of works) {
    checkFields(w, "projectId kind version date design tests photo source");
    if (w.attachment !== undefined) {
      const a = w.attachment;
      if (
        !a ||
        typeof a.name !== "string" ||
        !/^[^\\/:*?"<>|\x00-\x1f]+\.epro2$/i.test(a.name) ||
        typeof a.data !== "string" ||
        (!(allowReferences && isCloudFile(a.data)) &&
          (!/^UEsD[A-Za-z0-9+/]+=*$/.test(a.data) ||
            a.data.length % 4 !== 0)) ||
        typeof a.sha256 !== "string" ||
        !/^[a-f0-9]{64}$/.test(a.sha256)
      )
        throw Error("工程附件格式无效");
    }
    if (w.projectId && !projects.some((p) => p.id === w.projectId))
      throw Error("关联项目不存在");
  }
}
export function putEntry(db, kind: "projects" | "works" | "favorites", record) {
  const rows = (db[kind] ??= []);
  const i = rows.findIndex((x) => x.id === record.id);
  if (i < 0) rows.unshift(record);
  else {
    const previous = rows[i];
    if (kind === "projects" && record.title !== previous.title) {
      for (const x of [...db.parts, ...db.logs, ...db.orders])
        if (x.project && normName(x.project) === normName(previous.title))
          x.project = record.title;
    }
    rows[i] = record;
  }
  validateLab(db, true);
}
export function removeEntry(db, kind, id) {
  db[kind] = db[kind].filter((x) => x.id !== id);
  if (kind === "projects")
    for (const w of db.works || []) if (w.projectId === id) w.projectId = "";
}
export const emptyWork = (): Work => ({
  id: crypto.randomUUID(),
  title: "",
  kind: "PCB",
  projectId: "",
  date: "",
  version: "",
  summary: "",
  design: "",
  tests: "",
  tags: "",
  link: "",
  source: "",
  photo: "",
  featured: false,
});
export function readWorks(text: string, db: Lab, projectId: string) {
  const raw = JSON.parse(text);
  if (!Array.isArray(raw) || !raw.length || raw.length > 100)
    throw Error("需要 1 至 100 条作品的 JSON 数组");
  const works = raw.map((v) => {
    const w = emptyWork();
    for (const k of [
      "title",
      "summary",
      "kind",
      "version",
      "date",
      "design",
      "tests",
      "tags",
      "link",
      "source",
      "photo",
    ]) {
      if (v[k] !== undefined) {
        if (typeof v[k] !== "string") throw Error("作品字段必须是文字");
        w[k] = v[k].trim();
      }
    }
    w.projectId = projectId;
    return w;
  });
  const seen = new Set(
    (db.works || []).map((w) =>
      JSON.stringify([w.projectId, normName(w.title), w.version]),
    ),
  );
  for (const w of works) {
    const key = JSON.stringify([w.projectId, normName(w.title), w.version]);
    if (seen.has(key)) throw Error("已有同项目、同名同版本作品：" + w.title);
    seen.add(key);
  }
  validateLab({ ...db, works }, true);
  return works;
}

// Only append new records. An edited item with the same ID always wins.
export function mergeFavorites(
  existing: Favorite[] = [],
  incoming: Favorite[],
) {
  validateLab({ favorites: incoming });
  const result = [...existing];
  for (const item of incoming) {
    if (
      !result.some(
        (prev) =>
          prev.id === item.id ||
          (prev.kind === item.kind &&
            normName(prev.title) === normName(item.title) &&
            (item.kind === "star" ||
              normName(prev.subtitle) === normName(item.subtitle))),
      )
    )
      result.push(item);
  }
  return result;
}

export function mergePortfolio(
  db: Lab,
  batch: { project: Project; works: Work[] },
) {
  const { project, works } = batch;
  validateLab({ projects: [project], works });
  const projects = [...(db.projects ?? [])];
  const parent = projects.find(
    (p) => p.id === project.id || normName(p.title) === normName(project.title),
  );
  if (!parent) projects.unshift(project);
  const projectId = parent?.id ?? project.id;
  const items = [...(db.works ?? [])];
  for (const item of works) {
    if (
      items.some(
        (w) =>
          w.id === item.id ||
          (item.attachment && item.attachment.sha256 === w.attachment?.sha256),
      )
    )
      continue;
    items.push({ ...item, projectId });
  }
  const result = { ...db, projects, works: items };
  validateLab(result, true);
  return result;
}
