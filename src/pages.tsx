import { bySpec, grouped, brandCount, members } from "./groups";
import { Brands, Purchases } from "./brands";
import { useState } from "react";
import {
  Plus,
  LayoutGrid,
  List,
  Trash2,
  SlidersHorizontal,
  Minus,
  Pencil,
} from "lucide-react";
import {
  blank,
  post,
  need,
  uid,
  locationOf,
  sum,
  key,
  matches,
  spec,
} from "./model";
import { PartName, Tag, empty, money, Logs } from "./home";
import { Select, fields } from "./forms";
const tags = (p) => p.tags?.split(/[,， ]+/).filter(Boolean) || [];
export function Inventory({
  d,
  filter,
  F,
  q,
  save,
  open,
  detail,
  remove,
}: any) {
  const [cards, C] = useState(() => window.innerWidth < 720),
    [ids, I] = useState([]);
  const all = d.parts,
    opts = (k) => [...new Set(all.map((x) => x[k]).filter(Boolean))];
  const choices = {
    cat: ["分类", Object.keys(d.cats)],
    brand: ["品牌", opts("brand")],
    pkg: ["封装", opts("pkg")],
    loc: ["存放位置", d.places],
    tags: ["标签", [...new Set(all.flatMap(tags))]],
    status: ["库存状态", ["库存不足", "有库存", "无库存"]],
    source: ["来源", ["我的库存", "演示"]],
  };
  const [mode, setMode] = useState("全部");
  const visible = all.filter(
    (p) =>
      matches(p, q) &&
      Object.keys(filter).every((k) => {
        let v = filter[k];
        return (
          !v ||
          (k === "others"
            ? !v.includes(p.cat)
            : k === "loc"
              ? Object.hasOwn(p.bins, v)
              : k === "tags"
                ? tags(p).includes(v)
                : k === "status"
                  ? true
                  : k === "source"
                    ? !!p.demo === (v === "演示")
                    : p[k] === v)
        );
      }),
  );
  const groups = grouped(visible).filter(
    (p) =>
      !filter.status ||
      (filter.status === "库存不足"
        ? sum(p) <= p.min
        : filter.status === "有库存"
          ? sum(p) > 0
          : !sum(p)),
  );
  const modes = ["全部", "规格管理", "型号管理"];
  const inMode = (p, m) => m === "全部" || bySpec(p) === (m === "规格管理");
  const rows = groups.filter((p) => inMode(p, mode));
  const selected = rows.filter((p) => ids.includes(p.id)).flatMap(members);
  const params = (p) =>
    p.members ? (
      <>
        {p.info || "—"}
        <button className="link brandLink" onClick={() => detail(p)}>
          {brandCount(p) ? brandCount(p) + " 个品牌" : "品牌待填"} ·{" "}
          {p.members.length} 条明细
        </button>
      </>
    ) : (
      spec(p) || "—"
    );
  function adjust(p, n) {
    if (p.members) {
      if (p.members.length > 1) return detail(p);
      p = p.members[0];
    }
    const l = Object.keys(p.bins)[0];
    if (Object.keys(p.bins).length > 1 || n > 0)
      return open({ mode: "move", p, type: n > 0 ? "采购入库" : "项目领用" });
    save((a) =>
      post(a, { ...p, bins: { [l]: sum(p) - 1 } }, "项目领用", p.project, l),
    );
  }
  const item = (p) => (
    <>
      <input
        type="checkbox"
        aria-label={"选择" + p.model}
        checked={ids.includes(p.id)}
        onChange={(e) =>
          I(e.target.checked ? [...ids, p.id] : ids.filter((i) => i !== p.id))
        }
      />
      <button className="bare" onClick={() => detail(p)}>
        <PartName p={p} />
      </button>
      {p.demo && <small>演示</small>}
    </>
  );
  const qty = (p) => (
    <div className="actions">
      <button title="领用" disabled={!sum(p)} onClick={() => adjust(p, -1)}>
        <Minus />
      </button>
      <b className={sum(p) <= p.min ? "orange" : ""}>{sum(p)}</b>
      <button title="入库" onClick={() => adjust(p, 1)}>
        <Plus />
      </button>
    </div>
  );
  return (
    <section>
      <div className="modeTabs">
        {modes.map((m) => (
          <button
            key={m}
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              I([]);
            }}
          >
            {m}
            <span>{groups.filter((p) => inMode(p, m)).length}</span>
          </button>
        ))}
      </div>
      <div className="filters">
        {Object.entries(choices).map(([k, [label, options]]) => (
          <Select
            key={k}
            value={filter[k] || ""}
            label={label}
            options={options}
            on={(v) => F({ ...filter, [k]: v })}
          />
        ))}
        <button className="link" onClick={() => F({})}>
          重置筛选
        </button>
      </div>
      <div className="head">
        <div className="actions">
          <input
            type="checkbox"
            aria-label="全选"
            checked={!!rows.length && rows.every((p) => ids.includes(p.id))}
            onChange={(e) => I(e.target.checked ? rows.map((p) => p.id) : [])}
          />
          共 {rows.length} 种
          {selected.length > 0 && (
            <>
              <Select
                label="批量分类"
                value=""
                options={Object.keys(d.cats)}
                on={(v) =>
                  v &&
                  save((a) =>
                    a.parts.forEach((p) => {
                      if (selected.some((x) => x.id === p.id)) p.cat = v;
                    }),
                  )
                }
              />
              <button onClick={() => remove(selected)}>
                删除 {selected.length} 项
              </button>
            </>
          )}
        </div>
        <button title="切换视图" onClick={() => C(!cards)}>
          {cards ? <List /> : <LayoutGrid />}
        </button>
      </div>
      {!rows.length ? (
        empty
      ) : cards ? (
        <div className="cards">
          {rows.map((p) => (
            <section
              className="pad clickable"
              key={p.id}
              onClick={(e) => {
                if (!(e.target as Element).closest("input,button")) detail(p);
              }}
            >
              <div className="actions">{item(p)}</div>
              <div className="cardParams">
                <Tag p={p} /> {params(p)}
              </div>
              <p>{locationOf(p)}</p>
              {qty(p)}
            </section>
          ))}
        </div>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  mode === "规格管理"
                    ? "元件值 / 封装 / 误差"
                    : mode === "型号管理"
                      ? "型号 / 封装"
                      : "规格或型号",
                  "分类",
                  "主要参数",
                  "存放位置",
                  "库存数量",
                  "操作",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr
                  className="clickable"
                  key={p.id}
                  onClick={(e) => {
                    if (!(e.target as Element).closest("input,button"))
                      detail(p);
                  }}
                >
                  <td>
                    <div className="actions">{item(p)}</div>
                  </td>
                  <td>
                    <Tag p={p} />
                  </td>
                  <td>{params(p)}</td>
                  <td>{locationOf(p)}</td>
                  <td>{qty(p)}</td>
                  <td>
                    <button onClick={() => detail(p)}>
                      {p.members ? "品牌与采购" : "详情"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
export function Detail({ p, d, save, open, remove }: any) {
  if (p.members) return <Brands p={p} d={d} open={open} />;
  return (
    <>
      <PartName p={p} />
      <p>
        {p.cat} · {sum(p)} 件 · {locationOf(p)} {p.demo ? "（演示）" : ""}
      </p>
      <div className="actions">
        <button className="primary" onClick={() => open({ mode: "move", p })}>
          出入库
        </button>
        <button onClick={() => open({ mode: "edit", p })}>编辑</button>
        <button
          onClick={() =>
            open({
              mode: "add",
              p: { ...p, id: uid(), demo: false, bins: { 未指定: 0 } },
            })
          }
        >
          复制
        </button>
        <button
          onClick={() =>
            open({
              mode: "order",
              p: {
                ...blank(p.cat),
                model: p.model,
                pkg: p.pkg,
                price: p.price,
                url: p.url,
                link: p.id,
                want: Math.max(p.min + 1, sum(p) + 1),
              },
            })
          }
        >
          加入采购
        </button>
        <button onClick={() => remove([p])}>删除</button>
      </div>
      <dl>
        {Object.entries({
          ...fields,
          ...Object.fromEntries(Object.keys(p.params || {}).map((k) => [k, k])),
        }).map(([k, label]) => {
          let v = p[k] ?? p.params?.[k];
          return v !== undefined && v !== "" && k !== "image" ? (
            <div key={k}>
              <dt>{String(label)}</dt>
              <dd>
                {["sheet", "url"].includes(k) ? (
                  <a href={v} target="_blank" rel="noreferrer">
                    打开链接
                  </a>
                ) : (
                  v
                )}
              </dd>
            </div>
          ) : null;
        })}
      </dl>
      {p.image && (
        <img
          style={{ maxWidth: "100%", maxHeight: 200 }}
          src={p.image}
          alt={p.model}
        />
      )}
      <h3>采购记录</h3>
      <Purchases d={d} part={p} />
      <h3>库存变动</h3>
      <Logs rows={d.logs.filter((x) => x.id === p.id)} />
    </>
  );
}
export function Manage({ d, save, go, cat }: any) {
  function edit(old = "") {
    let name = prompt(
      cat ? "分类名称" : "位置名称，可用 / 分隔柜子与抽屉",
      old,
    )?.trim();
    if (!name || ["__proto__", "constructor", "prototype"].includes(name))
      return;
    if (
      name !== old &&
      (cat ? Object.hasOwn(d.cats, name) : d.places.includes(name))
    )
      return alert("名称已存在");
    const params = cat ? prompt("参数字段，用逗号分隔", d.cats[old] || "") : "";
    if (params === null) return;
    save((a) => {
      if (cat) {
        if (old) delete a.cats[old];
        a.cats[name] = params;
      } else if (old) a.places[a.places.indexOf(old)] = name;
      else a.places.push(name);
      if (old)
        for (let p of [...a.parts, ...a.orders]) {
          if (cat && p.cat === old) p.cat = name;
          if (!cat && Object.hasOwn(p.bins, old)) {
            let n = p.bins[old];
            delete p.bins[old];
            p.bins[name] = n;
          }
        }
    });
  }
  return (
    <>
      <button className="primary" onClick={() => edit()}>
        <Plus />
        新增{cat ? "分类" : "位置"}
      </button>
      <div className="cards">
        {(cat ? Object.keys(d.cats) : d.places).map((k) => {
          let rows = d.parts.filter((p) =>
            cat ? p.cat === k : Object.hasOwn(p.bins, k),
          );
          return (
            <section key={k} className="pad">
              <div className="actions">
                <h3>{k}</h3>
                {k !== (cat ? "其他" : "未指定") && (
                  <button title="编辑" onClick={() => edit(k)}>
                    <Pencil />
                  </button>
                )}
              </div>
              <p>{cat && d.cats[k]}</p>
              <button
                className="link"
                onClick={() => go(1, { [cat ? "cat" : "loc"]: k })}
              >
                {grouped(rows).length} 种 ·{" "}
                {rows.reduce((s, p) => s + (cat ? sum(p) : p.bins[k]), 0)} 件
              </button>
            </section>
          );
        })}
      </div>
    </>
  );
}
export function Orders({ d, save, open }: any) {
  return (
    <>
      <button className="primary" onClick={() => open({ mode: "order" })}>
        <Plus />
        新增采购
      </button>
      <div className="cards">
        {d.orders.length
          ? d.orders.map((o) => {
              const p = d.parts.find((x) => x.id === o.link),
                n = o.qty ?? need(o, p);
              return (
                <section className="pad" key={o.id}>
                  <h3>
                    {o.model} {o.pkg} {o.demo ? "· 演示" : ""}
                  </h3>
                  <p>
                    {o.state}　{money(n * o.price)}　
                    {o.url && (
                      <a href={o.url} target="_blank" rel="noreferrer">
                        商品链接
                      </a>
                    )}
                  </p>
                  <p>
                    需求 {o.want} · 可用 {sum(p)} ·{" "}
                    {o.qty ? "采购" : "建议采购"} {n} 件
                  </p>
                  <p>
                    {o.project} {p && locationOf(p)}
                  </p>
                  <div className="actions">
                    {o.state === "待采购" ? (
                      <button
                        onClick={() => {
                          let v = prompt("实际购买数量", String(n));
                          if (v === null) return;
                          if (!Number.isSafeInteger(+v) || +v < 1)
                            return alert("请输入正整数");
                          save((a) =>
                            Object.assign(
                              a.orders.find((x) => x.id === o.id),
                              { qty: +v, state: "已购买" },
                            ),
                          );
                        }}
                      >
                        标为已购买
                      </button>
                    ) : o.state === "已购买" ? (
                      <button
                        onClick={() =>
                          save(
                            (a) =>
                              (a.orders.find((x) => x.id === o.id).state =
                                "待收货"),
                          )
                        }
                      >
                        标为待收货
                      </button>
                    ) : null}
                    {o.qty && o.state !== "已入库" && (
                      <button
                        className="primary"
                        onClick={() =>
                          open({
                            mode: "move",
                            o,
                            p: p || {
                              ...blank(o.cat),
                              model: o.model,
                              pkg: o.pkg,
                              spec: o.spec,
                              project: o.project,
                              demo: o.demo,
                            },
                          })
                        }
                      >
                        收货入库
                      </button>
                    )}
                    <button
                      title="删除采购"
                      onClick={() =>
                        confirm("删除此采购记录？") &&
                        save(
                          (a) =>
                            (a.orders = a.orders.filter((x) => x.id !== o.id)),
                        )
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                </section>
              );
            })
          : empty}
      </div>
    </>
  );
}
