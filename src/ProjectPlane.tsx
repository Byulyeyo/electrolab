import { memo, useLayoutEffect, useRef } from "react";
import type { Pcb, Path } from "./epro";

const rad = Math.PI / 180;
// EPRU arcs specify the signed central angle and the next end point.
function append(g: CanvasRenderingContext2D, path: Path) {
  if (path[0] === "CIRCLE") {
    const [, x, y, r] = path.map(Number);
    if (!(r > 0)) return;
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, 2 * Math.PI);
    return;
  }
  if (path[0] === "R") {
    const [, x, y, w, h, , r] = path.map(Number);
    g.roundRect(x, y - h, w, h, Math.max(0, r || 0));
    return;
  }
  let x = Number(path[0]),
    y = Number(path[1]);
  g.moveTo(x, y);
  for (let i = 2; i < path.length;) {
    if (path[i] === "L") {
      i++;
      continue;
    }
    let theta = 0;
    if (path[i] === "ARC") {
      theta = Number(path[i + 1]) * rad;
      i += 2;
    }
    const u = Number(path[i++]),
      v = Number(path[i++]);
    if (!Number.isFinite(u) || !Number.isFinite(v)) return;
    if (Math.abs(theta) > 1e-6) {
      const k = 0.5 / Math.tan(theta / 2);
      const cx = (x + u) / 2 - (v - y) * k,
        cy = (y + v) / 2 + (u - x) * k;
      const a = Math.atan2(y - cy, x - cx);
      g.arc(cx, cy, Math.hypot(x - cx, y - cy), a, a + theta, theta < 0);
    } else g.lineTo(u, v);
    x = u;
    y = v;
  }
}

function draw(canvas: HTMLCanvasElement, b: Pcb, i: number, net: string) {
  const scale =
    Math.min(2200, Math.max(480, canvas.clientWidth * devicePixelRatio * 1.4)) /
    Math.max(b.width, b.height);
  canvas.width = Math.round(b.width * scale);
  canvas.height = Math.round(b.height * scale);
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(scale, 0, 0, -scale, -b.x * scale, b.y * scale);
  g.lineCap = g.lineJoin = "round";
  const layer = i === 1 ? 1 : 2;
  const color = ["#8ff8ff", "#ffad62", "#68ffe1", "#b49dff"][i];
  const ink = (name: string, normal = color) =>
    net && net === name ? "#fffda0" : normal;
  const strength = (name: string) => (!net || net === name ? 1 : 0.11);
  g.beginPath();
  g.roundRect(b.x, b.y - b.height, b.width, b.height, b.radius);
  g.fillStyle = ["#07223b92", "#160e2299", "#064e48ed", "#131639c4"][i];
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 21;
  g.stroke();
  g.clip();
  function linework(v: { path: Path; width: number }) {
    g.beginPath();
    append(g, v.path);
    g.lineWidth = v.width || 5;
    g.stroke();
  }
  if (i === 0) {
    function text(label: Pcb["labels"][number], value: string) {
      if (!Number.isFinite(label.x) || !Number.isFinite(label.y)) return;
      g.save();
      g.translate(label.x, label.y);
      g.rotate(label.angle * rad);
      g.scale(1, -1);
      if (label.origin === "CENTER_MIDDLE") {
        g.textAlign = "center";
        g.textBaseline = "middle";
      }
      g.fillStyle = "#e3fdff";
      g.font = "bold " + (label.fontSize || 42) + "px monospace";
      g.fillText(value, 0, 0);
      g.restore();
    }
    for (const label of b.labels) text(label, label.text);
    g.strokeStyle = color;
    for (const s of b.silk) linework(s);
    for (const part of b.parts) {
      g.save();
      g.globalAlpha = !net || part.pads.some((p) => p.net === net) ? 1 : 0.18;
      g.translate(part.x, part.y);
      g.rotate(part.angle * rad);
      for (const s of part.silk) linework(s);
      g.restore();
      const label = part.label;
      if (label?.valueVisible) text(label, label.value);
    }
  } else if (i !== 2) {
    // Cached POURED paths use ten times the coordinate unit of LINE and PAD.
    g.save();
    g.scale(10, 10);
    for (const p of b.copper) {
      if (p.layer !== layer) continue;
      g.fillStyle = g.strokeStyle = ink(p.net);
      g.globalAlpha = net && net === p.net ? 0.54 : 0.19 * strength(p.net);
      for (const region of p.regions) {
        g.beginPath();
        for (const path of region.path) append(g, path);
        if (region.fill) g.fill("evenodd");
        else {
          g.lineWidth = region.strokeWidth;
          g.stroke();
        }
      }
    }
    g.restore();
    for (const l of b.tracks) {
      if (l.layerId !== layer) continue;
      g.globalAlpha = strength(l.netName);
      g.strokeStyle = ink(l.netName);
      g.lineWidth = l.width;
      g.beginPath();
      g.moveTo(l.startX, l.startY);
      g.lineTo(l.endX, l.endY);
      g.stroke();
    }
    for (const tear of b.tears) {
      if (tear.layerId !== layer) continue;
      g.globalAlpha = strength(tear.netName);
      g.fillStyle = ink(tear.netName);
      g.beginPath();
      append(g, tear.path);
      g.fill();
    }
  }
  for (const fill of b.fills) {
    if (fill.layerId === 12) {
      g.globalAlpha = 1;
      g.fillStyle = "#020d18";
      g.strokeStyle = color;
      g.lineWidth = 5;
      g.beginPath();
      for (const path of fill.path) append(g, path);
      g.fill("evenodd");
      g.stroke();
      continue;
    }
    if (i === 2 || i === 0 || fill.layerId !== layer) continue;
    g.globalAlpha = strength(fill.netName);
    g.fillStyle = ink(fill.netName);
    g.beginPath();
    for (const path of fill.path) append(g, path);
    g.fill("evenodd");
  }
  for (const pad of b.pads) {
    if ((i === 3 || i === 2) && !pad.through) continue;
    g.save();
    g.globalAlpha = strength(pad.net);
    g.translate(pad.x, pad.y);
    g.rotate(pad.angle * rad);
    const { width: w, height: h, padType, radius } = pad.shape;
    if (i !== 2) {
      g.fillStyle = ink(pad.net, i === 0 ? "#93e5ff" : "#ffe1a1");
      g.beginPath();
      if (padType === "ELLIPSE")
        g.ellipse(0, 0, w / 2, h / 2, 0, 0, 2 * Math.PI);
      else
        g.roundRect(
          -w / 2,
          -h / 2,
          w,
          h,
          padType === "OVAL" ? Math.min(w, h) / 2 : radius || 0,
        );
      g.fill();
    }
    if (pad.hole) {
      const { width, height } = pad.hole;
      g.fillStyle = "#021122";
      g.beginPath();
      g.roundRect(
        -width / 2,
        -height / 2,
        width,
        height,
        Math.min(width, height) / 2,
      );
      g.fill();
    }
    g.restore();
  }
  if (i !== 0)
    for (const via of b.vias) {
      g.globalAlpha = strength(via.netName);
      g.fillStyle = ink(via.netName, "#ffe7aa");
      g.beginPath();
      g.arc(via.centerX, via.centerY, via.viaDiameter / 2, 0, 2 * Math.PI);
      g.fill();
      g.fillStyle = "#021122";
      g.beginPath();
      g.arc(via.centerX, via.centerY, via.holeDiameter / 2, 0, 2 * Math.PI);
      g.fill();
    }
}

export const ProjectPlane = memo(function ProjectPlane({
  board,
  index,
  net,
  visible,
}: {
  visible: boolean;
  board: Pcb;
  index: number;
  net: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (!visible) return;
    const canvas = ref.current;
    if (canvas.clientWidth) draw(canvas, board, index, net);
    let timer = 0,
      last = canvas.clientWidth;
    const observer = new ResizeObserver(() => {
      if (last === canvas.clientWidth) return;
      const first = !last;
      last = canvas.clientWidth;
      clearTimeout(timer);
      if (!last) return;
      if (first) return draw(canvas, board, index, net);
      timer = window.setTimeout(() => draw(canvas, board, index, net), 100);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [board, index, net, visible]);
  return <canvas ref={ref} aria-hidden="true" />;
});
