// Render in horizon radii. The black silhouette stays circular while the
// projected gas layers shear, precess and trail the moving centre.
export function drawDisk(
  g: CanvasRenderingContext2D,
  t: number,
  force: number,
  vx: number,
  vy: number,
  lagX: number,
  lagY: number,
) {
  const tau = Math.PI * 2;
  const size = g.canvas.width;
  const scale = (force * 65 * size) / 800;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, size, size);
  g.save();
  g.translate(size / 2, size / 2);
  g.scale(scale, scale);
  const norm = Math.hypot(510, vx, vy),
    dx = vx / norm,
    dy = vy / norm;
  const lag = Math.hypot(420, lagX, lagY);
  const angle =
    -0.21 + dy * 0.36 + dx * 0.11 + ((dx * lagY - dy * lagX) / lag) * 0.25;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const ux = dx * c + dy * s,
    uy = dy * c - dx * s;
  const tailX = (lagX * c + lagY * s) / lag,
    tailY = (lagY * c - lagX * s) / lag;
  g.rotate(angle);
  const shade = g.createRadialGradient(0, 0, 0.95, 0, 0, 6);
  shade.addColorStop(0, "#05031191");
  shade.addColorStop(0.25, "#10081754");
  shade.addColorStop(0.62, "#160d202b");
  shade.addColorStop(1, "#140d2300");
  g.fillStyle = shade;
  g.fillRect(-6, -6, 12, 12);
  g.globalCompositeOperation = "lighter";
  const halo = g.createRadialGradient(0, 0, 0.92, 0, 0, 2.45);
  halo.addColorStop(0, "#ffbc6288");
  halo.addColorStop(0.17, "#f972363d");
  halo.addColorStop(1, "#8f2f1200");
  g.fillStyle = halo;
  g.fillRect(-3, -3, 6, 6);
  // Each radius has a different orbital period. Stronger bending near
  // the inner rim reveals the far side above the silhouette.
  const pitch = 0.19 + 0.085 * uy + 0.055 * tailY;
  const light = g.createLinearGradient(-3, -1, 3, 1);
  light.addColorStop(0, "#ff5c19");
  light.addColorStop(0.3 + 0.18 * ux, "#fff4cb");
  light.addColorStop(0.56 + 0.14 * ux, "#ffac52");
  light.addColorStop(1, "#c54324");
  function arc(
    k: number,
    side: number,
    phase: number,
    start: number,
    length: number,
    steps: number,
  ) {
    const r = 1.17 + 3.2 * k * k;
    const drag = k * k;
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = start + (length * i) / steps;
      const u = Math.cos(a),
        v = Math.sin(a);
      const ripple =
        0.043 * Math.sin(3 * a + phase) + 0.026 * Math.cos(7 * a - phase * 1.5);
      const radius = r * (1 + (0.22 + k) * ripple * 0.52 - 0.115 * ux * u * k);
      const x = radius * u - drag * (1.02 * tailX + 0.4 * ux);
      const bend = side < 0 ? 1.1 + 0.62 * k : pitch * radius;
      const y =
        v * bend +
        drag * (0.12 * Math.sin(phase + a * 2) - 1.36 * tailY - 0.53 * uy) +
        u * k * 0.24 * (uy - tailY) +
        ripple * 0.41;
      g.lineTo(x, y);
    }
  }
  for (const side of [-1, 1]) {
    if (side === 1) {
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(0, 0, 1.018, 0, tau);
      g.fillStyle = "#010106";
      g.fill();
      g.strokeStyle = "#ff952a40";
      g.lineWidth = 0.12;
      g.stroke();
      g.strokeStyle = "#ffcb84";
      g.lineWidth = 0.026;
      g.stroke();

      g.globalCompositeOperation = "lighter";
      g.beginPath();
      g.arc(0, 0, 1.055, 0.04, Math.PI - 0.04);
      g.strokeStyle = "#e56638";
      g.lineWidth = 0.012;
      g.stroke();
    }
    const bands = 28;
    for (let i = 0; i < bands; i++) {
      const k = (i + 0.5) / bands;
      const phase = (t * 4.5) / (1 + 3 * k * k) ** 1.5 + 12 * k;
      const opacity = (104 / bands) * (1 - k) ** 1.4;
      const start = side < 0 ? Math.PI : 0;
      g.strokeStyle = light;
      arc(k, side, phase, start, Math.PI, 38);
      g.lineWidth = 0.065 + 0.048 * k;
      g.globalAlpha = 0.053 * opacity;
      g.stroke();
      g.lineWidth = 0.011;
      g.globalAlpha = Math.min(
        1,
        opacity * (0.09 + 0.105 * (1 + Math.cos(i * 2.3))),
      );
      g.stroke();
      const pos = (phase + i * 2.39996) % Math.PI;
      const streak = Math.min(0.43, pos, Math.PI - pos);
      arc(k, side, phase, start + pos - streak, streak * 2, 8);
      g.lineWidth = i % 4 ? 0.009 : 0.021;
      g.globalAlpha = 0.27 * opacity * Math.sin(pos);
      g.strokeStyle = i % 3 ? "#ff8436" : "#fff9dd";
      g.stroke();
    }
  }
  // Wisps at the outer edge retain their previous heading during turns.
  const speed = Math.hypot(tailX, tailY);
  if (speed > 0.01) {
    g.rotate(Math.atan2(-tailY, -tailX));
    for (let i = 0; i < 54; i++) {
      const q = (i * 0.618 + t * 0.34) % 1,
        a = i * 1.731 + 0.35 * Math.sin(i * 15.14);
      const x = 1.14 + q * 4.2,
        y =
          (0.72 + q * 0.52) * Math.sin(a + q * 3) +
          q * q * (ux * tailY - uy * tailX) * 2;
      g.globalAlpha = speed * 0.49 * Math.sin(Math.PI * q) ** 2;
      g.strokeStyle = i % 4 ? "#ff9e4c" : "#ffefc1";
      g.lineWidth = 0.012;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 0.08 + q * 0.11, y + 0.058 * Math.cos(a + q * 3));
      g.stroke();
    }
  }
  g.restore();
}
