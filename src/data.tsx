import { siteName } from "./brand";
import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { type BoardFile, type Work, isCloudFile, validateLab } from "./lab";
import {
  blank,
  check,
  post,
  sum,
  locationOf,
  similar,
  uid,
  integer,
} from "./model";
import { fields } from "./forms";
import { get, update } from "idb-keyval";
import { seed } from "./model";
import { exportSnapshot, loadCloud, writeCloud } from "./cloud";
export const isCloud = import.meta.env.MODE === "cloud";
export const isDemo = import.meta.env.MODE === "demo";
const key = "electrolab:1";
export async function load() {
  // The public demo must never read or initialize the personal database.
  if (isDemo) return seed(true);
  if (isCloud) return loadCloud();
  return (await get(key)) ?? seed(false);
}
export async function persist(old, next) {
  if (isDemo) return;
  if (isCloud) return writeCloud(old, next);
  next.rev = uid();
  await update(key, (x: any) => {
    if (x?.rev !== old.rev) throw Error("其他页面已更新库存，请刷新后重试");
    return next;
  });
}
function download(s, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([s]));
  a.download = siteName + "." + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const names = {
  model: "型号",
  cat: "分类",
  qty: "数量",
  loc: "位置",
  ...fields,
  params: "分类参数",
  bins: "位置明细",
  demo: "演示",
};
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
function ProjectFiles({ works }: { works: Work[] }) {
  const files = works.filter((w) => w.attachment || w.link || w.source);
  if (!files.length) return null;
  return (
    <section className="pad">
      <h3>工程文件</h3>
      {files.map((w) => (
        <div key={w.id} style={{ marginTop: 18, overflowWrap: "anywhere" }}>
          <strong>{[w.title, w.version].filter(Boolean).join(" · ")}</strong>
          <p style={{ whiteSpace: "pre-line" }}>
            {w.source || w.attachment?.name}
          </p>
          <div className="actions">
            {w.attachment && (
              <button
                onClick={() => downloadBoard(w.attachment)}
                aria-label={"下载工程 · " + w.title}
              >
                <Download /> 下载工程 · .epro2
              </button>
            )}
            {w.link && (
              <a href={w.link} target="_blank" rel="noreferrer">
                <ExternalLink /> 查看工程资料
              </a>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
export function Data({ d, save, clear }: any) {
  const [preview, S] = useState<any>(null);
  async function output(xlsx) {
    try {
      const rows = [
        Object.values(names),
        ...d.parts.map((p) =>
          Object.keys(names).map((k) =>
            String(
              {
                qty: sum(p),
                loc: locationOf(p),
                demo: p.demo ? "是" : "否",
                params: JSON.stringify(p.params || {}),
                bins: JSON.stringify(p.bins),
              }[k] ??
                p[k] ??
                "",
            ),
          ),
        ),
      ];
      if (xlsx) {
        const { workbook } = await import("./excel");
        if (rows.flat().some((x) => x.length > 32767))
          throw Error("图片过大，请使用 CSV 或 JSON");
        download(workbook(rows), "xlsx");
      } else
        download(
          "\ufeff" +
            (await import("papaparse")).default.unparse(rows, {
              escapeFormulae: true,
            }),
          "csv",
        );
    } catch (e) {
      alert(e.message);
    }
  }
  async function read(file: File) {
    S(null);
    try {
      if (file.name.endsWith(".json")) {
        const a = JSON.parse(await file.text());
        validateLab(a);
        if (
          a.version !== 1 ||
          !Array.isArray(a.parts) ||
          !Array.isArray(a.orders) ||
          !Array.isArray(a.logs) ||
          !a.places.includes("未指定") ||
          !Object.hasOwn(a.cats, "其他") ||
          typeof a.user !== "string" ||
          !Object.values(a.cats).every((v) => typeof v === "string") ||
          !a.places.every((x) => typeof x === "string") ||
          new Set(a.parts.map((x) => x.id)).size !== a.parts.length
        )
          throw Error("备份结构不正确");
        for (let p of [...a.parts, ...a.orders]) {
          check(p);
          if (
            [
              "name",
              "brand",
              "tags",
              "pkg",
              "spec",
              "note",
              "project",
              "code",
              "url",
              "image",
              "sheet",
            ].some((k) => p[k] != null && typeof p[k] !== "string") ||
            typeof p.id !== "string" ||
            Object.values(p).some(
              (v) => typeof v === "object" && v !== p.params && v !== p.bins,
            ) ||
            !Object.values(p.params || {}).every((v) => typeof v === "string")
          )
            throw Error("元件字段无效");
        }
        if (
          a.orders.some(
            (o) =>
              !integer(o.want) ||
              !o.want ||
              (o.qty !== undefined && !integer(o.qty)),
          )
        )
          throw Error("采购数量无效");
        if (
          a.logs.some(
            (l) =>
              !integer(l.before) ||
              !integer(l.after) ||
              !Number.isFinite(l.amount) ||
              !Number.isFinite(l.at) ||
              Object.values(l).some((x) => typeof x === "object"),
          )
        )
          throw Error("流水无效");
        S({ a, parts: a.parts });
        return;
      }
      let rows: any[] = [];
      if (file.name.endsWith(".xlsx"))
        rows = await (await import("read-excel-file")).default(file);
      else {
        let r = (await import("papaparse")).default.parse(await file.text(), {
          skipEmptyLines: "greedy",
        });
        if (r.errors.some((x) => x.type === "Quotes"))
          throw Error("CSV 引号错误");
        rows = r.data;
      }
      const header = rows.shift().map((x) => String(x).trim());
      if (!header.includes("型号"))
        throw Error("需要「型号」列，可按库存导出格式填写");
      let seen = [...d.parts];
      let parts = rows.map((row) => {
        const obj: any = Object.fromEntries(
          Object.entries(names).map(([k, n]) => [
            k,
            String(row[header.indexOf(n)] ?? "").trim(),
          ]),
        );
        let { loc, qty, bins, demo, params, ...rest } = obj;
        let p = {
          ...blank(),
          ...rest,
          cat: rest.cat || "其他",
          min: +rest.min,
          price: +rest.price,
          demo: demo === "是",
          params: JSON.parse(params || "{}"),
          bins: bins ? JSON.parse(bins) : { [loc || "未指定"]: +qty },
        };
        check(p);
        if (!Object.values(p.params).every((x) => typeof x === "string"))
          throw Error("参数格式错误");
        let duplicate = seen.some((x) => similar(x, p));
        seen.push(p);
        return { ...p, duplicate };
      });
      if (!parts.length) throw Error("没有可导入的记录");
      S({ parts });
    } catch (e) {
      alert("导入失败，" + e.message);
    }
  }
  return (
    <>
      {!isDemo && <ProjectFiles works={d.works ?? []} />}
      <section className="pad">
        <h3>库存清单</h3>
        <p>
          表格首行使用中文列名，至少包含「型号」。支持数量、位置、分类等列，多位置以「位置明细」为准。
        </p>
        <div className="actions">
          <button onClick={() => output(true)}>导出 Excel</button>
          <button onClick={() => output(false)}>导出 CSV</button>
        </div>
        <h3>完整备份</h3>
        <p>
          JSON
          包含个人介绍、项目经历、作品集、元器件、分类、位置、流水、采购清单和设置。
          {isCloud
            ? "恢复会覆盖所有设备看到的云端数据，请先下载当前备份。"
            : "清理浏览器或更换设备前请先备份。"}
        </p>
        <button
          onClick={() =>
            isCloud
              ? exportSnapshot(d, siteName)
              : download(
                  JSON.stringify(
                    d,
                    isDemo
                      ? (key, value) =>
                          key === "attachment" ? undefined : value
                      : undefined,
                  ),
                  "json",
                )
          }
        >
          下载 JSON 备份
        </button>
        {isDemo ? (
          <p>公开演示仅使用虚拟数据，导入与恢复请在个人版中操作。</p>
        ) : (
          <>
            <h3>导入与恢复</h3>
            <input
              type="file"
              accept=".xlsx,.csv,.json"
              onChange={(e) => {
                if (e.target.files[0]) read(e.target.files[0]);
                e.target.value = "";
              }}
            />
            {preview && (
              <>
                <p>预览 · 共 {preview.parts.length} 条</p>
                <div className="preview">
                  {preview.parts.map((p, i) => (
                    <p key={i}>
                      {p.model} · {sum(p)} 件 · {locationOf(p)}{" "}
                      {p.duplicate ? "⚠ 疑似重复" : ""}
                    </p>
                  ))}
                </div>
                {preview.a ? (
                  <button
                    onClick={() =>
                      confirm(
                        isCloud
                          ? "确定用此备份覆盖所有设备共用的库存、个人介绍、项目、作品和兴趣收藏？备份中缺少的内容会被清空。"
                          : "确定覆盖当前全部数据？备份中缺少的个人介绍、项目、作品和兴趣收藏会被清空。",
                      ) &&
                      save((a) => {
                        delete a.profile;
                        delete a.projects;
                        delete a.works;
                        delete a.favorites;
                        delete a.noMotion;
                        delete a.stockDark;
                        Object.assign(a, preview.a);
                        S(null);
                      })
                    }
                  >
                    覆盖恢复
                  </button>
                ) : (
                  <div className="actions">
                    {[true, false].map((skip) => (
                      <button
                        key={String(skip)}
                        onClick={() =>
                          save((a) => {
                            preview.parts
                              .filter((p) => !skip || !p.duplicate)
                              .forEach(({ duplicate, ...p }: any) =>
                                post(a, p, "手动调整", p.project, "表格导入"),
                              );
                            S(null);
                          })
                        }
                      >
                        {skip ? "跳过疑似重复" : "全部独立导入"}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>
      {(isDemo || d.parts.some((p) => p.demo)) && (
        <section className="pad">
          <h3>演示数据</h3>
          <button onClick={clear}>
            {isDemo ? "重置演示" : "清除演示数据"}
          </button>
        </section>
      )}
    </>
  );
}
