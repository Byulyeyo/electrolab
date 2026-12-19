import test from "node:test";
import {
  mergeFavorites,
  mergePortfolio,
  emptyWork,
  trackRows,
  putEntry,
  removeEntry,
  readWorks,
  validateLab,
} from "./src/lab.ts";
import assert from "node:assert/strict";
import {
  seed,
  sum,
  post,
  need,
  norm,
  matches,
  similar,
  blank,
} from "./src/model.ts";
test("单位归一和查重", () => {
  for (const [a, b] of [
    ["100nF", "0.1μF"],
    ["220uH", "220μH"],
    ["4K7", "4.7kΩ"],
  ]) {
    assert.equal(norm(a), norm(b));
    assert.ok(similar({ ...blank(), model: a }, { ...blank(), model: b }));
  }
  assert.ok(seed().parts.some((p) => matches(p, "stm32 48")));
});
test("多位置库存、采购缺口与负库存拦截", () => {
  let d = seed(),
    p = d.parts.find((x) => x.model === "IRFZ44N");
  assert.equal(need({ want: 10 }, p), 4);
  post(d, { ...p, bins: { A: 2, B: 4 } }, "库存盘点");
  assert.equal(sum(d.parts.find((x) => x.id === p.id)), 6);
  assert.throws(() => post(d, { ...p, bins: { A: -1, B: 4 } }, "项目领用"));
  assert.equal(sum(d.parts.find((x) => x.id === p.id)), 6);
  post(d, { ...p, bins: { A: 2, B: 8 } }, "采购入库");
  assert.equal(d.logs[0].delta, 4);
  assert.equal(d.logs[0].amount, 14);
});
import { grouped, history } from "./src/groups.ts";
test("个人版从空库存开始，演示版独立生成", () => {
  const a = seed(false),
    b = seed(true);
  assert.equal(a.parts.length + a.logs.length + a.orders.length, 0);
  assert.ok(b.parts.length && b.orders.length && b.logs.length);
  assert.ok([...b.parts, ...b.logs, ...b.orders].every((p) => p.demo));
  assert.ok(grouped(b.parts).some((p) => p.members?.length === 2));
});
test("同规格跨品牌汇总，保留型号与采购历史", () => {
  const d = seed(false),
    a = {
      ...blank("电容"),
      model: "A",
      pkg: "0603",
      brand: "示例一",
      price: 0.04,
      params: { 容值: "100nF", 耐压: "50V", 误差: "±10%" },
      bins: { 抽屉: 100 },
    };
  post(d, a, "采购入库");
  const b = {
    ...a,
    id: "different",
    model: "B",
    brand: "另一品牌",
    price: 0.08,
    params: { 容值: "0.1μF", 耐压: "50 V", 误差: "10%" },
    spec: "",
    bins: { 抽屉: 12 },
  };
  post(d, b, "采购入库");
  let g = grouped([a, b]);
  assert.equal(g.length, 1);
  assert.equal(sum(g[0]), 112);
  assert.equal(history(d, a)[0].price, 0.04);
  assert.equal(history(d, b)[0].price, 0.08);
  assert.equal(sum(a), 100);
  for (const changes of [
    { pkg: "0805" },
    { params: { ...b.params, 误差: "5%" } },
    { params: { ...b.params, 耐压: "25V" } },
    { params: { ...b.params, 介质类型: "C0G" } },
    { params: { 容值: "100nF" } },
  ])
    assert.equal(grouped([a, { ...b, ...changes }]).length, 2);
  assert.equal(grouped(d.parts).length, 1);
});
test("不同工艺、功率、精度不合并，芯片按型号显示", () => {
  const p = {
      ...blank("电阻"),
      model: "R1",
      pkg: "0805",
      name: "厚膜电阻",
      params: { 阻值: "10kΩ", 功率: "125mW", 精度: "±1%" },
    },
    chip = seed().parts.find((x) => x.cat === "单片机 MCU");
  const b = {
    ...p,
    id: "other",
    brand: "其他",
    params: { ...p.params, 阻值: "10000Ω", 功率: "0.125W" },
  };
  assert.equal(grouped([p, b]).length, 1);
  assert.equal(grouped([p, { ...b, name: "薄膜电阻" }]).length, 2);
  for (const params of [{ 精度: "±0.1%" }, { 功率: "250mW" }])
    assert.equal(
      grouped([p, { ...b, params: { ...b.params, ...params } }]).length,
      2,
    );
  assert.equal(grouped([chip])[0], chip);
});
test("旧备份兼容，项目与作品空白初始化，改名和删除保留物料流水", () => {
  const d = seed(),
    p = {
      title: "实验板",
      id: "check",
      summary: "",
      tags: "",
      role: "",
      status: "进行中",
      results: "",
      start: "",
      end: "",
      link: "",
      featured: false,
      notes: [],
    };
  validateLab(d);
  assert.ok(!d.projects && !d.profile && !d.works);
  putEntry(d, "projects", p);
  d.works = readWorks(
    JSON.stringify([1, 2, 3, 4].map((n) => ({ title: "测试" + n }))),
    d,
    p.id,
  );
  assert.equal(d.works.length, 4);
  assert.throws(() => readWorks('[{"title":"测试1"}]', d, p.id));
  assert.throws(() =>
    readWorks('[{"title":"链接","link":"javascript:void(0)"}]', d, p.id),
  );
  putEntry(d, "projects", { ...p, title: "新名称" });
  assert.equal(d.orders[0].project, "新名称");
  const copy = JSON.parse(JSON.stringify(d));
  validateLab(copy);
  const beforeDelete = structuredClone(copy);
  removeEntry(copy, "projects", p.id);
  assert.ok(copy.works.every((w) => !w.projectId));
  assert.deepEqual(copy.logs, beforeDelete.logs);
  assert.deepEqual(copy.parts, beforeDelete.parts);
});
test("兴趣收藏兼容旧备份，支持保存编辑、校验及独立删除", () => {
  const db = seed();
  validateLab(db);
  assert.equal(db.favorites, undefined);
  const star = {
    kind: "star",
    id: "1",
    title: "测试",
    subtitle: "",
    highlight: "",
    summary: "",
    photo: "",
    tags: "",
    link: "",
    featured: false,
  };
  putEntry(db, "favorites", star);
  putEntry(db, "favorites", { ...star, id: "2", kind: "album" });
  putEntry(db, "favorites", { ...star, featured: true });
  const copy = JSON.parse(JSON.stringify(db));
  validateLab(copy);
  assert.equal(copy.favorites.length, 2);
  assert.equal(copy.favorites[1].featured, true);
  removeEntry(copy, "favorites", "1");
  assert.equal(copy.favorites[0].kind, "album");
  assert.equal(copy.favorites.length, 1);
  for (const patch of [
    { kind: "bad" },
    { title: " " },
    { link: "javascript:void(0)" },
    { photo: "bad" },
  ])
    assert.throws(() => validateLab({ favorites: [{ ...star, ...patch }] }));
});
test("专辑曲目可选，允许纯文字与 HTTP 音频，拒绝不安全链接", () => {
  assert.deepEqual(trackRows(), []);
  const rows = trackRows("序曲\n日光 | 03:00 | https://example.org/a.mp3");
  assert.equal(rows[0].url, "");
  assert.equal(rows[1].title, "日光");
  assert.equal(rows[1].duration, "03:00");
  assert.throws(() => trackRows("歌名 || javascript:alert(1)"));
  assert.throws(() => trackRows(" | 00:00 | https://example.org"));
});
test("收藏合并保护已编辑资料并区分同名专辑", () => {
  const original = {
    id: "a",
    title: "Album",
    subtitle: "Group",
    kind: "album",
    description: "保留",
    summary: "",
    link: "",
    photo: "",
    highlight: "",
    tags: "",
    featured: false,
  };
  const result = mergeFavorites(
    [original],
    [
      { ...original, description: "忽略" },
      { ...original, id: "b", title: " album " },
      { ...original, id: "c", subtitle: "Another group" },
    ],
  );
  assert.deepEqual(
    result.map((x) => x.id),
    ["a", "c"],
  );
  assert.equal(result[0].description, "保留");
  assert.throws(() => mergeFavorites([], [{ ...original, description: 1 }]));
});
test("归档作品关联同名项目，重复合并不覆盖已编辑内容", () => {
  const project = {
    id: "new",
    title: "测试项目",
    status: "进行中",
    role: "",
    start: "",
    end: "",
    notes: [],
    results: "",
    summary: "",
    tags: "",
    link: "",
    featured: false,
  };
  const old = { ...project, id: "original", summary: "已有介绍" };
  const work = { ...emptyWork(), title: "测试板", projectId: project.id };
  const batch = { project, works: [work] };
  const result = mergePortfolio({ projects: [old] }, batch);
  assert.deepEqual(result.projects, [old]);
  assert.equal(result.works[0].projectId, old.id);
  assert.deepEqual(mergePortfolio(result, batch), result);
  assert.throws(() =>
    validateLab({
      works: [{ ...work, projectId: "", attachment: { name: "bad.exe" } }],
    }),
  );
});

import { signal } from "./src/signal.ts";
test("示波器正弦、方波和三角波在峰值与周期边界对应正确电压", () => {
  assert.equal(signal(0, 0.25, 50), 2);
  assert.equal(signal(0, 0.75, 50), -2);
  assert.deepEqual(
    [0, 0.5, 1].map((t) => signal(1, t, 50)),
    [2, -2, 2],
  );
  assert.deepEqual(
    [0, 0.25, 0.5, 0.75, 1].map((t) => signal(2, t, 50)),
    [-2, 0, 2, 0, -2],
  );
});
test("PWM 高电平宽度与占空比一致，跨周期重新触发", () => {
  for (const duty of [5, 35, 95]) {
    const samples = Array.from({ length: 100 }, (_, i) =>
      signal(3, (i + 0.5) / 100, duty),
    );
    assert.equal(samples.filter((v) => v === 3.3).length, duty);
    assert.equal(samples.filter((v) => v === 0).length, 100 - duty);
    assert.equal(signal(3, 1, duty), 3.3);
  }
});

import { zipSync, strToU8 } from "fflate";
import { parseProject } from "./src/epro.ts";
function sampleProject(records) {
  const text = records
    .map(
      ([type, id, data]) =>
        JSON.stringify({ type, id }) +
        "||" +
        (data ? JSON.stringify(data) : ""),
    )
    .join("|\r\n");
  return zipSync({
    "demo.epru": strToU8(text),
    "IMAGE/preview.webp": new Uint8Array(),
  });
}
const pcbHead = ["DOCHEAD", "", { docType: "PCB", uuid: "pcb" }];
const edge = [
  "POLY",
  "edge",
  { layerId: 11, path: ["R", 0, 0, 400, 200, 0, 12] },
];
test("工程拆解按封装旋转映射焊盘，关联网络并区分顶底走线与已删除记录", () => {
  const segment = {
    startX: 90,
    startY: -30,
    endX: 150,
    endY: -30,
    width: 8,
    netName: "SIG",
  };
  const board = parseProject(
    sampleProject([
      ["DOCHEAD", "", { docType: "FOOTPRINT", uuid: "fp" }],
      [
        "PAD",
        "pin",
        {
          hole: { holeType: "ROUND", width: 0, height: 0 },
          centerX: 20,
          centerY: 10,
          padAngle: 90,
          layerId: 1,
          defaultPad: { padType: "RECT", width: 8, height: 10 },
        },
      ],
      pcbHead,
      edge,
      ["COMPONENT", "a", { x: 100, y: -50, angle: 90, layerId: 1 }],
      ["ATTR", "att", { parentId: "a", key: "Footprint", value: "fp" }],
      [
        "PAD_NET",
        JSON.stringify(["PAD_NET", "a", "1", "pin"]),
        { padNet: "SIG" },
      ],
      ["LINE", "old"],
      ["LINE", "top", { ...segment, layerId: 1 }],
      ["LINE", "bottom", { ...segment, layerId: 2 }],
      [
        "VIA",
        "via",
        {
          centerX: 150,
          centerY: -30,
          holeDiameter: 6,
          viaDiameter: 12,
          netName: "SIG",
        },
      ],
      ["POURED", JSON.stringify(["POURED", "deleted"]), { pourFill: [] }],
      ["POUR", "ground", { layerId: 2, netName: "GND" }],
      ["POURED", JSON.stringify(["POURED", "ground"]), { pourFill: [] }],
    ]),
  );
  assert.deepEqual(
    board.tracks.map((t) => t.layerId),
    [1, 2],
  );
  const pad = board.pads[0];
  assert.equal(pad.hole, undefined);
  assert.deepEqual([pad.x, pad.y, pad.angle, pad.net], [90, -30, 180, "SIG"]);
  assert.equal(board.vias[0].centerX, 150);
  assert.deepEqual(board.names, ["GND", "SIG"]);
  assert.equal(board.copper.length, 1);
});
test("缺少板框、多板或损坏的工程明确报错", () => {
  assert.throws(() => parseProject(sampleProject([pcbHead])), /板框/);
  assert.throws(
    () => parseProject(sampleProject([pcbHead, edge, pcbHead])),
    /一块/,
  );
  assert.throws(() => parseProject(new Uint8Array([1, 2, 3])), /工程/);
});
