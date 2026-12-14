import { labName } from "./brand";
import {
  ArrowRight,
  Cpu,
  FolderKanban,
  Layers3,
  Pencil,
  Plus,
  Star,
  UserRound,
  ArrowUpRight,
} from "lucide-react";
import { Avatar } from "./Laboratory";
import type { DB } from "./model";
import type { Project, Work } from "./lab";
import "./personal.css";

// Isometric PCB illustration, kept separate from the user's work covers.
function Circuit() {
  return (
    <svg
      className="circuit"
      aria-hidden="true"
      viewBox="0 0 420 260"
      fill="none"
    >
      <defs>
        <pattern id="dots" width="20" height="12" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="1" fill="currentColor" opacity=".26" />
        </pattern>
        <g
          id="traces"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        >
          {[
            "M44 -29H79L107 -57H160",
            "M44 -19H95L110 -34H142",
            "M44 -9H118L151 24H188",
            "M44 1H95L134 40H161",
            "M44 11H80L124 55H141",
            "M44 21H70L100 51V83",
            "M44 31H59L85 57V110",
          ].map((path, i) => (
            <path key={i} d={path} />
          ))}
          {[
            [160, -57],
            [142, -34],
            [188, 24],
            [161, 40],
            [141, 55],
            [100, 83],
            [85, 110],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="3.5" fill="var(--panel)" />
          ))}
        </g>
        <g id="pins">
          {Array.from({ length: 9 }, (_, i) => (
            <rect
              key={i}
              x={-39 + i * 9}
              y="-56"
              width="5.8"
              height="14"
              rx="1"
              fill="#f9fcff"
              stroke="#4b81ee"
              strokeWidth="1.2"
            />
          ))}
        </g>
      </defs>
      <rect width="420" height="260" fill="url(#dots)" />
      <g transform="translate(218 151) matrix(1 .56 -1 .56 0 0)">
        {[0, 90, 180, 270].map((a) => (
          <use
            key={a}
            href="#traces"
            transform={"rotate(" + a + ")"}
            opacity=".5"
          />
        ))}
        <rect
          x="-53"
          y="-53"
          width="106"
          height="106"
          rx="8"
          fill="#427aea"
          opacity=".14"
        />
        <g transform="translate(-9 -9)">
          {[0, 90, 180, 270].map((a) => (
            <use key={a} href="#pins" transform={"rotate(" + a + ")"} />
          ))}
          <rect x="-46" y="-46" width="92" height="92" rx="5" fill="#1642ac" />
          <path d="M-46 42l-12 -12 88 -88 16 16v84Z" fill="#194ab7" />
          <g transform="translate(-13 -13)">
            <rect
              x="-46"
              y="-46"
              width="92"
              height="92"
              rx="5"
              fill="#2763ee"
              stroke="#679aff"
              strokeWidth="2"
            />
            <rect
              x="-39"
              y="-39"
              width="78"
              height="78"
              rx="3"
              stroke="#8cb9ff"
            />
            <circle cx="-32" cy="32" r="2.5" fill="white" />
            <path
              d="M-32 1H-17L-8 -20 3 20 13 1H32"
              stroke="white"
              strokeWidth="4"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </g>
    </svg>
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
    .slice(0, 3);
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
  go,
  open,
}: {
  d: DB;
  go: Function;
  open: Function;
}) {
  const b = d.profile;
  return (
    <div className="personal">
      <section className="welcome">
        <Circuit />
        <div className="identity">
          <div className="portrait">{b ? <Avatar d={d} /> : <UserRound />}</div>
          <div>
            <small>个人介绍</small>
            <h2>{b ? d.user : labName}</h2>
            {b && (
              <div>
                {[b.headline, b.organization].filter(Boolean).join(" · ")}
              </div>
            )}
          </div>
        </div>
        <p>
          {b ? b.about : "介绍一下自己，写下你感兴趣的技术和正在探索的方向。"}
        </p>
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
