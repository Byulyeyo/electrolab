import { attachBoard } from "./boardFile";
import { useState } from "react";
import { today, uid } from "./model";
import { emptyWork, stages, putEntry, validateLab, readWorks } from "./lab";
import { profileDefaults, projectDefaults } from "./Laboratory";
async function shrink(file: File, avatar: boolean) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 16000000)
    throw Error("请选择小于 16 MB 的 PNG、JPEG 或 WebP 图片");
  const image = await createImageBitmap(file);
  const scale = Math.min(
    1,
    (avatar ? 400 : 1600) / Math.max(image.width, image.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/webp", 0.85);
}
export function LabForm({ m, d, save, close }) {
  const album = m.mode === "album",
    favorite = album || m.mode === "star",
    bio = m.mode === "profile",
    project = m.mode === "project",
    note = m.mode === "note",
    batch = m.mode === "batch";
  const [p, S] = useState<any>(() =>
    favorite
      ? m.p || {
          id: uid(),
          kind: m.mode,
          title: "",
          photo: "",
          subtitle: "",
          highlight: "",
          tags: "",
          summary: "",
          link: "",
          featured: false,
        }
      : bio
        ? { ...profileDefaults, ...d.profile, user: d.user }
        : note
          ? m.n || { id: uid(), date: today(), text: "" }
          : m.p ||
            (project
              ? projectDefaults()
              : { ...emptyWork(), projectId: m.projectId || "" }),
  );
  const [file, F] = useState(""),
    [loading, L] = useState(false),
    [err, E] = useState("");
  const patch = (v) => S((old) => ({ ...old, ...v }));
  const field = (key, label, kind = "text", required = false, hint = "") => {
    const attrs = {
      value: p[key] || "",
      onChange: (e) => patch({ [key]: e.target.value }),
      placeholder: hint,
      required,
      maxLength: kind === "area" ? 16000 : kind === "url" ? 2048 : 160,
    };
    return (
      <label>
        {label}
        {required ? " *" : ""}
        {kind === "area" ? (
          <textarea rows={4} {...attrs} />
        ) : (
          <input
            {...attrs}
            type={kind}
            list={key === "title" && project ? "existing-projects" : undefined}
          />
        )}
      </label>
    );
  };
  const select = (
    <label>
      所属项目
      <select
        value={p.projectId}
        onChange={(e) => patch({ projectId: e.target.value })}
      >
        <option value="">独立作品</option>
        {d.projects?.map((x) => (
          <option value={x.id} key={x.id}>
            {x.title}
          </option>
        ))}
      </select>
    </label>
  );
  const photo = (
    <div className="pickpic">
      <label>
        {favorite
          ? album
            ? "专辑封面"
            : "明星照片"
          : bio
            ? "头像"
            : "作品封面"}
        <input
          type="file"
          disabled={loading}
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            e.target.value = "";
            L(true);
            E("");
            try {
              patch({ photo: await shrink(f, bio) });
            } catch (e) {
              E(e.message);
            } finally {
              L(false);
            }
          }}
        />
      </label>
      {p.photo && (
        <div className="actions">
          <img alt="上传预览" src={p.photo} />
          <button type="button" onClick={() => patch({ photo: "" })}>
            移除图片
          </button>
        </div>
      )}
    </div>
  );
  let preview = [],
    error = "";
  if (file)
    try {
      preview = readWorks(file, d, p.projectId);
    } catch (e) {
      error =
        e instanceof SyntaxError ? "请选择格式正确的作品 JSON 文件" : e.message;
    }
  function submit(e) {
    e.preventDefault();
    if (loading) return;
    E("");
    if (
      project &&
      m.p &&
      m.p.title !== p.title.trim() &&
      !confirm(
        "项目改名会同步更新关联的元件、采购与历史流水中的项目名称。确定修改？",
      )
    )
      return;
    try {
      const fn = (a) => {
        if (bio) {
          const { user, ...rest } = p;
          if (!user.trim()) throw Error("请填写显示名称");
          a.user = user.trim();
          a.profile = rest;
        } else if (note) {
          if (!p.text.trim()) throw Error("请填写日志内容");
          const x = a.projects.find((x) => x.id === m.p.id);
          x.notes = [p, ...x.notes.filter((n) => n.id !== p.id)].sort((a, b) =>
            b.date.localeCompare(a.date),
          );
        } else if (batch) {
          if (!preview.length) throw Error("请先选择作品文件");
          a.works = [...preview, ...(a.works || [])];
        } else
          putEntry(a, favorite ? "favorites" : project ? "projects" : "works", {
            ...p,
            title: p.title.trim(),
          });
        validateLab(a, true);
      };
      fn(structuredClone(d));
      save(fn);
    } catch (e) {
      E(e.message);
    }
  }
  return (
    <form className="labform" onSubmit={submit}>
      {favorite ? (
        <>
          {photo}
          <div className="grid">
            {field("title", album ? "专辑名称" : "明星姓名", "text", true)}
            {field("subtitle", album ? "歌手或乐队" : "身份或组合")}
          </div>
          {album && (
            <>
              {field("release", "发行信息", "text", false, "年份 · 专辑类型")}
              {field(
                "tracks",
                "曲目列表（每行一首）",
                "area",
                false,
                "曲名 | 时长 | 音频直链",
              )}
              <small>
                可以只写曲名。填写音频直链后可站内播放，播放时会连接音频来源。音乐平台页面请填在收听链接中。
              </small>
            </>
          )}
          {field("description", album ? "专辑简介" : "艺人简介", "area")}
          {field("highlight", album ? "最喜欢的曲目" : "最喜欢的作品")}
          {field("summary", album ? "收藏感想" : "喜欢的理由", "area")}
          {field("tags", "标签（逗号分隔）")}
          {field("link", album ? "收听链接" : "相关链接", "url")}
          <label className="feature">
            <input
              type="checkbox"
              checked={p.featured}
              onChange={(e) => patch({ featured: e.target.checked })}
            />
            置顶收藏
          </label>
        </>
      ) : bio ? (
        <>
          {photo}
          <div className="grid">
            {field("user", "显示名称", "text", true)}
            {field("headline", "身份或研究方向")}
            {field("organization", "学校或团队")}
            {field("link", "个人主页或 GitHub", "url")}
          </div>
          {field("skills", "技术与兴趣（逗号分隔）")}
          {field("about", "个人简介", "area")}
        </>
      ) : note ? (
        <>
          {field("date", "日期", "date", true)}
          {field("text", "进展、问题或下一步", "area", true)}
        </>
      ) : batch ? (
        <>
          {select}
          <p>
            选择整理好的作品简介
            JSON。一条记录对应一件作品，导入时只追加新作品。嘉立创工程和原理图可先发给助手整理。
          </p>
          <input
            aria-label="作品 JSON"
            type="file"
            accept=".json"
            onChange={async (e) => {
              F("");
              E("");
              const f = e.target.files[0];
              if (!f) return;
              if (f.size > 10000000) return E("作品文件过大，请分批导入");
              L(true);
              try {
                F(await f.text());
              } catch {
                E("读取失败");
              } finally {
                L(false);
              }
            }}
          />
          <details>
            <summary>查看文件格式</summary>
            <pre>
              {JSON.stringify(
                [
                  {
                    title: "作品名称",
                    kind: "PCB",
                    version: "V1",
                    summary: "作品简介",
                    design: "设计要点",
                    tests: "验证结果",
                    source: "工程文件名",
                    link: "",
                    tags: "",
                    date: "",
                  },
                ],
                null,
                2,
              )}
            </pre>
          </details>
          {preview.length > 0 && (
            <div>
              <h3>待导入 {preview.length} 件</h3>
              {preview.map((w) => (
                <p key={w.id}>
                  {w.title} · {w.version} {w.summary}
                </p>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {field("title", project ? "项目名称" : "作品名称", "text", true)}
          {project ? (
            <>
              <datalist id="existing-projects">
                {[
                  ...new Set(
                    [...d.parts, ...d.logs, ...d.orders]
                      .map((x) => x.project)
                      .filter(Boolean),
                  ),
                ].map((s: string) => (
                  <option value={s} key={s} />
                ))}
              </datalist>
              <div className="grid">
                <label>
                  项目状态
                  <select
                    value={p.status}
                    onChange={(e) => patch({ status: e.target.value })}
                  >
                    {stages.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                {field("role", "个人分工")}
                {field("start", "开始日期", "date")}
                {field("end", "结束日期", "date")}
              </div>
              {field("summary", "项目目标与简介", "area")}
              {field("results", "成果与复盘", "area")}
            </>
          ) : (
            <>
              {photo}
              <div className="grid">
                {select}
                {field("kind", "作品类型")}
                {field("version", "版本")}
                {field("date", "完成日期", "date")}
              </div>
              {field("summary", "作品简介", "area")}
              {field("design", "设计要点", "area")}
              {field("tests", "调试与验证", "area")}
              {field("source", "工程文件名或资料说明")}
              <label>
                嘉立创 EDA 工程（.epro2，最多 8 MB）
                <input
                  type="file"
                  accept=".epro2"
                  disabled={loading}
                  onChange={async (e) => {
                    const f = e.target.files[0];
                    if (!f) return;
                    e.target.value = "";
                    L(true);
                    E("");
                    try {
                      patch({ attachment: await attachBoard(f) });
                    } catch (err) {
                      E(err.message);
                    } finally {
                      L(false);
                    }
                  }}
                />
              </label>
              {p.attachment && (
                <small style={{ overflowWrap: "anywhere" }}>
                  已选工程 · {p.attachment.name}，保存后可在全息拆解中查看。
                </small>
              )}
            </>
          )}
          {field("tags", "技术标签（逗号分隔）")}
          {field("link", project ? "项目链接" : "工程或资料链接", "url")}
          <label className="feature">
            <input
              type="checkbox"
              checked={p.featured}
              onChange={(e) => patch({ featured: e.target.checked })}
            />
            展示在个人介绍
          </label>
        </>
      )}
      {(err || error) && (
        <div role="alert" className="warn">
          {err || error}
        </div>
      )}
      <footer>
        <button type="button" onClick={close}>
          取消
        </button>
        <button
          className="primary"
          disabled={loading || (batch && !preview.length)}
        >
          {loading
            ? "处理中…"
            : favorite
              ? "保存收藏"
              : batch
                ? "确认导入"
                : note
                  ? "保存日志"
                  : bio
                    ? "保存介绍"
                    : project
                      ? "保存项目"
                      : "保存作品"}
        </button>
      </footer>
    </form>
  );
}
