type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

// Sample a shell with a dense equatorial band, then project the ejecta onto the sky.
export function supernova() {
  const dust = Array.from({ length: 640 }, (_, i) => {
    const a = Math.random() * tau,
      z = Math.random() * 2 - 1;
    const s = Math.sqrt(1 - z * z) * (0.42 + Math.random() * 0.72);
    const x = Math.cos(a) * s,
      y = Math.sin(a) * s * (i % 3 ? 1 : 0.2);
    return {
      x: x * 0.97 + y * 0.24,
      y: y * 0.97 - x * 0.24,
      streak: Math.random() ** 3,
      color: ["#ffb572", "#fff2d2", "#9fc8ff", "#ce9bff"][i % 4],
    };
  });
  let start = -10,
    x = 0,
    y = 0;
  function ignite(cx: number, cy: number, time: number) {
    x = cx;
    y = cy;
    start = time;
  }
  function paint(g: Pen, t: number, w: number, h: number) {
    const age = t - start;
    if (age < 0 || age >= 3.2) return null;
    const scale = Math.min(1050, Math.hypot(w, h) * 0.65);
    const a = age - 0.54,
      p = Math.max(0, a);
    const wave = scale * (1 - Math.exp(-p * 1.55));
    const fade = clamp(1 - p / 2.66) ** 1.5;
    const charge = clamp(age / 0.54);
    g.save();
    g.translate(x, y);
    function flare(
      rx: number,
      ry: number,
      alpha: number,
      hot: string,
      cool: string,
    ) {
      g.save();
      g.globalAlpha = clamp(alpha);
      g.scale(rx, ry);
      const fill = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      fill.addColorStop(0, hot);
      fill.addColorStop(0.24, cool);
      fill.addColorStop(1, cool.slice(0, 7) + "00");
      g.fillStyle = fill;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    const light = charge * Math.exp(-p * 3);
    const r = scale * (0.16 + 0.23 * light);
    flare(r, r, light, "#fffdf0", "#ff9d4ba5");
    flare(scale, 4 + 16 * light, light, "#ffffff", "#ffc388b0");
    flare(3, scale * 0.44, light, "#ffffff", "#bbdeff88");
    if (p > 0) {
      // A translucent, expanding shell leaves an ember-coloured rim.
      const shell = g.createRadialGradient(0, 0, 0, 0, 0, wave);
      shell.addColorStop(0, "#8cbaff00");
      shell.addColorStop(0.46, "#7a6dff1b");
      shell.addColorStop(0.78, "#f4805010");
      shell.addColorStop(0.96, "#ff72272a");
      shell.addColorStop(1, "#ffae7700");
      g.fillStyle = shell;
      g.globalAlpha = fade;
      g.fillRect(-wave, -wave, wave * 2, wave * 2);
      g.rotate(-0.24);
      for (const ratio of [1, 0.38]) {
        g.beginPath();
        g.ellipse(0, 0, wave, wave * ratio, 0, 0, tau);
        g.strokeStyle = ratio === 1 ? "#ffae75" : "#a6bfff";
        g.globalAlpha = fade * 0.18;
        g.lineWidth = 12;
        g.stroke();
        g.globalAlpha = fade * 0.86;
        g.lineWidth = 1.6;
        g.stroke();
      }
      g.rotate(0.24);
    }
    const radius = a < 0 ? scale * (1 - charge) ** 2 : wave;
    for (const d of dust) {
      const u = radius * d.x,
        v = radius * d.y;
      const len = (a < 0 ? 0.2 : -0.24 * Math.exp(-p * 3)) * d.streak;
      g.globalAlpha = fade * charge * (0.45 + 0.55 * d.streak);
      g.strokeStyle = d.color;
      g.lineWidth = 0.55 + 1.4 * d.streak;
      g.beginPath();
      g.moveTo(u, v);
      g.lineTo(u * (1 + len) + 1, v * (1 + len));
      g.stroke();
    }
    g.restore();
    return { x, y, wave, fade, charge, collapsing: a < 0 };
  }
  return {
    ignite,
    paint,
    clear() {
      start = -10;
    },
  };
}
