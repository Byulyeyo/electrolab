import { siteName } from "./brand";
type Pen = CanvasRenderingContext2D;
type Pt = [number, number];
const tau = Math.PI * 2;
export const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const a = clamp(v);
  return a * a * (3 - 2 * a);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function texture(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c.getContext("2d", { willReadFrequently: true });
}
export function fit(canvas: HTMLCanvasElement) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  const ratio = Math.min(
    devicePixelRatio,
    2,
    Math.sqrt(3600000 / Math.max(1, w * h)),
  );
  canvas.width = Math.max(1, w * ratio);
  canvas.height = Math.max(1, h * ratio);
  const g = canvas.getContext("2d");
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { g, w, h };
}
// Sample the site's own dark ink. Public builds use an IC symbol.
export function emblem(image?: HTMLImageElement) {
  const g = texture(320);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, 320, 320);
  if (image?.naturalWidth) {
    const s = 320 / Math.max(image.naturalWidth, image.naturalHeight);
    const w = s * image.naturalWidth,
      h = s * image.naturalHeight;
    g.drawImage(image, (320 - w) / 2, (320 - h) / 2, w, h);
  } else {
    g.fillStyle = "black";
    g.fillRect(65, 65, 190, 190);
    g.clearRect(92, 92, 136, 136);
    g.fillRect(115, 115, 90, 90);
    for (let i = 0; i < 4; i++) {
      for (let n = 93; n <= 227; n += 42) g.fillRect(n, 33, 10, 36);
      g.translate(320, 0);
      g.rotate(Math.PI / 2);
    }
  }
  const data = g.getImageData(0, 0, 320, 320);
  for (let i = 0; i < data.data.length; i += 4) {
    data.data[i + 3] = data.data[i + 3] * clamp((196 - data.data[i]) / 150);
    data.data[i] = data.data[i + 1] = data.data[i + 2] = 255;
  }
  g.putImageData(data, 0, 0);
  return g.canvas;
}
function line(g: Pen, color: string, width: number, ...points: Pt[]) {
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
function glow(g: Pen, x: number, y: number, r: number, color: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, color);
  grad.addColorStop(1, color.slice(0, 7) + "00");
  g.fillStyle = grad;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function bootFrame(
  view: ReturnType<typeof fit>,
  chip: HTMLCanvasElement,
  logo: HTMLCanvasElement,
  t: number,
) {
  const { g, w, h } = view,
    r = chip.getBoundingClientRect(),
    unit = Math.min(w * 0.35, h * 0.35, 310);
  const land = smooth((t - 0.56) / 0.39),
    fade = smooth((t - 0.86) / 0.14);
  const x = mix(w / 2, r.left + r.width / 2, land),
    y = mix(h * 0.48, r.top + r.height / 2, land);
  g.clearRect(0, 0, w, h);
  g.save();
  g.globalAlpha = 1 - fade;
  g.fillStyle = "#020814";
  g.fillRect(0, 0, w, h);
  glow(g, x, y, unit * 2, "#12397aa0");
  g.save();
  g.translate(x, y);
  g.globalAlpha = (1 - land) * smooth(t * 8);
  glow(g, 0, 0, 9 + unit * t * t * 0.41, "#9afaff");
  for (let i = 0; i < 4; i++) {
    for (let n = -5; n <= 5; n++) {
      const a = (n * unit) / 25,
        b = unit * (0.62 + 0.042 * Math.abs(n)),
        c = a * 2.75;
      const p = clamp((t - 0.016 * Math.abs(n) - i * 0.012) / 0.36);
      const path: Pt[] = [
        [Math.max(w, h), c],
        [b + Math.abs(c - a), c],
        [b, a],
        [unit * 0.363, a],
      ];
      line(g, "#29659174", 0.9, ...path);
      const end = (1 - p) * Math.max(w, h) + p * unit * 0.363;
      const yy =
        a + Math.sign(n) * Math.max(0, Math.min(end - b, Math.abs(c - a)));
      g.save();
      g.beginPath();
      g.rect(end, -h, 140, 2 * h);
      g.clip();
      const grad = g.createLinearGradient(end, 0, end + 140, 0);
      grad.addColorStop(0, "#d2ffff");
      grad.addColorStop(1, "#279cff00");
      g.strokeStyle = grad;
      g.lineWidth = 1.45;
      g.stroke(new Path2D("M" + path.join(" L")));
      g.restore();
      glow(g, end, yy, 8, "#65faff");
    }
    g.rotate(Math.PI / 2);
  }
  g.restore();
  const stage = smooth((t - 0.5) / 0.29);
  const size = mix(unit * 1.75, r.width, land);
  g.globalAlpha = stage * (1 - fade);
  g.drawImage(chip, x - size / 2, y - size * 0.34, size, size * 0.68);
  g.save();
  g.translate(x, y - size * 0.02 * stage);
  g.scale(1, 1 - 0.29 * stage);
  g.rotate(0.68 * stage);
  const side = mix(unit, size * 0.25, stage);
  if (!chip.closest(".dark") && stage > 0.1)
    g.filter = "brightness(" + (1 - 0.88 * stage) + ")";
  g.globalAlpha = smooth((t - 0.16) / 0.27) * (1 - fade);
  g.shadowColor = "#58e7ff";
  g.shadowBlur = 24 * (1 - stage);
  g.drawImage(logo, -side / 2, -side / 2, side, side);
  g.restore();
  g.globalAlpha = smooth((t - 0.27) / 0.17) * (1 - smooth((t - 0.49) / 0.13));
  g.fillStyle = "#ebfbff";
  g.font = "600 22px system-ui";
  g.textAlign = "center";
  g.fillText(siteName, w / 2, h * 0.48 + unit * 0.52);
  g.restore();
}
function floorplan() {
  const g = texture(1536);
  g.fillStyle = "#0a192f";
  g.fillRect(0, 0, 1536, 1536);
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 4; n++) {
    for (let i = 0; i < 13; i++) {
      const x = 40 + i * 55;
      g.fillStyle = "#e9b969";
      g.fillRect(x, 14, 34, 18);
      g.fillStyle = "#ffe4a5";
      g.fillRect(x + 2, 16, 30, 2);
      for (let j = 0; j < 5; j++) {
        const y = 78 + j * 129;
        g.fillStyle = ["#213e61", "#124758", "#383969", "#22557a"][
          Math.floor(random() * 4)
        ];
        g.fillRect(x, y, 48, 119);
        for (let k = 0; k < 22; k++) {
          g.fillStyle = random() < 0.26 ? "#b0f9fc" : "#518aa6";
          g.fillRect(x + 3, y + 4 + k * 5, random() * 24 + 15, 1.6);
        }
      }
      for (let j = 0; j < 4; j++) {
        const a = x + 5 + j * 10;
        line(g, "#84d7e8", 2, [a, 37], [a, 48], [a + 16, 64], [a + 16, 74]);
      }
    }
    for (let j = 0; j < 26; j++) {
      const y = 741 + j * 2;
      line(
        g,
        j % 4 ? "#59bcd6" : "#eeaa69",
        1,
        [22, y],
        [566 + j * 2, y],
        [650 + j * 2, y - 84],
        [728, y - 84],
      );
    }
    g.translate(1536, 0);
    g.rotate(Math.PI / 2);
  }
  return g.canvas;
}
// Precompute the final mark as runs of tiny copper traces.
function signature(logo: HTMLCanvasElement) {
  const g = texture(156);
  g.drawImage(logo, 0, 0, 156, 156);
  const pixels = g.getImageData(0, 0, 156, 156).data;
  const runs: { x: number; y: number; end: number }[] = [];
  for (let y = 0; y < 156; y++) {
    let start = -1;
    for (let x = 0; x <= 156; x++) {
      const on = x < 156 && pixels[4 * (156 * y + x) + 3] > 115;
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        runs.push({ x: start - 78, y: y - 78, end: x - 78 });
        start = -1;
      }
    }
  }
  return runs;
}
export function microscope(logo: HTMLCanvasElement) {
  const die = floorplan(),
    runs = signature(logo);
  return function render(
    view: ReturnType<typeof fit>,
    p: number,
    t: number,
    ox: number,
    oy: number,
    source: DOMRect,
  ) {
    const { g, w, h } = view;
    g.clearRect(0, 0, w, h);
    const enter = smooth(p),
      end = smooth((p - 3.65) / 1.32);
    const unit = Math.min(w * 0.84, h * 0.68);
    const x = mix(source.left + source.width * 0.5, w * 0.5, enter),
      y = mix(source.top + source.height * 0.48, h * 0.45, enter);
    g.save();
    g.globalAlpha = smooth(p * 2.3);
    g.fillStyle = "#020615";
    g.fillRect(0, 0, w, h);
    glow(g, x, y, unit * 0.98, "#15407caa");
    glow(g, x + unit * 0.38, y - unit * 0.18, unit * 0.7, "#33246755");
    g.globalAlpha = smooth(p * 3.3);
    for (let i = 1; i < 260; i++) {
      const sx = w * ((i * 0.617) % 1),
        sy = h * ((i * i * 0.173) % 1);
      g.fillStyle = "#7ccaff55";
      g.fillRect(sx + ox * 14, sy + oy * 14, 1, 1);
    }
    const yaw = (0.68 - 0.21 * p + ox * 0.18 * enter) * (1 - end);
    const pitch = mix(
      0.52,
      0.93 + 0.22 * Math.sin(p * 1.32) + oy * 0.15,
      enter,
    );
    const v = Math.sin(pitch),
      z = Math.cos(pitch),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    const scale =
      mix(source.width / 500, unit / 183, enter) *
      Math.pow(2.85, Math.max(0, p - 1));
    // Every layer uses the same 3D camera, including the raised wires and vias.
    function project(a: number, b: number, height: number): Pt {
      return [
        x + (a * c - b * s) * scale,
        y + ((a * s + b * c) * v - height * z) * scale,
      ];
    }
    function plane(height: number, draw: () => void) {
      g.save();
      g.translate(x, y - height * z * scale);
      g.transform(scale * c, scale * s * v, -scale * s, scale * c * v, 0, 0);
      draw();
      g.restore();
    }
    function box(
      a: number,
      b: number,
      d: number,
      l: number,
      base: number,
      top: number,
      paint: string,
    ) {
      const A = project(a, b, top),
        B = project(a + d, b, top),
        C = project(a + d, b + l, top),
        D = project(a, b + l, top);
      const fill = (color: string, ...ps: Pt[]) => {
        g.beginPath();
        for (const q of ps) g.lineTo(...q);
        g.closePath();
        g.fillStyle = color;
        g.fill();
      };
      const left = s > 0 ? a + d : a;
      fill(
        "#16325e",
        project(left, b, base),
        project(left, b + l, base),
        project(left, b + l, top),
        project(left, b, top),
      );
      fill(
        "#205073",
        D,
        C,
        project(a + d, b + l, base),
        project(a, b + l, base),
      );
      fill(paint, A, B, C, D);
      line(g, "#affaff90", 0.8, A, B, C, D, A);
    }
    if (p < 3.12) {
      g.globalAlpha = smooth(p * 3) * (1 - smooth((p - 2.18) / 0.9));
      box(-56, -56, 112, 112, -6, 0, "#071936");
      plane(0, () => {
        g.drawImage(die, -55, -55, 110, 110);
        g.strokeStyle = "#8dffff";
        g.lineWidth = 0.35;
        g.strokeRect(-55, -55, 110, 110);
        g.globalAlpha *= 1 - smooth((p - 0.52) * 1.65);
        g.drawImage(logo, -30, -30, 60, 60);
      });
      if (p < 2.16) {
        g.globalAlpha = smooth(p * 3) * (1 - smooth((p - 1.36) / 0.8));
        for (let side = 0; side < 4; side++)
          for (let i = 0; i < 12; i++) {
            const a = (i - 5.5) * 8.45;
            const at = (r: number, k: number, l: number) => {
              const u = [1, 0, -1, 0][side],
                v = [0, 1, 0, -1][side];
              return project(r * u - k * v, r * v + k * u, l);
            };
            const A = at(113, a * 1.6, -20),
              B = at(52, a, 0),
              Q = at(86, a * 1.18, 35);
            const wire = g.createLinearGradient(...A, ...B);
            ["#674127", "#f5b851", "#fffac8", "#db8b32", "#ffda88"].forEach(
              (col, j) => wire.addColorStop(j / 4, col),
            );
            g.beginPath();
            g.moveTo(...A);
            g.quadraticCurveTo(...Q, ...B);
            g.strokeStyle = wire;
            g.lineWidth = scale * 0.65;
            g.stroke();
            g.beginPath();
            g.arc(...B, scale * 1.05, 0, tau);
            g.fillStyle = "#fff0a7";
            g.fill();
            const f = (t * 0.47 + i * 0.19) % 1;
            glow(
              g,
              (1 - f) ** 2 * A[0] + 2 * f * (1 - f) * Q[0] + f * f * B[0],
              (1 - f) ** 2 * A[1] + 2 * f * (1 - f) * Q[1] + f * f * B[1],
              scale * 2.4,
              "#ffda7a",
            );
          }
      }
    }
    if (p > 1.42 && p < 3.87) {
      g.globalAlpha =
        smooth((p - 1.78) * 1.42) * (1 - smooth((p - 3.1) / 0.77));
      for (let level = 0; level < 3; level++) {
        const depth = level * 2.35 - 2.35 + Math.max(0, p - 3) * level * 6;
        plane(depth, () => {
          if (level === 1) g.rotate(Math.PI / 2);
          for (let i = -13; i <= 13; i++) {
            const a = i * 3.15,
              offset = (i % 3) * 2.15;
            const points: Pt[] = [
              [-51, a],
              [-20 + offset, a],
              [-15 + offset, a - 5],
              [16, a - 5],
              [20, a - 1],
              [51, a - 1],
            ];
            const color = ["#a482ff", "#4bf7ff", "#ffc67c"][level];
            line(g, "#061021", 2, ...points);
            line(g, color, 1.05, ...points);
            line(g, "#ffffffac", 0.18, ...points);
            const q = (((t * 0.23 + i * 0.23 + level) % 1) + 1) % 1;
            g.fillStyle = "#fff";
            g.fillRect(-6 + q * 17, a - 5.36, 1.8, 0.72);
          }
        });
        for (let j = -4; j <= 4; j++)
          for (let i = -4; i <= 4; i++) {
            const a = 5 - j * 6.3,
              b = i * 6.3 - 5;
            if (!level || a < -10 || a > 15 || -b < -10 || -b > 15) continue;
            if ((i + j + level) % 3) continue;
            box(
              a - 0.65,
              b - 0.65,
              1.3,
              1.3,
              depth - 2.35,
              depth + 0.35,
              "#ffdf96",
            );
          }
      }
    }
    if (p > 2.86 && p < 4.93) {
      g.globalAlpha =
        smooth((p - 2.86) / 0.83) * (1 - smooth((p - 4.16) / 0.75));
      for (let j = -4; j <= 4; j++)
        for (let i = -4; i <= 4; i++) {
          const [cx, cy] = project(i * 5.25, j * 4, 0);
          if (
            cx < -4 * scale ||
            cx > w + 4 * scale ||
            cy < -5 * scale ||
            cy > h + 5 * scale
          )
            continue;
          const a = i * 5.25 - 2.4,
            b = j * 4 - 1.65;
          box(a, b, 4.8, 3.3, -1.3, -0.32, "#12365a");
          for (let k = 0; k < 3; k++)
            box(
              a + 0.65,
              b + 0.5 + k * 0.87,
              3.48,
              0.33,
              -0.32,
              0.53,
              "#41ebd4",
            );
          for (const u of [0.28, 3.56])
            box(a + u, b + 0.24, 1, 2.74, 0.52, 0.92, "#d59754");
          box(a + 1.92, b + 0.1, 0.91, 3.07, -0.28, 1.39, "#938dff");
          box(a + 2.1, b + 0.29, 0.55, 2.68, 1.39, 1.44, "#dfceff");
          const lit = (Math.cos(t * 2.3 + i - j * 1.85) + 1) * 0.5;
          glow(
            g,
            ...project(a + 2.38, b + 1.6, 1.5),
            scale * 0.88,
            "#79e8ff" + Math.floor(40 + lit * 135).toString(16),
          );
        }
    }
    if (p > 3.92) {
      const f = smooth((p - 3.92) / 1.03);
      g.translate(x, y);
      g.scale(unit / 119, unit / 119);
      g.globalAlpha = f;
      for (const { x: a, y: b, end } of runs) {
        const k = clamp(f * 2 - (b + 78) / 156);
        const travel = 16 * (1 - k);
        const color = b % 7 ? "#8cffff" : "#e5faff";
        line(
          g,
          "#62cdfc38",
          0.12,
          [a - 180, b - 20],
          [a - 26, b - 20],
          [a - 6, b],
          [end + 6, b],
          [end + 24, b + 18],
          [end + 180, b + 18],
        );
        line(g, color, 0.84, [a - travel, b], [mix(a, end, k) - travel, b]);
        const q = (t * 0.38 + b * 0.043 + 10) % 1;
        line(
          g,
          "#fff",
          0.84,
          [a + q * (end - a) - travel, b],
          [Math.min(end, a + q * (end - a) + 2) - travel, b],
        );
      }
      g.globalAlpha = f * 0.28;
      g.shadowColor = "#14dfff";
      g.shadowBlur = 20;
      g.drawImage(logo, -78, -78, 156, 156);
    }
    g.restore();
  };
}
