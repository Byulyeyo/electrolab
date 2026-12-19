import { prepareBoards } from "./projectCache";
import { labName, siteName } from "./brand";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Orbit,
  House,
  Heart,
  Star,
  Disc3,
  ChevronRight,
  List,
  Cpu,
  Shapes,
  ArrowLeftRight,
  MapPin,
  ShoppingCart,
  Database,
  Settings,
  Search,
  Plus,
  Bell,
  Moon,
  Sun,
  Menu,
  X,
  CalendarDays,
  HardDrive,
  FolderKanban,
  UserRound,
  Layers3,
} from "lucide-react";
import { sum, DB } from "./model";
import { Editor } from "./forms";
import { Data, load, persist, isDemo, isCloud } from "./data";
import {
  pollCloud,
  acceptCloud,
  updated,
  version,
  migrated,
  previous,
  acknowledgeLocal,
  exportSnapshot,
  provisional,
} from "./cloud";
import { grouped } from "./groups";
import { Home, Logs, StockStrip } from "./home";
import { Inventory, Orders, Detail, Manage } from "./pages";
import "./style.css";
import { Laboratory, Avatar, labTitles } from "./Laboratory";
import { PersonalHome } from "./PersonalHome";
import { Favorites, FavoriteDetail, favoritePage } from "./Favorites";
import { LabForm } from "./LabForm";
import { Player, playlist } from "./Player";
import "./themes.css";
import { OrbitSky, useOrbit } from "./Orbit";
const siteLogo = document.querySelector<HTMLLinkElement>(
  'link[rel="icon"][href^="data:image/png;base64,"]',
)?.href;
const titles = [
  "元器件库存",
  "库存清单",
  "元器件分类",
  "出入库记录",
  "存放位置",
  "采购清单",
  "数据管理",
  "系统设置",
  "项目经历",
  "个人介绍",
  "作品集",
  "个人主页",
  "兴趣收藏",
  "喜欢的明星",
  "喜欢的专辑",
];
const icons = [
  Cpu,
  List,
  Shapes,
  ArrowLeftRight,
  MapPin,
  ShoppingCart,
  Database,
  Settings,
  FolderKanban,
  UserRound,
  Layers3,
  House,
  Heart,
  Star,
  Disc3,
];
const landing = 11;
const stockPages = [1, 2, 3, 4, 5];
const toolSections = [
  { title: "实验室工具", tools: [{ overview: 0, pages: stockPages }] },
  {
    title: "爱好实验室",
    tools: [
      {
        overview: favoritePage.all,
        pages: [favoritePage.star, favoritePage.album],
      },
    ],
  },
];

function ToolGroup({ overview, pages, page, go, children }) {
  const [manual, setManual] = useState<boolean | null>(null);
  const selected = pages.includes(page);
  const expanded = manual ?? (page === overview || selected);
  const label = titles[overview],
    Icon = icons[overview],
    id = "tool-pages-" + overview;
  const toggle = (expanded ? "收起" : "展开") + label;
  return (
    <>
      <div
        className={
          "toolRow" +
          (page === overview || (selected && !expanded) ? " active" : "")
        }
      >
        <button
          onClick={() => go(overview)}
          aria-current={page === overview ? "page" : undefined}
        >
          <Icon />
          {label}
        </button>
        <button
          className="toolToggle"
          aria-expanded={expanded}
          aria-controls={id}
          aria-label={toggle}
          title={toggle}
          onClick={() => setManual(!expanded)}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <div className="toolPages" id={id} inert={!expanded}>
        <div>{children}</div>
      </div>
    </>
  );
}
function App({ initial }) {
  const [d, D] = useState<DB>(initial),
    [page, G] = useState(landing),
    [q, Q] = useState(""),
    [filter, F] = useState({}),
    [modal, M] = useState<any>(null),
    [menu, H] = useState(false),
    [toast, A] = useState("");
  useEffect(() => prepareBoards(d.works), [d.works]);
  const inventory = page === 0 || stockPages.includes(page);
  const hobby = Object.values(favoritePage).includes(page);
  const area = inventory ? "bench" : hobby ? "glass" : "studio";
  const orbit = useOrbit(!!d.noMotion, !!modal || menu);
  const dark = orbit.active || (inventory ? (d.stockDark ?? true) : d.dark);
  const [selection, selectTrack] = useState({ key: "", request: 0 });
  const current = selection.key;
  const play = (key: string) =>
    selectTrack((prev) => ({ key, request: prev.request + 1 }));
  const queue = useMemo(() => playlist(d.favorites || []), [d.favorites]);
  const search = useRef<HTMLInputElement>(null),
    busy = useRef(false),
    timer = useRef<any>(0);
  const [sync, Sync] = useState("已同步"),
    [pending, Pending] = useState(previous),
    [notice, Notice] = useState(migrated);
  const refresh = useRef(() => {});
  useEffect(() => {
    if (!isCloud || modal) return;
    let active = true,
      checking = false;
    const check = async () => {
      if (document.hidden || checking || busy.current) return;
      checking = true;
      try {
        const result = await pollCloud(d);
        if (!active || busy.current) return;
        const next = acceptCloud(d, result);
        Sync("已同步");
        if (next !== d) {
          D(next);
          A("已同步其他设备的修改");
          clearTimeout(timer.current);
          timer.current = setTimeout(() => A(""), 2000);
        }
      } catch {
        if (active && !busy.current) Sync("连接中断");
      } finally {
        checking = false;
      }
    };
    refresh.current = check;
    const interval = setInterval(check, 12000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    check();
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, [d, modal]);
  const summary = grouped(d.parts),
    low = summary.filter((p) => sum(p) <= p.min),
    demo = [...d.parts, ...d.orders, ...d.logs].some((x) => x.demo);
  const navigation = useRef(0);
  function go(i, f = {}, animate = true) {
    const request = ++navigation.current;
    const update = () => {
      if (request !== navigation.current) return;
      if (!Object.values(favoritePage).includes(i))
        selectTrack({ key: "", request: 0 });
      G(i === -1 ? 1 : i);
      F(i === -1 ? { status: "库存不足" } : f);
      Q("");
      M(null);
      H(false);
      window.scrollTo(0, 0);
    };
    // Keep typing and keyboard focus synchronous, even during a pending snapshot.
    if (
      !animate ||
      d.noMotion ||
      page === i ||
      !document.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      update();
      return;
    }
    document.startViewTransition(() => flushSync(update));
  }
  useEffect(() => {
    function press(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        go(1, {}, false);
        requestAnimationFrame(() => search.current?.focus());
      }
      if (e.key === "Escape") {
        M(null);
        H(false);
      }
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  async function save(fn, usingLocal = false) {
    if (busy.current) return;
    busy.current = true;
    try {
      const next = structuredClone(d);
      fn(next);
      if (isCloud) Sync("保存中");
      await persist(d, next);
      if (isCloud) Sync("已同步");
      D(next);
      M(null);
      if (usingLocal) {
        Pending(undefined);
        await acknowledgeLocal();
      }
      A(
        isDemo
          ? "演示已更新，刷新后重置"
          : isCloud
            ? "已保存到云端"
            : "已保存到本地",
      );
      clearTimeout(timer.current);
      timer.current = setTimeout(() => A(""), 1500);
    } catch (e) {
      if (isCloud) Sync(e.status === 409 ? "版本冲突" : "需要重试");
      alert(isCloud ? "未确认云端保存。" + e.message : "未保存，" + e.message);
    } finally {
      busy.current = false;
    }
  }
  const clear = () =>
    isDemo
      ? confirm("重置本页的所有演示操作？") && window.location.reload()
      : confirm(
          "永久清除演示元器件及其关联的流水与采购记录？自建记录会保留。",
        ) &&
        save((a) => {
          for (let k of ["parts", "logs", "orders"])
            a[k] = a[k].filter((x) => !x.demo);
        });
  function remove(rows) {
    if (confirm("确定删除 " + rows.length + " 条库存记录？历史流水将保留。"))
      save((a) => {
        a.parts = a.parts.filter((p) => !rows.some((r) => r.id === p.id));
      });
  }
  const detail = (p) => M({ mode: "detail", p }),
    common = { d, summary, go, save, open: M, remove, detail, clear },
    theme = () =>
      save((a) => {
        if (inventory) a.stockDark = !dark;
        else a.dark = !dark;
      });
  const pendingOrders = d.orders.filter((o) => o.state !== "已入库").length;
  function navItem(i: number) {
    const Icon = icons[i];
    return (
      <button
        key={i}
        className={page === i ? "active" : ""}
        aria-current={page === i ? "page" : undefined}
        onClick={() => go(i)}
      >
        <Icon />
        {titles[i]}
        {i === 5 && pendingOrders > 0 && <em>{pendingOrders}</em>}
      </button>
    );
  }
  return (
    <div
      data-page={page}
      className={
        "app " +
        area +
        " " +
        (orbit.pcb ? "orbit pcb " : orbit.active ? "orbit " : "") +
        (dark ? "dark " : "") +
        (d.noMotion ? "still " : "") +
        (menu ? "show" : "")
      }
    >
      {orbit.active && (
        <OrbitSky
          ignition={orbit.ignition}
          exitAt={orbit.exitAt}
          pcb={orbit.pcb}
          area={area}
          still={!!d.noMotion}
        />
      )}
      {menu && <div className="veil" onClick={() => H(false)} />}
      <aside>
        <button className="brand" onClick={() => go(landing)}>
          {siteLogo ? (
            <img className="siteLogo" src={siteLogo} alt="" />
          ) : (
            <i>
              <Cpu />
            </i>
          )}
          {siteName}
        </button>
        <nav>
          <small>我的实验室</small>
          {[landing, 9, 8, 10].map(navItem)}
          {toolSections.map(({ title, tools }) => (
            <div key={title} role="group" aria-label={title}>
              <small>{title}</small>
              {tools.map((tool) => (
                <ToolGroup key={tool.overview} {...tool} page={page} go={go}>
                  {tool.pages.map(navItem)}
                </ToolGroup>
              ))}
            </div>
          ))}
          <small>系统</small>
          {[6, 7].map(navItem)}
        </nav>
        <button className="disk" onClick={() => go(6)}>
          <HardDrive />{" "}
          {isDemo ? "临时演示" : isCloud ? "云端 · " + sync : "本地存储"} <i />
        </button>
      </aside>
      <main>
        <header>
          <button
            aria-label="打开导航"
            className="bare mobile"
            onClick={() => H(true)}
          >
            <Menu />
          </button>
          {inventory ? (
            <>
              <div className="search">
                <Search />
                <input
                  ref={search}
                  placeholder="搜索元件型号、名称、参数…"
                  value={q}
                  onChange={(e) => {
                    if (page !== 1) go(1, {}, false);
                    Q(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") G(1);
                  }}
                />
                {q ? (
                  <button className="bare" onClick={() => Q("")}>
                    <X />
                  </button>
                ) : (
                  <kbd>Ctrl K</kbd>
                )}
              </div>
              <button
                className="primary"
                title="添加元器件"
                onClick={() => M({ mode: "add" })}
              >
                <Plus />
                <span>添加元器件</span>
              </button>
              <button
                title="库存提醒"
                className="bare bell"
                onClick={() => go(-1)}
              >
                <Bell />
                {!!low.length && <i />}
              </button>
            </>
          ) : (
            <>
              <strong className="labName">
                {siteLogo && <img className="siteLogo" src={siteLogo} alt="" />}
                {hobby ? "爱好实验室 / 兴趣收藏" : labName}
              </strong>
              <button
                className="enterStock"
                aria-label="元器件库存"
                onClick={() => go(0)}
              >
                <Cpu />
                元器件库存
              </button>
            </>
          )}
          {orbit.active && (
            <button
              className="orbitToggle"
              title={orbit.pcb ? "退出 PCB 创世模式" : "退出星轨模式"}
              aria-label={orbit.pcb ? "退出 PCB 创世模式" : "退出星轨模式"}
              onClick={(e) => orbit.toggle(e.currentTarget)}
            >
              <Orbit />
              <span>{orbit.pcb ? "退出 PCB" : "退出星轨"}</span>
            </button>
          )}
          {!orbit.active && (
            <button title="切换主题" className="bare" onClick={theme}>
              {dark ? <Sun /> : <Moon />}
            </button>
          )}
          <button className="avatar" title="个人介绍" onClick={() => go(9)}>
            <Avatar d={d} />
          </button>
        </header>
        <article key={page + ":" + ((filter as any).record || "")}>
          {isCloud && (
            <div className="cloudbar">
              <button className="link" onClick={() => refresh.current()}>
                云端 · {sync}　↻
              </button>
              <small>
                {updated
                  ? "上次保存 " + new Date(updated).toLocaleString("zh-CN")
                  : "等待首次保存"}
              </small>
            </div>
          )}
          {isCloud && pending && (
            <section className="pad" style={{ marginBottom: 16 }}>
              <h3>此浏览器还有一份旧库存</h3>
              <p>
                正在查看云端的 {d.parts.length} 条记录。本机旧版有{" "}
                {pending.parts.length}{" "}
                条，均已保留。建议先下载两份备份，再决定使用哪份。
              </p>
              <div className="actions">
                <button
                  onClick={() =>
                    exportSnapshot(pending, siteName + "-本机旧版")
                  }
                >
                  下载旧版
                </button>
                <button onClick={() => exportSnapshot(d, siteName + "-云端")}>
                  下载云端
                </button>
                <button
                  onClick={async () => {
                    await acknowledgeLocal();
                    Pending(undefined);
                  }}
                >
                  沿用云端
                </button>
                <button
                  onClick={() =>
                    confirm(
                      "用本机旧版替换当前云端的全部库存和流水？其他设备也将同步此更改。",
                    ) &&
                    save((a) => {
                      for (const k of Object.keys(a)) delete a[k];
                      Object.assign(a, pending);
                    }, true)
                  }
                >
                  用旧版覆盖云端
                </button>
              </div>
            </section>
          )}
          {isCloud && notice && (
            <button className="link" onClick={() => Notice(false)}>
              本机库存已迁移至云端，原数据仍保留在本机。知道了
            </button>
          )}
          {isCloud && provisional && (
            <p className="warn">
              当前显示原始采购备份。如有后续变动，请先在原浏览器打开个人版同步，再开始编辑。
            </p>
          )}
          <div className="title">
            <h1>{page === favoritePage.all ? "爱好实验室" : titles[page]}</h1>
            {isDemo ? (
              <button className="demo" onClick={clear} title="重置演示">
                公开演示 · 刷新重置
              </button>
            ) : (
              demo && (
                <button className="demo" title="清除演示数据" onClick={clear}>
                  含演示数据 <X size={14} />
                </button>
              )
            )}
            <span>
              <CalendarDays />
              {new Date().toLocaleDateString("zh-CN", {
                year: "numeric",
                month: "long",
                day: "numeric",
                weekday: "long",
              })}
            </span>
          </div>

          {!isDemo && page === 0 && !d.parts.length && !d.logs.length && (
            <section className="pad" style={{ marginBottom: 18 }}>
              <h3>开始管理库存</h3>
              <p>
                {isCloud
                  ? "云端暂时没有库存。请先在原浏览器打开个人版同步，或从 JSON 备份恢复。"
                  : "此浏览器暂时没有库存。已有数据请先核对原网址和浏览器，或从本地 JSON 备份恢复。"}
              </p>
              <div className="actions">
                <button className="primary" onClick={() => M({ mode: "add" })}>
                  录入第一件元件
                </button>
                <button onClick={() => go(6)}>导入与恢复</button>
              </div>
            </section>
          )}
          {page === landing ? (
            <PersonalHome {...common} logo={siteLogo} orbit={orbit} />
          ) : Object.values(favoritePage).includes(page) ? (
            <Favorites {...common} page={page} key={page} />
          ) : page >= 8 ? (
            <Laboratory {...common} key={page} page={page} filter={filter} />
          ) : page === 0 ? (
            <>
              <div className="stockTools">
                {stockPages.map((i) => {
                  const Icon = icons[i];
                  return (
                    <button key={i} onClick={() => go(i)}>
                      <Icon />
                      {titles[i]}
                    </button>
                  );
                })}
              </div>
              <Home {...common} low={low} />
            </>
          ) : page === 1 ? (
            <>
              <StockStrip {...common} low={low} />
              <Inventory {...common} filter={filter} F={F} q={q} />
            </>
          ) : page === 3 ? (
            <section>
              <Logs rows={d.logs} />
            </section>
          ) : page === 2 || page === 4 ? (
            <Manage {...common} cat={page === 2} />
          ) : page === 5 ? (
            <Orders {...common} />
          ) : page === 6 ? (
            <Data {...common} />
          ) : (
            <section className="pad">
              <h3>{labName}</h3>
              <p>当前用户 · {d.user}</p>
              <div className="actions">
                <button
                  onClick={() => {
                    let n = prompt("显示名称", d.user)?.trim();
                    if (n) save((a) => (a.user = n));
                  }}
                >
                  修改名称
                </button>
                <button onClick={theme}>
                  切换到{d.dark ? "浅色" : "深色"}模式
                </button>
                <button onClick={() => save((a) => (a.noMotion = !a.noMotion))}>
                  {d.noMotion ? "开启动画" : "关闭动画"}
                </button>
                <button onClick={() => go(6)}>备份与恢复</button>
              </div>
              <p>
                {isDemo
                  ? "这里是公开演示。所有操作仅在当前页面有效，刷新后恢复虚拟数据。请勿输入个人信息。"
                  : isCloud
                    ? "手机和电脑使用同一账号打开本站即可同步。页面可见时每 12 秒检查更新，编辑期间暂停自动刷新。保存需要联网，重要操作前请先备份。"
                    : "数据仅保存在当前设备的此浏览器中。更换设备前请先备份。"}
              </p>
            </section>
          )}
        </article>
        {hobby && (
          <Player
            request={selection.request}
            queue={queue}
            current={current}
            play={play}
            albums={d.favorites || []}
            open={M}
          />
        )}
      </main>
      {modal && (
        <div
          className={
            "overlay " +
            (modal.mode === "favoriteDetail" ? "collectionDetail" : "")
          }
        >
          <section
            role="dialog"
            aria-label={
              modal.mode === "favoriteDetail" ? modal.p.title : undefined
            }
            aria-modal="true"
            key={modal.mode}
            className="dialog"
          >
            <div className="head">
              <h3>
                {
                  {
                    add: "添加元器件",
                    edit: "编辑元器件",
                    move: "出入库登记",
                    detail: modal.p?.members ? "规格明细" : "元器件详情",
                    order: "新增采购",
                    ...labTitles,
                    favoriteDetail: "收藏详情",
                  }[modal.mode]
                }
              </h3>
              <button title="关闭" className="bare" onClick={() => M(null)}>
                <X />
              </button>
            </div>
            <div className="pad">
              {labTitles[modal.mode] ? (
                <LabForm m={modal} d={d} save={save} close={() => M(null)} />
              ) : modal.mode === "favoriteDetail" ? (
                <FavoriteDetail
                  {...common}
                  item={modal.p}
                  play={play}
                  current={current}
                />
              ) : modal.mode === "detail" ? (
                <Detail {...common} p={modal.p} />
              ) : (
                <Editor {...common} m={modal} close={() => M(null)} />
              )}
            </div>
          </section>
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
const root = createRoot(document.getElementById("root"));
async function start() {
  if (isCloud)
    root.render(
      <div style={{ padding: "12vh 8vw" }} role="status">
        正在同步云端资料…
      </div>,
    );
  try {
    const initial = await load();
    root.render(<App initial={initial} />);
  } catch (e) {
    const timedOut = e.name === "TimeoutError" || e.name === "AbortError";
    root.render(
      <div style={{ padding: "12vh 8vw" }} role="alert">
        <h2>{isCloud ? "云端加载未完成" : "无法打开本地数据库"}</h2>
        <p>{timedOut ? "连接超时，请稍后重试。" : e.message}</p>
        <p>本机原有资料已保留。</p>
        <button
          style={{ background: "#175afa", color: "white", marginTop: 16 }}
          onClick={start}
        >
          重新加载
        </button>
      </div>,
    );
  }
}
void start();
