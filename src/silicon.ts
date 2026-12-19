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
  const land = smooth((t - 0.74) / 0.23),
    fade = smooth((t - 0.86) / 0.14);
  const x = mix(w / 2, r.left + r.width / 2, land),
    y = mix(h * 0.39, r.top + r.height / 2, land);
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
      // Reuse the line geometry without parsing SVG strings on every frame.
      g.beginPath();
      for (const vertex of path) g.lineTo(...vertex);
      g.stroke();
      g.restore();
      glow(g, end, yy, 8, "#65faff");
    }
    g.rotate(Math.PI / 2);
  }
  g.restore();
  const stage = smooth((t - 0.54) / 0.21);
  const size = mix(unit * 1.75, r.width, land);
  g.globalAlpha = stage * (1 - fade);
  if (stage > 0)
    g.drawImage(chip, x - size / 2, y - size * 0.34, size, size * 0.68);
  g.save();
  g.translate(x, y - size * 0.02 * stage);
  g.scale(1, 1 - 0.29 * stage);
  g.rotate(0.68 * stage);
  const side = mix(unit * 0.68, size * 0.25, stage);
  if (!chip.closest(".dark") && stage > 0.1)
    g.filter = "brightness(" + (1 - 0.88 * stage) + ")";
  g.globalAlpha = smooth((t - 0.16) / 0.27) * (1 - fade);
  g.shadowColor = "#58e7ff";
  g.shadowBlur = 24 * (1 - stage);
  g.drawImage(logo, -side / 2, -side / 2, side, side);
  g.restore();

  // The four POST channels are a visual simulation, independent of site data.
  const progress = clamp((t - 0.035) / 0.59);
  const channels = ["VCC", "CLK", "SRAM", "GPIO"];
  const messages = [
    "电源爬升",
    "时钟锁定",
    "存储器自检",
    "引脚扫描",
    "芯片点火完成",
  ];
  const current = Math.floor(progress * 4);
  g.globalAlpha = (1 - land) * smooth(t * 16);
  g.translate(w / 2, h * 0.39);
  const ring = unit * 0.53;
  for (let i = 0; i < 96; i++) {
    g.rotate(tau / 96);
    g.fillStyle = i < progress * 96 ? "#85fcff" : "#27526a";
    g.fillRect(0, -ring, 1.6, i % 6 === 0 ? 10 : 4);
  }
  if (current === 4) {
    const f = clamp((t - 0.625) / 0.13);
    g.save();
    g.globalAlpha *= 1 - f;
    glow(g, 0, 0, unit * 0.8, "#6eeaff88");
    g.beginPath();
    g.arc(0, 0, ring * (1 + f * 1.4), 0, tau);
    g.strokeStyle = "#b1ffff";
    g.stroke();
    g.restore();
  }
  const width = Math.min(416, w - 42);
  g.translate(0, h * 0.27);
  const shade = g.createLinearGradient(
    0,
    -h * 0.08,
    0,
    Math.min(128, h * 0.24),
  );
  shade.addColorStop(0, "#02081400");
  shade.addColorStop(0.24, "#020814f7");
  shade.addColorStop(0.88, "#020814ec");
  shade.addColorStop(1, "#02081400");
  g.fillStyle = shade;
  g.fillRect(-w / 2, -h * 0.08, w, h * 0.08 + Math.min(128, h * 0.24));
  g.textAlign = "center";
  g.fillStyle = "#e0faff";
  g.font = "600 " + Math.min(23, h * 0.045) + "px system-ui";
  g.fillText(siteName, 0, 0, width);
  g.font = "14px monospace";
  g.fillStyle = "#9bcede";
  g.fillText(
    "模拟自检  /  " +
      messages[current] +
      "   " +
      Math.floor(progress * 100) +
      "%",
    0,
    Math.min(30, h * 0.065),
    width,
  );
  g.translate(-width / 2, Math.min(55, h * 0.12));
  for (let i = 0; i < 4; i++) {
    const k = clamp(progress * 4 - i);
    const span = width / 4;
    const color = k === 1 ? "#78ffd8" : k ? "#ffca85" : "#7594ab";
    g.fillStyle = "#17334b";
    g.fillRect(3, 0, span - 6, 2);
    g.fillStyle = color;
    g.fillRect(3, 0, (span - 6) * k, 2);
    g.fillText(channels[i] + (k === 1 ? " ✓" : ""), span / 2, 20);
    if (h > 480) {
      g.beginPath();
      for (let n = 0; n <= 60 * k; n++) {
        const y =
          i === 0
            ? 1 - Math.exp(-n / 9)
            : i === 1
              ? Number(n % 14 < 7)
              : i === 2
                ? Number((0x5ac9 >> (n >> 2)) & 1)
                : Number(n % 15 < 3);
        g.lineTo(5 + (n * (span - 10)) / 60, 47 - y * 12);
      }
      g.strokeStyle = color;
      g.stroke();
    }
    g.translate(span, 0);
  }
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
    chip: HTMLCanvasElement,
  ) {
    const source = p < 1 ? chip.getBoundingClientRect() : null;
    const { g, w, h } = view;
    g.clearRect(0, 0, w, h);
    const enter = smooth(p),
      end = smooth((p - 3.65) / 1.32);
    const unit = Math.min(w * 0.84, h * 0.68);
    const x = source
        ? mix(source.left + source.width * 0.5, w * 0.5, enter)
        : w * 0.5,
      y = source
        ? mix(source.top + source.height * 0.36, h * 0.45, enter)
        : h * 0.45;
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
    const yaw = (0.68 - 0.12 * p + ox * 0.035 * enter) * (1 - end);
    const pitch =
      mix(0.52, 1.17 + 0.06 * oy, enter) +
      end * (Math.PI / 2 - 1.17 - 0.06 * oy);
    const v = Math.sin(pitch),
      z = Math.cos(pitch),
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    const magnification = 4 ** Math.max(0, p - 1);
    const base = source ? source.width / 500 : unit / 183;
    const scale = base * Math.pow(unit / 183 / base, enter) * magnification;
    if (p < 1) {
      g.globalAlpha = 1 - smooth((p - 0.45) / 0.55);
      g.drawImage(
        chip,
        x - 250 * scale,
        y - 122.4 * scale,
        500 * scale,
        340 * scale,
      );
    }
    g.globalAlpha = smooth(p * 2);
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
    if (Math.hypot(w, h) * 0.82 > 13 * v * scale) {
      box(-56, -56, 112, 112, -6, 0, "#071936");
      plane(0, () => {
        g.drawImage(die, -55, -55, 110, 110);
        g.strokeStyle = "#8dffff";
        g.lineWidth = 0.35;
        g.strokeRect(-55, -55, 110, 110);
      });
      if (Math.hypot(w, h) * 0.82 > 45 * v * scale) {
        for (let side = 0; side < 4; side++)
          for (let i = 0; i < 12; i++) {
            const a = (i - 5.5) * 8.45;
            const at = (r: number, k: number, l: number) => {
              const u = [1, 0, -1, 0][side],
                v = [0, 1, 0, -1][side];
              return project(r * u - k * v, r * v + k * u, l);
            };
            const A = at(101, a * 1.895, -48),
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
    // Fixed die coordinates. Each smaller feature is already in the preceding
    // view. Only cull geometry once it is offscreen or below pixel size.
    const radius = (Math.hypot(w, h) * 0.82) / (v * scale);
    plane(0, () => {
      const frame = (size: number, fill: string, stroke: string) => {
        g.fillStyle = fill;
        g.fillRect(-size, -size, 2 * size, 2 * size);
        g.strokeStyle = stroke;
        g.lineWidth = size * 0.014;
        g.strokeRect(-size, -size, 2 * size, 2 * size);
      };
      if (radius > 2.4) {
        frame(14, "#061122", "#79cbd6");
        // Buses fold around the central logic block. Pulses use the path itself.
        for (let side = 0; side < 4; side++) {
          for (let i = 0; i < 24; i++) {
            const d = 2.9 + i * 0.411;
            const color = ["#d28d4a", "#6cd1cd", "#8594df", "#c5a876"][
              Math.floor(i / 6)
            ];
            const track: Pt[] = [
              [-13.8, -d],
              [-d - 1.1, -d],
              [-d, -d - 1.1],
              [-d, -13.8],
            ];
            line(g, "#152b40", 0.36, ...track);
            line(g, color, 0.215, ...track);
            line(g, "#fffeea88", 0.052, ...track);
            g.setLineDash([0.47, 32]);
            g.lineDashOffset = -(t * 5 + i * 5.6 + side * 4) % 32;
            line(g, "#ecffff", 0.16, ...track);
            g.setLineDash([]);
            const a = -d - 1.3;
            g.fillStyle = "#ffd593";
            g.fillRect(a - 0.14, -d - 0.14, 0.28, 0.28);
          }
          for (let i = -5; i <= 5; i++) {
            const a = i * 0.43;
            line(
              g,
              i % 2 ? "#638798" : "#e7ac68",
              0.16,
              [a, -13.8],
              [a, -2.41],
            );
            for (let j = 0; j < 8; j++) {
              g.fillStyle = "#142335";
              g.fillRect(a - 0.17, -3.4 - j * 1.32, 0.34, 0.7);
              g.fillStyle = "#92dbe5";
              g.fillRect(a - 0.08, -3.2 - j * 1.32, 0.16, 0.16);
            }
          }
          g.rotate(Math.PI / 2);
        }
      }
      if (radius > 0.42) {
        frame(2.52, "#041321", "#f5c781");
        // Repeated gate cells, with a lithographic mark at the center.
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++) {
            if (!i && !j) continue;
            if (Math.abs(i) > radius + 0.55 || Math.abs(j) > radius + 0.55)
              continue;
            g.save();
            g.translate(i, j);
            frame(0.47, "#102b40", "#30617a");
            for (const y of [-0.35, -0.14, 0.07, 0.28]) {
              g.fillStyle = "#236876";
              g.fillRect(-0.38, y, 0.76, 0.103);
              g.fillStyle = "#64dbc9";
              g.fillRect(-0.38, y, 0.76, 0.032);
            }
            for (const x of [-0.41, 0.23]) {
              const metal = g.createLinearGradient(x, 0, x + 0.18, 0);
              metal.addColorStop(0, "#934427");
              metal.addColorStop(0.25, "#ffdc90");
              metal.addColorStop(1, "#aa6235");
              g.fillStyle = metal;
              g.fillRect(x, -0.4, 0.18, 0.8);
              for (const y of [-0.33, -0.12, 0.09, 0.3]) {
                g.fillStyle = "#733c28";
                g.fillRect(x + 0.048, y, 0.08, 0.07);
              }
            }
            g.fillStyle = "#5353ad";
            g.fillRect(-0.105, -0.45, 0.21, 0.9);
            g.fillStyle = "#b0bdff";
            g.fillRect(-0.084, -0.44, 0.168, 0.865);
            glow(g, 0, 0.31 * Math.sin(t * 2 + i + j), 0.19, "#bbfdffbb");
            g.restore();
          }
      }
      frame(0.464, "#041128", "#9abbd7");
      g.save();
      g.beginPath();
      g.rect(-0.46, -0.46, 0.92, 0.92);
      g.clip();
      g.scale(0.00575, 0.00575);
      const detail = smooth((scale - 28) / 120);
      if (detail < 1) {
        g.save();
        g.globalAlpha *= 1 - detail;
        g.drawImage(logo, -78, -78, 156, 156);
        g.restore();
      }
      if (detail > 0) {
        g.globalAlpha *= detail;
        for (const { x: a, y: b, end } of runs) {
          line(
            g,
            "#62cdfc43",
            0.15,
            [-90, b - 12],
            [a - 16, b - 12],
            [a - 4, b],
            [end + 4, b],
            [end + 16, b + 12],
            [90, b + 12],
          );
          line(g, b % 7 ? "#76e6ff" : "#d6ffff", 0.8, [a, b], [end, b]);
          const q = (t * 0.38 + b * 0.043 + 10) % 1;
          line(
            g,
            "#fff",
            0.83,
            [a + q * (end - a), b],
            [Math.min(end, a + q * (end - a) + 2), b],
          );
        }
        g.globalAlpha *= 0.28;
        g.shadowColor = "#14dfff";
        g.shadowBlur = 20;
        g.drawImage(logo, -78, -78, 156, 156);
      }
      g.restore();
    });
    g.restore();
    return magnification;
  };
}
