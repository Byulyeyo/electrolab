import { labName } from "./brand";
import {
  ArrowRight,
  Cpu,
  FolderKanban,
  Layers3,
  Pencil,
  Plus,
  Star,
  ArrowUpRight,
} from "lucide-react";
import { Avatar } from "./Laboratory";
import type { DB } from "./model";
import type { Project, Work } from "./lab";
import "./personal.css";

function Circuit({ logo }) {
  return (
    <div className="circuit" aria-hidden="true">
      <svg viewBox="0 0 500 340" fill="none">
        <g stroke="currentColor" strokeWidth=".7" opacity=".5">
          <path d="M4 193L258 5M38 243L329 26M114 315L486 57M0 117L355 337M105 1L493 230M226 4L489 158" />
          {[
            [54, 156],
            [373, 136],
            [186, 67],
            [452, 206],
            [127, 196],
            [286, 294],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3" fill="var(--panel)" />
          ))}
        </g>
      </svg>
      <div className="ceramic">
        {logo ? <img src={logo} alt="" /> : <Cpu />}
      </div>
    </div>
  );
}
function Preview({
  items,
  go,
  open,
  projects,
}: {
  items: (Project | Work)[];
  go: Function;
  open: Function;
  projects: boolean;
}) {
  const page = projects ? 8 : 10,
    Icon = projects ? FolderKanban : Layers3;
  const records = [...items]
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .slice(0, projects ? 3 : 2);
  return (
    <section
      className={"previewArea " + (projects ? "historyArea" : "worksArea")}
    >
      <div className="previewHead">
        <h3>
          <Icon />
          {projects ? "项目经历" : "作品集"}
          <small>{items.length}</small>
        </h3>
        <button className="link" onClick={() => go(page)}>
          查看全部
          <ArrowRight />
        </button>
      </div>
      {records.length ? (
        records.map((item) => {
          const project = "notes" in item;
          return (
            <button
              key={item.id}
              className="recentEntry"
              onClick={() => go(page, { record: item.id })}
            >
              {project ? (
                <i>
                  <FolderKanban />
                </i>
              ) : item.photo ? (
                <img src={item.photo} alt="" />
              ) : (
                <i>
                  <Cpu />
                </i>
              )}
              <div>
                <strong>
                  {item.featured && <Star />}
                  {item.title}
                </strong>
                <small>
                  {(project
                    ? [item.status, item.role, item.start]
                    : [item.kind, item.version, item.date]
                  )
                    .filter(Boolean)
                    .join(" · ")}
                </small>
                {item.summary && <p>{item.summary}</p>}
              </div>
              <ArrowUpRight />
            </button>
          );
        })
      ) : (
        <div className="firstEntry">
          <i>
            <Icon />
          </i>
          <strong>{projects ? "还没有项目经历" : "还没有作品"}</strong>
          <p>
            {projects
              ? "记录项目分工、开发进度和调试日志。"
              : "用实物照片或 PCB 截图展示你的设计。"}
          </p>
          <button onClick={() => open({ mode: projects ? "project" : "work" })}>
            <Plus />
            {projects ? "新建项目" : "添加作品"}
          </button>
        </div>
      )}
    </section>
  );
}
export function PersonalHome({
  d,
  logo,
  go,
  open,
}: {
  logo?: string;
  d: DB;
  go: Function;
  open: Function;
}) {
  const b = d.profile;
  return (
    <div className="personal">
      <section className="welcome">
        <Circuit logo={logo} />
        <div className="identity">
          {b?.photo && (
            <div className="portrait">
              <Avatar d={d} />
            </div>
          )}
          <div>
            <small>个人介绍</small>
            <h2>{b ? "你好，我是 " + d.user : labName}</h2>
            {b && (
              <div>
                {[b.headline, b.organization].filter(Boolean).join(" · ")}
              </div>
            )}
          </div>
        </div>
        <p>{b ? b.about : "记录电路、代码与生活。"}</p>
        {b?.skills && (
          <div className="skills">
            {b.skills
              .split(/[,，、]/)
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 6)
              .map((t, i) => (
                <span key={i}>{t}</span>
              ))}
          </div>
        )}
        <div className="actions">
          <button className="primary" onClick={() => open({ mode: "profile" })}>
            <Pencil />
            {b ? "编辑介绍" : "填写个人介绍"}
          </button>
          {b && (
            <button className="link" onClick={() => go(9)}>
              完整介绍
              <ArrowRight />
            </button>
          )}
        </div>
      </section>
      <Preview projects items={d.projects || []} go={go} open={open} />
      <Preview projects={false} items={d.works || []} go={go} open={open} />
    </div>
  );
}
