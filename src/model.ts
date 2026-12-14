export type Part = {
  id: string;
  model: string;
  cat: string;
  bins: Record<string, number>;
  min: number;
  price: number;
  demo?: boolean;
  [k: string]: any;
};
export type DB = import("./lab").Lab & {
  imports?: string[];
  rev?: string;
  version: number;
  parts: Part[];
  logs: any[];
  orders: any[];
  cats: Record<string, string>;
  places: string[];
  dark: boolean;
  user: string;
};
export const uid = () => crypto.randomUUID();
export const today = (d = new Date()) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const sum = (p?: Part) =>
  Object.values(p?.bins || {}).reduce((s, n) => s + n, 0);
export const locationOf = (p: Part) =>
  Object.entries(p.bins)
    .map(([l, n]) => l + (Object.keys(p.bins).length > 1 ? " ×" + n : ""))
    .join("、");
export const blank = (cat = "其他"): Part => ({
  id: uid(),
  model: "",
  cat,
  bins: { 未指定: 0 },
  min: 0,
  price: 0,
  date: today(),
});
export const integer = (n: any) => Number.isSafeInteger(n) && n >= 0;
export function check(p: Part) {
  if (
    typeof p.bins !== "object" ||
    Array.isArray(p.bins) ||
    !p.model?.trim() ||
    !p.cat?.trim() ||
    !integer(p.min) ||
    !Number.isFinite(p.price) ||
    p.price < 0 ||
    !Object.keys(p.bins).length ||
    !Object.entries(p.bins).every(([k, v]) => k.trim() && integer(v)) ||
    !integer(sum(p))
  )
    throw Error("请检查型号、分类、单价和各位置数量");
  for (const k of ["url", "sheet", "image"])
    if (
      p[k] &&
      !/^https?:\/\/\S+$/i.test(p[k]) &&
      !(k === "image" && /^data:image\/(png|jpeg|webp);base64,/.test(p[k]))
    )
      throw Error("请使用有效的 HTTP 或 HTTPS 链接");
}
export function post(
  d: DB,
  p: Part,
  type: string,
  project = "",
  note = "",
  at = Date.now(),
  cost = p.price,
) {
  check(p);
  const i = d.parts.findIndex((x) => x.id === p.id),
    old = d.parts[i],
    before = sum(old),
    after = sum(p);
  if (i < 0) d.parts.unshift(p);
  else d.parts[i] = p;
  for (const l of Object.keys(p.bins))
    if (!d.places.includes(l)) d.places.push(l);
  if (!Object.hasOwn(d.cats, p.cat))
    Object.defineProperty(d.cats, p.cat, {
      enumerable: true,
      configurable: true,
      writable: true,
      value: "",
    });
  if (
    !old ||
    type !== "手动调整" ||
    JSON.stringify(old.bins) !== JSON.stringify(p.bins)
  )
    d.logs.unshift({
      id: p.id,
      model: p.model,
      ...(type === "采购入库"
        ? { brand: p.brand, platform: p.platform, purchaseDate: p.date }
        : {}),
      demo: !!p.demo,
      type,
      at,
      before,
      after,
      delta: after - before,
      project,
      note,
      price: cost,
      amount: type === "采购入库" ? (after - before) * cost : 0,
    });
}
export const key = (s = "") => s.trim().toLowerCase();
export function norm(s = "") {
  return s
    .normalize("NFKC")
    .replace(/μ/g, "u")
    .replace(
      /(\d+)([kKRM])(\d+)\b/g,
      (_, a, k, b) => a + "." + b + (k === "R" ? "" : k) + "Ω",
    )
    .replace(
      /(\d+(?:\.\d+)?)\s*([pnuUmkKMG]?)(Ω|ohm|[FfHh])/gi,
      (_, n, u, b) =>
        Number(
          (
            +n *
            10 **
              ({ p: -12, n: -9, u: -6, U: -6, m: -3, k: 3, K: 3, M: 6, G: 9 }[
                u
              ] || 0)
          ).toPrecision(10),
        ) + (/^[fh]$/i.test(b) ? b : "Ω"),
    )
    .toLowerCase()
    .replace(/\s/g, "");
}
export const spec = (p: Part) =>
  [p.spec, ...Object.values(p.params || {})].filter(Boolean).join(" · ");
export function matches(p: Part, q: string) {
  const s = norm(
    [
      p.model,
      p.name,
      p.brand,
      p.cat,
      p.pkg,
      spec(p),
      p.code,
      p.tags,
      p.project,
      p.note,
      locationOf(p),
    ].join("|"),
  );
  return q
    .trim()
    .split(/\s+/)
    .every(
      (t) =>
        s.includes(norm(/^\d+(?:\.\d+)?[kK]$/.test(t) ? t + "Ω" : t)) ||
        s.replace(/[-_]/g, "").includes(norm(t).replace(/[-_]/g, "")),
    );
}
export function similar(a: Part, b: Part) {
  if (a.id === b.id) return "";
  if (key(a.model) && key(a.model) === key(b.model))
    return key(a.pkg) !== key(b.pkg) ? "同型号 · 封装不同或未填" : "相同型号";
  if (key(a.code) && key(a.code) === key(b.code)) return "立创编号相同";
  const values = (p: Part) =>
    [p.spec, ...Object.values(p.params || {}), p.model]
      .filter(Boolean)
      .flatMap((v) => norm(String(v)).split(/[·,，/|]/));
  if (values(a).some((v) => /\d/.test(v) && values(b).includes(v)))
    return "参数相似";
  const x = key(a.model).replace(/[-_ ]/g, ""),
    y = key(b.model).replace(/[-_ ]/g, "");
  return Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))
    ? "近似型号"
    : "";
}
export const need = (o: any, p?: Part) => Math.max(0, o.want - sum(p));
export function seed(demo = true): DB {
  const cats = Object.fromEntries(
    "电阻 电容 电感 二极管 三极管 MOSFET IGBT 运算放大器 电源管理芯片 栅极驱动芯片 单片机MCU 数字逻辑芯片 传感器 晶振 继电器 接插件 开关与按键 显示器件 开发板 功能模块 PCB及焊接耗材 工具与仪器 其他"
      .split(" ")
      .map((c) => [c.replace("单片机MCU", "单片机 MCU"), ""]),
  );
  Object.assign(cats, {
    电阻: "阻值,精度,功率",
    电容: "容值,耐压,介质类型",
    电感: "感值,饱和电流,额定电流,直流电阻",
    MOSFET: "沟道类型,耐压,额定电流,导通电阻",
    "单片机 MCU": "内核,主频,Flash,RAM",
  });
  const places = [
    "未指定",
    "元件柜 A / A01",
    "元件柜 A / A02",
    "元件柜 B / B01",
    "元件柜 B / B02",
    "贴片元件盒",
    "开发板收纳箱",
    "实验室工具箱",
  ];
  const d: DB = {
    version: 1,
    user: demo ? "演示用户" : "我的实验室",
    parts: [],
    logs: [],
    orders: [],
    places,
    cats,
    dark: false,
  };
  if (!demo) {
    d.places = ["未指定"];
    return d;
  }
  const rows: any[][] = [
    [
      "STM32F103C8T6",
      "单片机 MCU",
      "LQFP-48",
      12,
      11.8,
      1,
      "ST",
      "Cortex-M3",
      "微控制器",
    ],
    [
      "IRFZ44N",
      "MOSFET",
      "TO-220",
      6,
      3.5,
      3,
      "Infineon",
      "N 沟道",
      "功率场效应管",
    ],
    [
      "LM2596S-ADJ",
      "电源管理芯片",
      "TO-263",
      18,
      4.9,
      2,
      "TI",
      "可调",
      "降压芯片",
    ],
    ["1N4148", "二极管", "DO-35", 120, 0.08, 4, "onsemi", "开关", "开关二极管"],
    [
      "100nF",
      "电容",
      "0603",
      350,
      0.03,
      5,
      "Murata",
      "100nF · ±10% · 50V",
      "陶瓷电容",
    ],
    [
      "10kΩ",
      "电阻",
      "0603",
      500,
      0.02,
      5,
      "Yageo",
      "10kΩ · ±1% · 125mW",
      "厚膜电阻",
    ],
    ["220μH", "电感", "直插", 5, 2.8, 4, "", "220μH · ±20%", "功率电感"],
    [
      "IRS2104S",
      "栅极驱动芯片",
      "SOIC-8",
      3,
      5.4,
      2,
      "Infineon",
      "",
      "半桥驱动",
    ],
    ["LM358", "运算放大器", "DIP-8", 24, 1.2, 1, "TI", "", "双运放"],
    ["ESP32-WROOM-32", "功能模块", "SMD", 14, 16, 6, "Espressif"],
    ["STM32F407VGT6", "单片机 MCU", "LQFP-100", 8, 36, 1, "ST"],
    ["ATmega328P", "单片机 MCU", "DIP-28", 15, 13, 1, "Microchip"],
    ["NE555", "其他", "DIP-8", 30, 0.7, 2, "TI"],
    ["AMS1117-3.3", "电源管理芯片", "SOT-223", 42, 0.32, 2, ""],
    ["AO3400", "MOSFET", "SOT-23", 85, 0.26, 3, "AOS"],
    ["SS14", "二极管", "SMA", 64, 0.18, 4, ""],
    [
      "4K7",
      "电阻",
      "0805",
      180,
      0.03,
      5,
      "示例品牌",
      "4.7kΩ · ±1% · 125mW",
      "厚膜电阻",
    ],
    ["10μF", "电容", "0805", 80, 0.16, 5, "示例品牌", "10μF · ±10% · 16V"],
    ["22pF", "电容", "0603", 90, 0.05, 5, "示例品牌", "22pF · ±5% · 50V"],
    ["1kΩ", "电阻", "0603", 120, 0.02, 5, "示例品牌", "1kΩ · ±1% · 100mW"],
    ["CH32V003", "单片机 MCU", "TSSOP-20", 20, 1.5, 1, "WCH"],
  ];
  rows
    .reverse()
    .forEach(([model, cat, pkg, n, price, l, brand, spec, name], i) => {
      const at = Date.now() - (rows.length - i) * 86400000;
      post(
        d,
        {
          ...blank(cat),
          model,
          pkg,
          price,
          brand,
          spec,
          name,
          demo: true,
          min: 7,
          bins: { [places[l]]: n },
          date: today(new Date(at)),
        },
        "采购入库",
        "",
        "",
        at,
      );
    });
  for (const [i, n] of [
    [4, 50],
    [8, 4],
    [0, 2],
  ]) {
    const p = d.parts[i];
    post(
      d,
      { ...p, bins: { [Object.keys(p.bins)[0]]: sum(p) - n } },
      "项目领用",
      "实验板",
      "",
      Date.now() - (i + 1) * 3600000,
    );
  }
  const cap = d.parts[4];
  post(
    d,
    {
      ...cap,
      id: uid(),
      brand: "示例品牌",
      model: "MLCC-104K",
      bins: { [places[2]]: 50 },
      price: 0.025,
      platform: "示例商城",
      date: today(),
    },
    "采购入库",
  );
  for (const model of ["IRFZ44N", "IRS2104S", "LM358"]) {
    const p = d.parts.find((x) => x.model === model)!;
    d.orders.push({
      ...blank(p.cat),
      model,
      price: p.price,
      link: p.id,
      pkg: p.pkg,
      want: 30,
      state: "待采购",
      project: "实验板",
      demo: true,
    });
  }
  return d;
}
