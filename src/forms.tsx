import { paramFields, describe, bySpec } from "./groups";
import { useState } from "react";
import {
  blank,
  key,
  sum,
  need,
  similar,
  locationOf,
  post,
  uid,
  today,
  check,
  spec,
} from "./model.ts";
import { Plus, X } from "lucide-react";
export const fields = {
  name: "名称",
  brand: "品牌",
  pkg: "封装",
  spec: "主要参数",
  min: "最低库存",
  price: "采购单价（元）",
  date: "采购日期",
  platform: "采购平台",
  url: "商品链接",
  code: "立创编号",
  sheet: "数据手册链接",
  image: "图片链接",
  project: "所属项目",
  tags: "标签（逗号分隔）",
  note: "备注",
};
export function Select({ value, on, options, label }: any) {
  return (
    <select
      aria-label={label || "选择"}
      value={value}
      onChange={(e) => on(e.target.value)}
    >
      {label && <option value="">{label}</option>}
      {options.map((x) => (
        <option key={x}>{x}</option>
      ))}
    </select>
  );
}
export function Editor({ d, m, save, open, close }: any) {
  const order = m.mode === "order",
    move = m.mode === "move",
    receipt = !!m.o;
  const [p, set] = useState<any>(() => {
      const part = m.p || { ...blank(), want: 1 };
      if (
        !move &&
        !order &&
        ["电容", "电感"].includes(part.cat) &&
        !part.params?.误差 &&
        /±\s*[\d.]+%/.test(part.spec || "")
      ) {
        return {
          ...part,
          params: { ...part.params, 误差: describe(part).tol },
          spec: part.spec
            .replace(/±\s*[\d.]+%/, "")
            .replace(/^\s*·\s*|\s*·\s*$/g, ""),
        };
      }
      return part;
    }),
    patch = (obj) => set({ ...p, ...obj });
  const existing = d.parts.some((x) => x.id === p.id);
  const [type, T] = useState(m.type || "采购入库"),
    [loc, L] = useState(m.loc || Object.keys(p.bins)[0]),
    [n, N] = useState(String(m.qty ?? m.o?.qty ?? 1)),
    [cost, C] = useState(m.cost ?? m.o?.price ?? p.price),
    [proj, P] = useState(m.o?.project || p.project || ""),
    [note, B] = useState("");
  const bins = Object.entries(p.bins) as [string, number][],
    peers = d.parts.filter(
      (x) =>
        similar(p, x) ||
        (p.id !== x.id &&
          bySpec(p) &&
          describe(p).groupKey === describe(x).groupKey),
    ),
    exact = peers.filter(
      (x) =>
        key(x.model) === key(p.model) && (!p.pkg || key(x.pkg) === key(p.pkg)),
    );
  const link = d.parts.find(
    (x) => x.id === (p.link ?? (exact.length === 1 ? exact[0].id : "")),
  );
  const field = (k, label, obj = p, on = patch) => (
    <label key={k}>
      {label}
      <input
        type={
          ["price", "want", "min"].includes(k)
            ? "number"
            : k === "date"
              ? "date"
              : ["sheet", "url"].includes(k)
                ? "url"
                : "text"
        }
        min={k === "want" ? 1 : 0}
        step={k === "price" ? "any" : 1}
        required={["model", "want"].includes(k)}
        value={obj[k] ?? ""}
        list={k === "project" ? "projectNames" : undefined}
        onChange={(e) =>
          on({
            [k]: e.target.value,
            ...(["model", "pkg"].includes(k) ? { link: undefined } : {}),
          })
        }
      />
    </label>
  );
  const after = ["手动调整", "库存盘点"].includes(type)
    ? +n
    : (p.bins[loc] || 0) +
      (["项目领用", "损坏报废"].includes(type) ? -1 : 1) * +n;
  function submit(e) {
    e.preventDefault();
    save((a) => {
      const data = {
        ...p,
        model: p.model.trim(),
        price: +p.price,
        min: +p.min,
      };
      if (move) {
        if (after < 0 || (+n === 0 && !["手动调整", "库存盘点"].includes(type)))
          throw Error("请检查该位置的可用库存与变动数量");
        post(
          a,
          {
            ...data,
            bins: { ...p.bins, [loc]: after },
            ...(type === "采购入库" ? { price: +cost, date: today() } : {}),
            ...(receipt && m.o.url ? { url: m.o.url } : {}),
          },
          type,
          proj,
          loc + " " + note,
          Date.now(),
          +cost,
        );
        if (receipt) a.orders.find((x) => x.id === m.o.id).state = "已入库";
      } else if (order) {
        check(data);
        if (!Number.isSafeInteger(+p.want) || +p.want < 1)
          throw Error("请输入需求数量");
        a.orders.unshift({
          ...data,
          want: +p.want,
          link: link?.id || "",
          pkg: p.pkg || link?.pkg,
          model: link?.model || data.model,
          state: "待采购",
          demo: !!link?.demo,
        });
      } else
        post(a, data, existing ? "手动调整" : "采购入库", p.project, p.note);
    });
  }
  return (
    <form onSubmit={submit}>
      <datalist id="projectNames">
        {d.projects?.map((x) => (
          <option key={x.id} value={x.title} />
        ))}
      </datalist>
      {p.demo && <div className="warn">演示记录 · 清除演示时会一并移除</div>}
      {move ? (
        <>
          <h3>
            {p.model}　当前共 {sum(p)} 件
          </h3>
          <div className="grid">
            <label>
              操作类型
              <Select
                value={type}
                on={T}
                options={
                  receipt
                    ? ["采购入库"]
                    : [
                        "采购入库",
                        "项目领用",
                        "损坏报废",
                        "剩余退库",
                        "库存盘点",
                        "手动调整",
                      ]
                }
              />
            </label>
            <label>
              存放位置
              <Select value={loc} options={d.places} on={L} />
            </label>
            <label>
              {["手动调整", "库存盘点"].includes(type)
                ? "调整后数量"
                : "本次数量"}
              <input
                required
                type="number"
                min="0"
                value={n}
                onChange={(e) => N(e.target.value)}
              />
            </label>
            {type === "采购入库" && (
              <label>
                本次单价
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={cost}
                  onChange={(e) => C(e.target.value)}
                />
              </label>
            )}
            <label>
              关联项目
              <input
                list="projectNames"
                value={proj}
                onChange={(e) => P(e.target.value)}
              />
            </label>
            <label>
              备注
              <input value={note} onChange={(e) => B(e.target.value)} />
            </label>
          </div>
          <p>
            该位置库存从 {p.bins[loc] || 0} 件变为 <b>{after}</b> 件
          </p>
        </>
      ) : (
        <>
          <div className="grid">
            {field("model", "型号 *")}
            <label>
              分类
              <Select
                value={p.cat}
                options={Object.keys(d.cats)}
                on={(cat) => patch({ cat, params: {} })}
              />
            </label>
            {order
              ? ["pkg", "spec", "want", "price", "url", "project"].map((k) =>
                  field(k, k === "want" ? "需求数量" : fields[k]),
                )
              : null}
          </div>
          {!order && (
            <>
              {bins.map(([l, v]) => (
                <div className="line" key={l}>
                  <label>
                    存放位置
                    <Select
                      value={l}
                      options={d.places.filter(
                        (z) => z === l || !(z in p.bins),
                      )}
                      on={(z) =>
                        patch({
                          bins: Object.fromEntries(
                            bins.map(([k, n]) => [k === l ? z : k, n]),
                          ),
                        })
                      }
                    />
                  </label>
                  <label>
                    库存数量
                    <input
                      type="number"
                      required
                      min="0"
                      value={v}
                      onChange={(e) =>
                        patch({
                          bins: {
                            ...p.bins,
                            [l]: e.target.value === "" ? "" : +e.target.value,
                          },
                        })
                      }
                    />
                  </label>
                  {bins.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        patch({
                          bins: Object.fromEntries(
                            bins.filter(([k]) => k !== l),
                          ),
                        })
                      }
                    >
                      <X />
                    </button>
                  )}
                </div>
              ))}
              {d.places.some((l) => !(l in p.bins)) && (
                <button
                  type="button"
                  className="link"
                  onClick={() =>
                    patch({
                      bins: {
                        ...p.bins,
                        [d.places.find((l) => !(l in p.bins))]: 0,
                      },
                    })
                  }
                >
                  <Plus />
                  分配到其他位置
                </button>
              )}
            </>
          )}
          {peers.length > 0 && (
            <div className="warn">
              发现相同或相似记录，请核对封装和参数
              {peers.map((x) => (
                <div className="match" key={x.id}>
                  <div>
                    {bySpec(p) && describe(p).groupKey === describe(x).groupKey
                      ? "同规格，独立保存后汇总显示"
                      : similar(p, x)}{" "}
                    · {x.brand} {x.model} {x.pkg} {spec(x)}{" "}
                    {x.demo ? "（演示）" : ""}
                    <br />
                    {sum(x)} 件 · {locationOf(x)} · 历史单价 ¥
                    {[
                      ...new Set(
                        d.logs
                          .filter((l) => l.id === x.id && l.type === "采购入库")
                          .map((l) => l.price),
                      ),
                    ].join(" / ") || x.price}
                  </div>
                  {!existing && (
                    <button
                      type="button"
                      onClick={() =>
                        order
                          ? patch({
                              link: x.id,
                              model: x.model,
                              pkg: x.pkg,
                              price: p.price || x.price,
                            })
                          : open({
                              mode: "move",
                              p: x,
                              qty: sum(p) || 1,
                              cost: +p.price || x.price,
                              loc:
                                bins[0][0] === "未指定"
                                  ? undefined
                                  : bins[0][0],
                            })
                      }
                    >
                      {order
                        ? link === x
                          ? "已匹配"
                          : "选择匹配"
                        : "增加库存"}
                    </button>
                  )}
                </div>
              ))}
              {order && (
                <button type="button" onClick={() => patch({ link: "" })}>
                  独立采购
                </button>
              )}
            </div>
          )}
          {order && link?.demo && (
            <div className="warn">
              此采购关联演示库存，将随演示数据清除。要保留记录，请选择独立采购。
            </div>
          )}
          {order ? (
            <p>
              可用 {sum(link)} 件 · 建议采购 <b>{need(p, link)}</b> 件 · 预计 ¥
              {(need(p, link) * p.price).toFixed(2)}
            </p>
          ) : (
            <>
              <div className="grid">
                {Object.keys(fields)
                  .slice(0, 6)
                  .map((k) => field(k, fields[k]))}
                {Array.from(paramFields(p.cat, d.cats[p.cat])).map(
                  (k: string) =>
                    field(k, k, p.params || {}, (v) =>
                      patch({ params: { ...p.params, ...v } }),
                    ),
                )}
              </div>
              <details>
                <summary>采购、图片、数据手册及其他信息</summary>
                <div className="grid">
                  {Object.keys(fields)
                    .slice(6)
                    .map((k) => field(k, fields[k]))}
                  <label>
                    本地图片（最多 2 MB）
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        let f = e.target.files[0];
                        if (!f) return;
                        if (f.size > 2097152) return alert("图片过大");
                        let r = new FileReader();
                        r.onload = () => patch({ image: r.result });
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                </div>
              </details>
            </>
          )}
        </>
      )}
      <footer>
        <button type="button" onClick={close}>
          取消
        </button>
        <button className="primary">
          {receipt
            ? "确认入库"
            : move
              ? "确认调整"
              : order
                ? "加入清单"
                : !existing && peers.length
                  ? "创建独立记录"
                  : "保存元器件"}
        </button>
      </footer>
    </form>
  );
}
