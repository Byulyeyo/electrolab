import { norm, type Part } from "./model.ts";

export function bySpec(p: Part) {
  return ["电阻", "电容", "电感"].includes(p.cat);
}
export function paramFields(cat: string, custom = "") {
  const base =
    {
      电阻: ["阻值", "精度", "功率", "工艺"],
      电容: ["容值", "误差", "耐压", "介质类型"],
      电感: ["感值", "误差", "饱和电流", "额定电流", "直流电阻"],
    }[cat] || [];
  return [
    ...new Set([
      ...base,
      ...custom
        .split(/[,，]/)
        .map((x) => x.trim())
        .filter(Boolean),
    ]),
  ] as string[];
}
const clean = (s = "") =>
  s.normalize("NFKC").replace(/\s/g, "").replace(/μ/g, "u");
const tidy = (s = "") => clean(s).toLowerCase();
export function describe(p: Part) {
  const a = p.params || {},
    r = p.cat === "电阻",
    c = p.cat === "电容";
  const text = [
    p.spec,
    /^\d+(?:\.\d+)?\s*(?:[kKmM]?Ω|[pnuμµm]?[FfHh]|[kKR]\d+)$/.test(p.model)
      ? p.model
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  const pattern = r
    ? /\d+(?:\.\d+)?\s*[kKmM]?Ω|\b\d+[kKR]\d+\b/i
    : c
      ? /\d+(?:\.\d+)?\s*[pnuμµm]?F/i
      : /\d+(?:\.\d+)?\s*[nuμµm]?H/i;
  let value = clean(
    a[r ? "阻值" : c ? "容值" : "感值"] || text.match(pattern)?.[0] || "",
  );
  if (r)
    value = value
      .replace(
        /^(\d+)([kKR])(\d+)$/,
        (_, i, k, f) => i + "." + f + (k === "R" ? "" : k) + "Ω",
      )
      .replace(/^(\d+(?:\.\d+)?[kKmM]?)$/, "$1Ω")
      .replace("KΩ", "kΩ");
  else value = value.replace("u", "μ");
  let tol = clean(
    a.误差 ||
      a.精度 ||
      a.容差 ||
      p.spec?.match(/±?\s*\d+(?:\.\d+)?\s*%/)?.[0] ||
      "",
  );
  if (/^\d+(?:\.\d+)?%?$/.test(tol))
    tol = "±" + Number(tol.replace("%", "")) + "%";
  const rating = clean(
    (r ? a.功率 : c ? a.耐压 : a.额定电流) ||
      p.spec?.match(
        r
          ? /\d+(?:\.\d+)?\s*m?W/i
          : c
            ? /\d+(?:\.\d+)?\s*V/i
            : /\d+(?:\.\d+)?\s*m?A/i,
      )?.[0] ||
      "",
  );
  const tech =
    (r ? a.工艺 : c ? a.介质类型 : a.类型) ||
    [p.name, p.spec]
      .join(" ")
      .match(
        r
          ? /厚膜|薄膜|金属膜|碳膜|绕线/
          : c
            ? /X[57]R|C0G|NP0|铝电解|钽电容|薄膜|陶瓷|固态/i
            : /环型|工字|屏蔽/,
      )?.[0] ||
    "";
  const extras = Object.entries(a)
    .filter(
      ([k, v]) =>
        v &&
        ![
          "阻值",
          "容值",
          "感值",
          "精度",
          "误差",
          "容差",
          "工艺",
          "介质类型",
          r ? "功率" : c ? "耐压" : "额定电流",
        ].includes(k),
    )
    .sort();
  const info = [rating, tech, ...extras.map(([k, v]) => k + " " + v)]
    .filter(Boolean)
    .join(" · ");
  const pkg = tidy(p.pkg);
  const ratingKey =
    r && /^\d+(\.\d+)?m?W$/i.test(rating)
      ? Math.round(parseFloat(rating) * (/mw/i.test(rating) ? 1e3 : 1e6))
      : tidy(rating);
  const ready =
    value && tol && pkg && rating && (r || c || (a.饱和电流 && a.直流电阻));
  const groupKey = ready
    ? JSON.stringify([
        p.cat,
        !!p.demo,
        norm(value),
        pkg,
        tol,
        ratingKey,
        tidy(tech),
        extras,
      ])
    : "single:" + p.id;
  return { value: value || p.model, tol: tol || "误差未填", info, groupKey };
}
// A group is a read-only projection. Only source parts may be passed to post().
export function grouped(parts: Part[]) {
  const index = new Map<string, any>();
  for (const p of parts) {
    if (!bySpec(p)) {
      index.set("model:" + p.id, p);
      continue;
    }
    const desc = describe(p);
    if (!index.has(desc.groupKey))
      index.set(desc.groupKey, {
        ...p,
        ...desc,
        id: desc.groupKey,
        members: [],
        bins: Object.create(null),
        min: 0,
      });
    const row = index.get(desc.groupKey);
    row.members.push(p);
    row.min += p.min;
    for (const [loc, n] of Object.entries(p.bins))
      row.bins[loc] = (row.bins[loc] || 0) + n;
  }
  return [...index.values()];
}
export const brandCount = (p) =>
  new Set(p.members.map((x) => tidy(x.brand)).filter(Boolean)).size;
export const members = (p) => p.members || [p];
export function history(d, part) {
  return d.logs
    .filter((l) => l.type === "采购入库" && l.id === part.id)
    .map((l) => ({
      ...l,
      brand: l.brand ?? part.brand,
      platform: l.platform ?? part.platform,
      date:
        l.purchaseDate ||
        new Date(l.at).toLocaleDateString("sv-SE", {
          timeZone: "Asia/Shanghai",
        }),
    }));
}
