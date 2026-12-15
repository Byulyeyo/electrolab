import {
  Cpu,
  Boxes,
  Wallet,
  ChartNoAxesCombined,
  TriangleAlert,
  MapPin,
  PackageOpen,
  Activity,
  ChartPie,
  History,
} from "lucide-react";
import { sum, locationOf } from "./model";
export const money = (n) =>
  "¥" +
  n.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const colors = [
  "#346df5",
  "#20b7a5",
  "#9163ed",
  "#ffab42",
  "#58b8f4",
  "#c1cbdd",
];
export function Thumb({ p }: any) {
  if (p.image)
    return (
      <img
        className="thumb"
        src={p.image}
        alt=""
        referrerPolicy="no-referrer"
      />
    );
  const kind = p.cat;
  return (
    <svg className="thumb" viewBox="0 0 60 60" aria-hidden="true">
      <g transform="rotate(-34 30 30)">
        {kind === "二极管" ? (
          <>
            <path d="M0 30H60" stroke="#969fa7" strokeWidth="3" />
            <rect x="15" y="23" width="30" height="14" rx="4" fill="#ae481e" />
            <rect x="16" y="24" width="28" height="10" rx="4" fill="#fa8330" />
            <path stroke="#262324" strokeWidth="6" d="M37 23v14" />
            <path stroke="#ffedce" strokeWidth="2" d="M18 26h23" />
          </>
        ) : ["电容", "电阻"].includes(kind) ? (
          <>
            <rect x="9" y="20" width="42" height="23" rx="3" fill="#939ba5" />
            <rect x="9" y="19" width="42" height="17" rx="3" fill="#d2d7dc" />
            <path
              fill={kind === "电容" ? "#ab7442" : "#292c31"}
              d="M17 19h26v24H17z"
            />
            <path
              fill={kind === "电容" ? "#e4b77f" : "#45484e"}
              d="M17 19h26v17H17z"
            />
          </>
        ) : kind === "MOSFET" || p.pkg === "TO-263" ? (
          <>
            <path
              stroke="#959ea8"
              strokeWidth="3.6"
              d="M21 32v25M30 32v25M39 32v25"
            />
            <rect x="16" y="3" width="28" height="30" rx="2" fill="#adb3bb" />
            <circle cx="30" cy="10" r="4" fill="#f3f5f7" />
            <rect x="14" y="16" width="32" height="23" rx="2" fill="#191c20" />
            <rect x="15" y="16" width="30" height="19" fill="#36393d" />
            <path stroke="#898e94" d="M21 22h18M24 25h12" />
          </>
        ) : (
          <>
            {[0, 90, 180, 270].map((r) => (
              <g key={r} transform={"rotate(" + r + " 30 30)"}>
                {Array.from({ length: 9 }, (_, i) => (
                  <path
                    key={i}
                    d={"M" + (14 + i * 4) + " 12V5"}
                    stroke="#899199"
                    strokeWidth="2.4"
                  />
                ))}
              </g>
            ))}
            <rect x="10" y="10" width="40" height="40" fill="#15181c" rx="3" />
            <rect x="11" y="10" width="37" height="36" rx="2" fill="#30343a" />
            <circle cx="16" cy="15" r="2" fill="#85898b" />
            <path d="M19 24h21M19 28h17M19 32h20" stroke="#76797d" />
          </>
        )}
      </g>
    </svg>
  );
}
export function PartName({ p }: any) {
  return (
    <div className="part">
      <Thumb p={p} />
      <div>
        <strong>{p.members ? p.value : p.model}</strong>
        <small>
          {p.members
            ? [p.pkg || "封装未填", p.tol].join(" · ")
            : p.pkg || p.name || "—"}
        </small>
      </div>
    </div>
  );
}
export function Tag({ p }: any) {
  let c =
    colors[
      (
        {
          "单片机 MCU": 0,
          MOSFET: 2,
          电源管理芯片: 1,
          二极管: 3,
          电容: 4,
        } as any
      )[p.cat] ?? 0
    ];
  return (
    <span
      className="tag"
      style={{
        background: c + "19",
        color: c == colors[3] ? "var(--orange)" : c,
      }}
    >
      {p.cat}
    </span>
  );
}
export const empty = <p className="empty">暂无记录</p>;
export function Logs({ rows, short = false }: any) {
  return rows.length ? (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              "操作时间",
              "元器件型号",
              "操作类型",
              "数量变化",
              ...(short ? [] : ["调整前 / 后", "项目", "备注"]),
            ].map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>
                {new Date(r.at).toLocaleString(
                  "zh-CN",
                  short
                    ? {
                        month: "2-digit",
                        day: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    : {},
                )}
              </td>
              <td>
                <strong>{r.model}</strong>
                {!short && r.demo && " · 演示"}
              </td>
              <td>{r.type}</td>
              <td className={r.delta > 0 ? "green" : "orange"}>
                {r.delta > 0 ? "+" : ""}
                {r.delta}
              </td>
              {!short && (
                <>
                  <td>
                    {r.before} / {r.after}
                  </td>
                  <td>{r.project}</td>
                  <td>{r.note}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    empty
  );
}
export function Home({ d, summary, go, detail, low }: any) {
  const a = summary,
    counts = Object.keys(d.cats)
      .map((k) => ({ k, n: a.filter((p) => p.cat === k).length }))
      .filter((x) => x.n)
      .sort((a, b) => b.n - a.n);
  const groups =
    counts.length <= 6
      ? counts
      : [
          ...counts.slice(0, 5),
          { k: "其余分类", n: counts.slice(5).reduce((n, x) => n + x.n, 0) },
        ];
  let start = 0;
  const stops = groups.map(
    ({ n }, i) =>
      colors[i] + " " + start + "% " + (start += (100 * n) / a.length) + "%",
  );
  const icons = [Cpu, Boxes, Wallet, ChartNoAxesCombined],
    nums = [
      a.length,
      a.reduce((s, p) => s + sum(p), 0),
      d.logs.reduce((s, x) => s + x.amount, 0),
      d.parts.reduce((s, p) => s + sum(p) * p.price, 0),
    ];
  function heading(I, title, page) {
    return (
      <div className="head">
        <h3>
          <I />
          {title}
        </h3>
        {!!page && (
          <button className="link" onClick={() => go(page)}>
            查看全部
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      <div className="stats">
        {["元器件种类", "库存总数量", "累计采购金额", "当前库存估值"].map(
          (t, i) => {
            let I = icons[i],
              c = colors[i],
              v = nums[i];
            const series = Array.from({ length: 14 }, (_, j) =>
              d.logs
                .filter((r) => r.at <= Date.now() - (13 - j) * 86400000)
                .reduce(
                  (s, r) =>
                    s +
                    (i === 0
                      ? Number(!r.before && r.after > 0)
                      : i === 1
                        ? r.delta
                        : i === 2
                          ? r.amount
                          : r.delta * r.price),
                  0,
                ),
            );
            const points = series
              .map(
                (v, j) =>
                  j * 7 +
                  "," +
                  (36 -
                    (31 * (v - Math.min(...series))) /
                      (Math.max(...series) - Math.min(...series) || 1)),
              )
              .join(" ");
            return (
              <section key={t} onClick={() => go(i === 2 ? 3 : 1)}>
                <div className="metric">
                  <i style={{ background: c + "18", color: c }}>
                    <I />
                  </i>
                  {t}
                </div>
                <b>{i < 2 ? v.toLocaleString() : money(v)}</b>
                <svg viewBox="0 0 92 44" className="spark" aria-hidden="true">
                  <defs>
                    <linearGradient id={"a" + i} x2="0" y2="1">
                      <stop stopColor={c} stopOpacity=".22" />
                      <stop offset="1" stopColor={c} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points={"0,44 " + points + " 91,44"}
                    fill={"url(#a" + i + ")"}
                  />
                  <polyline
                    fill="none"
                    stroke={c}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    points={points}
                  />
                </svg>
              </section>
            );
          },
        )}
      </div>
      <div className="dashboard">
        <section>
          {heading(PackageOpen, "最近添加", 1)}
          {a.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {["规格或型号", "分类", "库存数量", "存放位置"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {a.slice(0, 5).map((p) => (
                    <tr key={p.id} onClick={() => detail(p)}>
                      <td>
                        <PartName p={p} />
                      </td>
                      <td>
                        <Tag p={p} />
                      </td>
                      <td>
                        <b className={low.includes(p) ? "orange" : ""}>
                          {sum(p)}
                        </b>{" "}
                        件
                      </td>
                      <td>
                        <MapPin size={15} /> {locationOf(p)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            empty
          )}
        </section>
        <section>
          {heading(ChartPie, "元器件分类占比", 0)}
          <div
            className="ring"
            style={{
              background: stops.length
                ? "conic-gradient(" + stops.join(",") + ")"
                : "var(--line)",
            }}
          >
            <div>
              <b>{a.length}</b>元器件种类
            </div>
          </div>
          <div className="legend">
            {groups.map((g, i) => (
              <button
                key={g.k}
                onClick={() =>
                  go(
                    1,
                    g.k === "其余分类"
                      ? { others: groups.slice(0, -1).map((x) => x.k) }
                      : { cat: g.k },
                  )
                }
              >
                <i style={{ background: colors[i] }} />
                {g.k}
                <span>{Math.round((g.n / a.length) * 100)}%</span>
              </button>
            ))}
          </div>
        </section>
        <section>
          {heading(History, "最近出入库", 3)}
          <Logs rows={d.logs.slice(0, 5)} short />
        </section>
        <section>
          {heading(
            TriangleAlert,
            <>
              库存不足 <em>{low.length}</em>
            </>,
            -1,
          )}
          {low.length
            ? low.slice(0, 5).map((p) => (
                <button key={p.id} className="low" onClick={() => detail(p)}>
                  <PartName p={p} />
                  <span>剩余 {sum(p)} 件</span>
                </button>
              ))
            : empty}
        </section>
      </div>
    </>
  );
}
export function StockStrip({ summary, d, low, go }) {
  const vals = [
    summary.length,
    summary.reduce((n, p) => n + sum(p), 0),
    money(d.parts.reduce((n, p) => n + p.price * sum(p), 0)),
    low.length,
  ];
  return (
    <div className="stockStrip">
      {["元件种类", "库存总量", "库存估值", "库存不足"].map((label, i) => (
        <button
          key={label}
          onClick={() => go(i === 3 ? -1 : 0)}
          title={i === 3 ? "查看库存不足" : "查看库存概览"}
        >
          <small>{label}</small>
          <b>{vals[i].toLocaleString()}</b>
          <svg viewBox="0 0 80 36" aria-hidden="true">
            <path
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              d={
                [
                  "M0 18Q10 -10 20 18T40 18T60 18T80 18",
                  "M0 28H10V8H31V28H49V8H70V28H80",
                  "M0 28L20 8L40 28L60 8L80 28",
                  "M0 20H25L33 5L45 31L52 20H80",
                ][i]
              }
            />
          </svg>
        </button>
      ))}
    </div>
  );
}
