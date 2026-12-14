import test from "node:test";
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
