import { useState } from "react";
import {
  ArrowRight,
  Disc3,
  ExternalLink,
  Heart,
  Music2,
  Pencil,
  Plus,
  Shuffle,
  Play,
  Star,
  Trash2,
} from "lucide-react";
import { trackRows, removeEntry, type Favorite } from "./lab";
import "./favorites.css";

export const favoritePage = { all: 12, star: 13, album: 14 };
const kinds = ["star", "album"] as const;
function Art({ item }: { item: Favorite }) {
  const album = item.kind === "album";
  return (
    <div className={"favArt " + item.kind}>
      {album && <i className="vinyl" />}
      <div className="sleeve">
        {item.photo ? (
          <img src={item.photo} alt={item.title} />
        ) : album ? (
          <Music2 />
        ) : (
          <Star />
        )}
      </div>
      {item.featured && <Heart className="pinned" aria-label="已置顶" />}
    </div>
  );
}
export function FavoriteDetail({
  item,
  play,
  current,
  save,
  open,
}: {
  item: Favorite;
  play: Function;
  current: string;
  save: Function;
  open: Function;
}) {
  const album = item.kind === "album";
  const rows = trackRows(item.tracks);
  return (
    <div className="favDetail">
      <Art item={item} />
      <div>
        <small>{album ? "A L B U M" : "A R T I S T"}</small>
        <h2>{item.title}</h2>
        {item.release && <p>{item.release}</p>}
        {item.subtitle && <p>{item.subtitle}</p>}
        {item.highlight && (
          <>
            <h3>{album ? "最喜欢的曲目" : "最喜欢的作品"}</h3>
            <p>{item.highlight}</p>
          </>
        )}
        {item.link && (
          <a href={item.link} target="_blank" rel="noreferrer">
            <ExternalLink /> {album ? "打开收听链接" : "查看相关链接"}
          </a>
        )}
        <div className="actions">
          <button onClick={() => open({ mode: item.kind, p: item })}>
            <Pencil />
            编辑收藏
          </button>
          <button
            onClick={() => {
              if (confirm("确定删除收藏「" + item.title + "」？"))
                save((a) => removeEntry(a, "favorites", item.id));
            }}
          >
            <Trash2 />
            删除收藏
          </button>
        </div>
      </div>
      {album && rows.length > 0 && (
        <div className="tracklist">
          <h3>曲目列表</h3>
          {rows.map((t, i) => {
            const key = item.id + ":" + i;
            const info = (
              <>
                <small>{String(i + 1).padStart(2, "0")}</small>
                <strong>{t.title}</strong>
                <small>{t.duration}</small>
              </>
            );
            return t.url ? (
              <button
                className={current === key ? "selected" : ""}
                key={i}
                onClick={() => {
                  play(key);
                }}
              >
                {info}
                <Play />
              </button>
            ) : (
              <div key={i}>{info}</div>
            );
          })}
        </div>
      )}
      <div className="thoughts">
        {item.description && (
          <>
            <h3>{album ? "专辑简介" : "艺人简介"}</h3>
            <p>{item.description}</p>
          </>
        )}
        {item.summary && (
          <>
            <h3>{album ? "收藏感想" : "喜欢的理由"}</h3>
            <p>{item.summary}</p>
          </>
        )}
        <div className="skills">
          {item.tags
            .split(/[,，、]/)
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t, i) => (
              <span key={i}>{t}</span>
            ))}
        </div>
      </div>
    </div>
  );
}
export function Favorites({ page, d, go, open }) {
  const [query, setQuery] = useState("");
  const all = page === favoritePage.all;
  const items: Favorite[] = (d.favorites || []).filter(
    (x: Favorite) => all || page === favoritePage[x.kind],
  );
  const matches = items
    .filter((x) =>
      [
        x.title,
        x.subtitle,
        x.description,
        x.summary,
        x.tags,
        x.highlight,
        x.tracks,
        x.release,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => Number(b.featured) - Number(a.featured));
  const show = (p: Favorite) => open({ mode: "favoriteDetail", p });
  return (
    <div className="favorites">
      {!all && (
        <button className="link" onClick={() => go(favoritePage.all)}>
          返回兴趣收藏
        </button>
      )}
      {items.length > 0 && (
        <div className="labrow">
          <input
            type="search"
            placeholder="搜索收藏、曲目或标签"
            aria-label="搜索收藏"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {matches.length > 0 && (
            <button
              onClick={() =>
                show(matches[Math.floor(Math.random() * matches.length)])
              }
            >
              <Shuffle />
              随机看看
            </button>
          )}
        </div>
      )}
      {kinds.map((kind) => {
        if (!all && page !== favoritePage[kind]) return null;
        const album = kind === "album",
          Icon = album ? Disc3 : Star;
        const rows = matches.filter((x) => x.kind === kind);
        const add = (
          <button onClick={() => open({ mode: kind })}>
            <Plus />
            {album ? "添加专辑" : "添加明星"}
          </button>
        );
        const hasItems = items.some((x) => x.kind === kind);
        return (
          <section key={kind} className={"favShelf " + kind}>
            <div className="labrow">
              <h3>
                <Icon />
                {album ? "喜欢的专辑" : "喜欢的明星"}{" "}
                <small>{rows.length}</small>
              </h3>
              <div className="actions">
                {hasItems && add}
                {all && (
                  <button
                    className="link"
                    onClick={() => go(favoritePage[kind])}
                  >
                    查看全部
                    <ArrowRight />
                  </button>
                )}
              </div>
            </div>
            {rows.length ? (
              <div
                className={
                  all && !query.trim() ? "favGrid previewGrid" : "favGrid"
                }
              >
                {(all && !query.trim()
                  ? rows.slice(0, album ? 6 : 8)
                  : rows
                ).map((x) => (
                  <button key={x.id} onClick={() => show(x)}>
                    <Art item={x} />
                    <strong>{x.title}</strong>
                    <small>{x.subtitle || x.highlight}</small>
                  </button>
                ))}
              </div>
            ) : hasItems ? (
              <p>未找到匹配的收藏</p>
            ) : (
              <div className="emptyShelf">
                <i>
                  <Icon />
                </i>
                <div>
                  <strong>{album ? "收藏第一张专辑" : "收藏第一位明星"}</strong>
                  <p>
                    {album
                      ? "放上封面，记下最喜欢的那首歌。"
                      : "选一张照片，写下喜欢的理由。"}
                  </p>
                </div>
                {add}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
