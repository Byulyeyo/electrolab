import { labName } from "./brand";
import { useState } from "react";
import {
  Download,
  FolderKanban,
  UserRound,
  Layers3,
  Plus,
  BookOpen,
  Star,
  Pencil,
  Upload,
  Trash2,
  Link2,
  Cpu,
  NotebookPen,
} from "lucide-react";
import { blank, today, uid, sum } from "./model";
import {
  type BoardFile,
  isCloudFile,
  removeEntry,
  stages,
  normName,
} from "./lab";
import { Logs } from "./home";
import "./lab.css";

export const profileDefaults = {
  headline: "",
  about: "",
  skills: "",
  link: "",
  organization: "",
  photo: "",
};
export const projectDefaults = () => ({
  id: uid(),
  title: "",
  role: "",
  start: today(),
  end: "",
  status: stages[0],
  tags: "",
  summary: "",
  results: "",
  link: "",
  notes: [],
  featured: false,
});
export const labTitles = {
  profile: "编辑个人介绍",
  star: "明星收藏",
  album: "专辑收藏",
  project: "项目档案",
  work: "作品档案",
  note: "项目日志",
  batch: "批量导入作品",
};
const chips = (s) => (
  <div className="skills">
    {s
      ?.split(/[,，、]/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t, i) => (
        <span key={i}>{t}</span>
      ))}
  </div>
);
const link = (url, text) =>
  url && (
    <a href={url} target="_blank" rel="noreferrer">
      <Link2 />
      {text}
    </a>
  );
const dates = (p) => [p.start, p.end].filter(Boolean).join(" 至 ");
const view = (go, p) => go(p.notes ? 8 : 10, { record: p.id });
export function Avatar({ d }) {
  return d.profile?.photo ? (
    <img src={d.profile.photo} alt="头像" />
  ) : (
    <>{d.user[0]?.toUpperCase()}</>
  );
}
function Showcase({ items, go, d }) {
  return (
    <div className="showcase">
      {items.map((p) => (
        <button className="tile" key={p.id} onClick={() => view(go, p)}>
          {p.photo ? (
            <img
              className={p.attachment ? "boardCover" : undefined}
              src={p.photo}
              alt={p.title}
            />
          ) : (
            <div className={"tileTop " + (p.notes ? "projectTop" : "")}>
              <i>{p.notes ? <FolderKanban /> : <Cpu />}</i>
              <span>{p.status || p.kind || "作品"}</span>
              {p.featured && <Star size={16} />}
            </div>
          )}
          <div className="tileBody">
            <strong>{p.title}</strong>
            <small>
              {p.notes
                ? [dates(p), p.role].filter(Boolean).join(" · ")
                : [
                    p.kind,
                    p.version,
                    p.date,
                    d.projects?.find((x) => x.id === p.projectId)?.title,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
            </small>
            {p.summary && <p>{p.summary}</p>}
            {chips(p.tags)}
            {p.notes && (
              <small>
                {p.notes.length} 条日志　
                {
                  (d.works || []).filter((x) => x.projectId === p.id).length
                }{" "}
                件作品
              </small>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
function Bio({ d, open, go }) {
  const b = d.profile || profileDefaults;
  return (
    <>
      <section className="intro">
        <div className="portrait">
          {d.profile ? <Avatar d={d} /> : <UserRound />}
        </div>
        <div className="bio">
          <h2>{d.profile ? d.user : labName}</h2>
          <p>
            {d.profile
              ? [b.headline, b.organization].filter(Boolean).join(" · ")
              : "写下你的研究方向、擅长的技术和正在探索的问题。"}
          </p>
          {chips(b.skills)}
          {link(b.link, "个人主页")}
        </div>
        <button onClick={() => open({ mode: "profile" })}>
          <Pencil />
          {d.profile ? "编辑介绍" : "填写个人介绍"}
        </button>
      </section>
      {b.about && (
        <section className="labbox">
          <h3>
            <BookOpen />
            关于我
          </h3>
          <p>{b.about}</p>
        </section>
      )}
      {[8, 10].map((i) => {
        const a =
          (i === 8 ? d.projects : d.works)?.filter((x) => x.featured) || [];
        return (
          <div key={i}>
            <div className="labrow">
              <h3>{i === 8 ? "精选项目" : "精选作品"}</h3>
              <button className="link" onClick={() => go(i)}>
                {i === 8 ? "管理项目" : "管理作品"}
              </button>
            </div>
            {a.length ? (
              <Showcase items={a} go={go} d={d} />
            ) : (
              <section className="hint">
                在{i === 8 ? "项目" : "作品"}
                档案中勾选「展示在个人介绍」，即可在这里展示。
              </section>
            )}
          </div>
        );
      })}
    </>
  );
}
async function downloadBoard(file: BoardFile) {
  try {
    const bytes = isCloudFile(file.data)
      ? new Uint8Array(
          await (
            await fetch(file.data, {
              redirect: "error",
              signal: AbortSignal.timeout(120000),
            })
          ).arrayBuffer(),
        )
      : Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    const hex = Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    if (hex !== file.sha256) throw Error();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([bytes], { type: "application/octet-stream" }),
    );
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  } catch {
    alert("工程文件校验失败，请检查备份或重新同步。");
  }
}
function RecordPage({ p, d, open, go, save, detail }) {
  const project = !!p.notes,
    mode = project ? "project" : "work",
    page = project ? 8 : 10;
  const match = (x) => x.project && normName(x.project) === normName(p.title);
  const logs = d.logs.filter(match),
    parts = d.parts.filter(match),
    orders = d.orders.filter(match),
    parent = d.projects?.find((x) => x.id === p.projectId);
  const works = (d.works || []).filter((w) => w.projectId === p.id);
  function del() {
    if (
      !confirm(
        project
          ? "删除项目及其日志？关联作品会保留，原有采购和库存记录不删除。"
          : "确定删除这件作品及其图片、附件？",
      )
    )
      return;
    save((a) => removeEntry(a, project ? "projects" : "works", p.id));
  }
  return (
    <>
      <div className="labrow">
        <button className="link" onClick={() => go(page)}>
          返回{project ? "项目列表" : "作品集"}
        </button>
        <div className="actions">
          <button onClick={() => open({ mode, p })}>
            <Pencil />
            编辑
          </button>
          <button onClick={del}>
            <Trash2 />
            删除
          </button>
        </div>
      </div>
      <section className="labbox">
        {p.photo && <img className="workPhoto" src={p.photo} alt={p.title} />}
        <h2>{p.title}</h2>
        <p>
          {(project
            ? [p.status, dates(p), p.role]
            : [p.kind, p.version, p.date]
          )
            .filter(Boolean)
            .join(" · ")}
        </p>
        {parent && (
          <button className="link" onClick={() => view(go, parent)}>
            所属项目 · {parent.title}
          </button>
        )}
        {chips(p.tags)}
        {[
          ["summary", project ? "项目简介" : "作品简介"],
          ["results", "成果与复盘"],
          ["design", "设计要点"],
          ["tests", "调试与验证"],
          ["source", "工程资料"],
        ].map(
          ([k, label]) =>
            p[k] && (
              <div key={k}>
                <h3>{label}</h3>
                <p>{p[k]}</p>
              </div>
            ),
        )}
        {!project && p.attachment && (
          <button
            className="primary"
            onClick={() => downloadBoard(p.attachment)}
          >
            <Download /> 下载工程 · .epro2
          </button>
        )}
        {link(p.link, project ? "项目链接" : "查看工程资料")}
      </section>
      {project && (
        <>
          <div className="labrow">
            <h3>
              <NotebookPen />
              项目日志
            </h3>
            <button onClick={() => open({ mode: "note", p })}>
              <Plus />
              写日志
            </button>
          </div>
          <section className="labbox">
            {!p.notes.length && (
              <p>还没有日志。记录一次设计决定、测量结果或下一步计划。</p>
            )}
            {p.notes.map((n) => (
              <div className="logentry" key={n.id}>
                <div className="labrow">
                  <strong>{n.date}</strong>
                  <div className="actions">
                    <button
                      className="link"
                      onClick={() => open({ mode: "note", p, n })}
                    >
                      编辑
                    </button>
                    <button
                      className="link"
                      onClick={() =>
                        confirm("删除这条日志？") &&
                        save((a) => {
                          const x = a.projects.find((x) => x.id === p.id);
                          x.notes = x.notes.filter((y) => y.id !== n.id);
                        })
                      }
                    >
                      删除
                    </button>
                  </div>
                </div>
                <p>{n.text}</p>
              </div>
            ))}
          </section>
          <div className="labrow">
            <h3>
              <Layers3 />
              关联作品 · {works.length}
            </h3>
            <div className="actions">
              <button onClick={() => open({ mode: "batch", projectId: p.id })}>
                批量导入
              </button>
              <button onClick={() => open({ mode: "work", projectId: p.id })}>
                添加作品
              </button>
            </div>
          </div>
          {works.length > 0 && <Showcase d={d} items={works} go={go} />}
          <section className="labbox">
            <h3>
              <Cpu />
              物料与采购
            </h3>
            <p>
              按项目名称关联 · {parts.length} 种元件 · {orders.length} 条采购 ·{" "}
              {logs.length} 条流水
            </p>
            <div className="actions">
              {parts.map((x) => (
                <button key={x.id} onClick={() => detail(x)}>
                  {x.model} × {sum(x)}
                </button>
              ))}
              <button
                onClick={() =>
                  open({
                    mode: "order",
                    p: { ...blank(), project: p.title, want: 1 },
                  })
                }
              >
                新增采购
              </button>
            </div>
            {orders.map((o) => (
              <p key={o.id}>
                {o.model} · 需求 {o.want} 件 · {o.state}
              </p>
            ))}
            {logs.length > 0 && <Logs rows={logs} />}
          </section>
        </>
      )}
    </>
  );
}
export function Laboratory(props) {
  const { page, d, open, filter, go } = props;
  const [query, Q] = useState(""),
    [selected, S] = useState("");
  if (page === 9) return <Bio d={d} open={open} go={go} />;
  const proj = page === 8,
    items = (proj ? d.projects : d.works) || [],
    record = items.find((x) => x.id === filter.record),
    mode = proj ? "project" : "work";
  if (record) return <RecordPage {...props} p={record} />;
  const rows = items.filter(
    (x) =>
      (!selected || (proj ? x.status : x.projectId) === selected) &&
      [
        x.title,
        x.summary,
        x.role,
        x.kind,
        x.tags,
        x.version,
        x.results,
        x.design,
        x.source,
        x.tests,
        ...(x.notes || []).map((n) => n.text),
      ]
        .join(" ")
        .toLowerCase()
        .includes(normName(query)),
  );
  const Icon = proj ? FolderKanban : Layers3;
  const actions = (
    <div className="actions">
      {!proj && (
        <button onClick={() => open({ mode: "batch" })}>
          <Upload />
          批量导入
        </button>
      )}
      <button className="primary" onClick={() => open({ mode })}>
        <Plus />
        {proj ? "新建项目" : "添加作品"}
      </button>
    </div>
  );
  return (
    <>
      {!items.length ? (
        <section className="labempty">
          <div className="emptyArt">
            <Icon />
          </div>
          <h2>{proj ? "记录第一段项目经历" : "添加第一件作品"}</h2>
          <p>
            {proj
              ? "从项目目标和你的分工写起，持续补充进展、调试日志和最终成果。"
              : "用实物照片或 PCB 截图展示设计。多块板子可以分别建档，再关联到同一个项目。"}
          </p>
          {actions}
        </section>
      ) : (
        <>
          <div className="labrow">
            <div className="actions">
              <input
                type="search"
                placeholder={
                  proj ? "搜索项目、技术或日志" : "搜索作品、版本或标签"
                }
                value={query}
                onChange={(e) => Q(e.target.value)}
              />
              <select
                aria-label={proj ? "项目状态" : "筛选项目"}
                value={selected}
                onChange={(e) => S(e.target.value)}
              >
                <option value="">{proj ? "全部状态" : "全部项目"}</option>
                {proj
                  ? stages.map((s) => <option key={s}>{s}</option>)
                  : d.projects?.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
              </select>
            </div>
            {actions}
          </div>
          {rows.length ? (
            <Showcase items={rows} go={go} d={d} />
          ) : (
            <section className="hint">未找到匹配记录。</section>
          )}
        </>
      )}
    </>
  );
}
