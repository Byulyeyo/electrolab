import { unzipSync, strFromU8 } from "fflate";

export type Path = (string | number)[];
type Pad = { padType: string; width: number; height: number; radius?: number };
type Fields = {
  layerId: number;
  netName: string;
  x: number;
  y: number;
  angle: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  width: number;
  centerX: number;
  centerY: number;
  holeDiameter: number;
  viaDiameter: number;
  origin: string;
  text: string;
  parentId: string;
  key: string;
  value: string;
  valueVisible: boolean;
  fontSize: number;
  padNet: string;
  defaultPad: Pad;
  padAngle: number;
  hole?: Pad;
  path: Path;
  pourFill: { fill: boolean; strokeWidth: number; path: Path[] }[];
  layerType: string;
  use: boolean;
};
type Entry = { type: string; id: string; v: Fields };
type Document = { uuid: string; docType: string; rows: Entry[] };
const byType = (d: Document, t: string) =>
  d.rows.filter((row) => row.type === t);
const finite = (...a: number[]) => a.every(Number.isFinite);
function compoundId(id: string) {
  try {
    const a = JSON.parse(id);
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}
function readDocuments(text: string) {
  const documents: Document[] = [];
  let doc: Document;
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const end = line.indexOf("||");
    if (end < 0) throw Error("无法识别工程记录格式");
    const { type, id } = JSON.parse(line.slice(0, end));
    // A record ending in ||| has no payload (deleted primitive).
    const payload = line.slice(end + 2, line.endsWith("|") ? -1 : undefined);
    if (!payload) continue;
    if (type === "DOCHEAD") {
      const { docType, uuid } = JSON.parse(payload);
      doc = { docType, uuid, rows: [] };
      if (docType === "PCB" || docType === "FOOTPRINT") documents.push(doc);
    } else if (doc?.docType === "PCB" || doc?.docType === "FOOTPRINT") {
      doc.rows.push({ type, id, v: JSON.parse(payload) });
    }
  }
  return documents;
}
function extract(pcb: Document, footprints: Map<string, Document>) {
  const outlines = byType(pcb, "POLY").filter((z) => z.v.layerId === 11);
  const [shape, x, y, width, height, angle, radius] = outlines[0]?.v.path ?? [];
  if (
    outlines.length !== 1 ||
    shape !== "R" ||
    angle ||
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof width !== "number" ||
    typeof height !== "number" ||
    !(width > 0 && height > 0) ||
    !finite(x, y, width, height)
  )
    throw Error("当前支持单个矩形或圆角矩形板框。");
  if (
    byType(pcb, "LAYER").some(
      ({ v }) => v.use && v.layerType?.includes("INNER"),
    ) ||
    byType(pcb, "ARC").length ||
    byType(pcb, "LINE").some(({ v }) => v.layerId > 15)
  )
    throw Error("检测到内层或圆弧走线，当前仅支持双面直线布线。");
  const attrs = new Map<string, Map<string, Fields>>();
  for (const { v } of byType(pcb, "ATTR")) {
    if (!attrs.has(v.parentId)) attrs.set(v.parentId, new Map());
    attrs.get(v.parentId).set(v.key, v);
  }
  const nets = new Map<string, string>();
  for (const { id, v } of byType(pcb, "PAD_NET")) {
    const [, part, , pad] = compoundId(id);
    nets.set(part + "/" + pad, v.padNet);
  }
  let count = 0;
  const parts = byType(pcb, "COMPONENT").map(({ id, v }) => {
    const a = attrs.get(id),
      foot = footprints.get(a?.get("Footprint")?.value);
    if (!foot || !finite(v.x, v.y, v.angle) || v.layerId !== 1)
      throw Error("缺少可用的顶面封装，当前不支持底面贴装元件。");
    count += foot.rows.length;
    if (count > 250000) throw Error("封装图元过多，无法预览。");
    const pads = byType(foot, "PAD").map((p) => {
      const pad = p.v;
      if (
        !["RECT", "ELLIPSE", "OVAL"].includes(pad.defaultPad?.padType) ||
        !finite(
          pad.centerX,
          pad.centerY,
          pad.defaultPad.width,
          pad.defaultPad.height,
        )
      )
        throw Error("不支持此焊盘形状。");
      const rad = (v.angle * Math.PI) / 180,
        c = Math.cos(rad),
        s = Math.sin(rad);
      return {
        x: v.x + c * pad.centerX - s * pad.centerY,
        y: v.y + s * pad.centerX + c * pad.centerY,
        angle: v.angle + (pad.padAngle || 0),
        shape: pad.defaultPad,
        hole:
          pad.hole?.width === 0 && pad.hole.height === 0 ? undefined : pad.hole,
        through: pad.layerId === 12,
        net: nets.get(id + "/" + p.id) || "",
      };
    });
    return {
      x: v.x,
      y: v.y,
      angle: v.angle,
      pads,
      label: a.get("Designator"),
      silk: byType(foot, "POLY")
        .filter((p) => p.v.layerId === 3)
        .map((p) => p.v),
    };
  });
  const tracks = byType(pcb, "LINE")
    .map((z) => z.v)
    .filter((l) => l.layerId === 1 || l.layerId === 2);
  if (tracks.some((l) => !finite(l.startX, l.endX, l.startY, l.endY, l.width)))
    throw Error("走线坐标无效");
  const vias = byType(pcb, "VIA").map((z) => z.v);
  const pads = parts.flatMap((p) => p.pads);
  const pours = new Map(byType(pcb, "POUR").map((z) => [z.id, z.v]));
  const copper = byType(pcb, "POURED").flatMap(({ id, v }) => {
    // Ignore stale cached fills whose parent copper zone has been deleted.
    const parent = pours.get(compoundId(id)[1]);
    return parent
      ? [{ net: parent.netName, layer: parent.layerId, regions: v.pourFill }]
      : [];
  });
  const fills = byType(pcb, "FILL").map((z) => ({
    ...z.v,
    path: z.v.path as unknown as Path[],
  }));
  const labels = byType(pcb, "STRING")
    .map((z) => z.v)
    .filter((z) => z.layerId === 3);
  const tears = byType(pcb, "TEARDROP").map((z) => z.v);
  const silk = byType(pcb, "POLY")
    .filter((z) => z.v.layerId === 3)
    .map((z) => z.v);
  if (
    vias.some(
      (v) =>
        !finite(v.centerX, v.centerY, v.viaDiameter, v.holeDiameter) ||
        v.viaDiameter <= 0 ||
        v.holeDiameter < 0,
    ) ||
    pads.some(
      (p) =>
        p.shape.width <= 0 ||
        p.shape.height <= 0 ||
        p.shape.radius < 0 ||
        (p.hole && !(p.hole.width > 0 && p.hole.height > 0)),
    ) ||
    Number(radius) < 0
  )
    throw Error("焊盘、过孔或板框尺寸无效。");
  const paths = [
    ...fills.flatMap((f) => f.path),
    ...copper.flatMap((c) => c.regions.flatMap((r) => r.path)),
    ...tears.map((t) => t.path),
    ...silk.map((s) => s.path),
  ];
  if (paths.some((p) => !Array.isArray(p) || p.length < 2))
    throw Error("工程图形格式不受支持。");
  const names = Array.from(
    new Set(
      [...tracks, ...vias, ...fills, ...tears]
        .map((v) => v.netName)
        .concat(
          pads.map((p) => p.net),
          copper.map((c) => c.net),
        )
        .filter((n) => typeof n === "string" && n),
    ),
  ).sort();
  return {
    x,
    y,
    width,
    height,
    radius: Number(radius) || 0,
    parts,
    tracks,
    pads,
    vias,
    copper,
    tears,
    fills,
    silk,
    labels,
    names,
  };
}
export type Pcb = ReturnType<typeof extract>;
export function parseProject(bytes: Uint8Array): Pcb {
  let files: ReturnType<typeof unzipSync>;
  try {
    let expanded = 0;
    files = unzipSync(bytes, {
      filter: (entry) => {
        if (!/\.epru$/i.test(entry.name)) return false;
        expanded += entry.originalSize;
        if (expanded > 24 * 1024 * 1024) throw Error();
        return true;
      },
    });
  } catch {
    throw Error("工程包无效或展开后超过 24 MB。");
  }
  const sources = Object.values(files);
  if (sources.length !== 1)
    throw Error("需要包含单个 .epru 文档的嘉立创 EDA 专业版工程。");
  let docs: Document[];
  try {
    docs = readDocuments(strFromU8(sources[0]));
  } catch {
    throw Error("无法读取此版本的工程记录。");
  }
  const pcbs = docs.filter((d) => d.docType === "PCB");
  if (pcbs.length !== 1) throw Error("请选择只包含一块 PCB 的工程。");
  return extract(
    pcbs[0],
    new Map(
      docs.filter((d) => d.docType === "FOOTPRINT").map((d) => [d.uuid, d]),
    ),
  );
}
