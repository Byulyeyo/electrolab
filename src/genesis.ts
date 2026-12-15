type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
export function board(
  g: Pen,
  app: HTMLElement,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  quiet: boolean,
  focus: HTMLElement | null,
) {
  g.save();
  g.globalAlpha = 0.73;
  g.strokeStyle = "#56d9bb27";
  g.lineWidth = 0.6;
  g.beginPath();
  for (let i = 0; i < w; i += 32) {
    g.moveTo(i, 0);
    g.lineTo(i, h);
  }
  for (let i = 0; i < h; i += 32) {
    g.moveTo(0, i);
    g.lineTo(w, i);
  }
  g.stroke();
  // Route parallel copper traces with 45 degree bends and plated vias.
  function bus(tx: number, ty: number, lane: number, hot = false) {
    const dx = tx - x,
      dy = ty - y,
      sx = Math.sign(dx),
      sy = Math.sign(dy);
    const diag = Math.min(Math.abs(dx), Math.abs(dy)) * 0.74;
    const mx = x + (dx - sx * diag) * 0.55,
      my = y + (dy - sy * diag) * 0.45;
    const path = new Path2D();
    path.moveTo(x, y);
    const bevel = Math.min(Math.abs(mx - x), Math.abs(my - y));
    path.lineTo(mx - sx * bevel, y);
    path.lineTo(mx, y + sy * bevel);
    path.lineTo(mx, my);
    path.lineTo(mx + sx * diag, my + sy * diag);
    const last = Math.min(Math.abs(tx - mx) - diag, Math.abs(ty - my) - diag);
    path.lineTo(tx - sx * last, my + sy * diag);
    path.lineTo(tx, my + sy * (diag + last));
    path.lineTo(tx, ty);
    const len =
      Math.abs(dx) + Math.abs(dy) - (diag + bevel + last) * (2 - Math.SQRT2);
    const end = quiet ? len : Math.min(len, Math.max(0, t * 1050 - lane * 13));
    if (!end) return;
    const gold = lane % 5 === 1;
    g.lineWidth = hot ? 2 : 1.1;
    g.setLineDash([end, len + 1]);
    g.lineDashOffset = 0;
    g.strokeStyle = hot ? "#69fff6aa" : gold ? "#ffbd6655" : "#37ffd04d";
    g.stroke(path);
    g.setLineDash([]);
    if (end >= len) {
      g.beginPath();
      g.arc(tx, ty, hot ? 6 : 3, 0, tau);
      g.strokeStyle = gold ? "#ffca76" : "#57dabe";
      g.stroke();
      g.fillStyle = hot ? "#afffff" : "#19816c";
      g.fill();
      if (!quiet) {
        g.setLineDash([hot ? 58 : 21, hot ? 158 : 430]);
        g.lineDashOffset = -t * (hot ? 510 : 185) - lane * 65;
        g.strokeStyle = hot ? "#ffffff" : gold ? "#ffce85" : "#75ffdf";
        g.shadowColor = g.strokeStyle;
        g.shadowBlur = 7;
        g.stroke(path);
        g.shadowBlur = 0;
        g.setLineDash([]);
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    bus(18 + i * 12, h * 0.22 + i * 10, i);
    bus(w - 14 - i * 10, h * 0.68 + i * 16, i + 6);
    bus(w * 0.38 - i * 14, h - 20 - i * 9, i + 12);
    bus(w * 0.59 + i * 12, 24 + i * 9, i + 18);
  }
  const nodes = app.querySelectorAll<HTMLElement>(
    ".recentEntry,.tile,.favGrid button,nav button",
  );
  for (const [i, el] of Array.from(nodes).slice(0, 26).entries()) {
    const r = el.getBoundingClientRect();
    if (r.width && r.bottom > 0 && r.top < h)
      bus(
        r.right < x ? r.right - 7 : r.left + 7,
        r.top + 10,
        i + 24,
        focus === el,
      );
  }
  if (
    focus?.isConnected &&
    !focus.matches(".recentEntry,.tile,.favGrid button,nav button")
  ) {
    const r = focus.getBoundingClientRect();
    bus(r.left + r.width / 2, r.top + r.height / 2, 0, true);
  }
  g.restore();
}

export function gravity(
  canvas: HTMLCanvasElement,
  release: (x: number, y: number) => void,
  disabled: () => boolean,
) {
  const g = canvas.getContext("2d");
  let pulled: { node: HTMLElement; cx: number; cy: number }[] = [];
  let id = -1,
    timer = 0,
    held = false,
    x = 0,
    y = 0,
    force = 0;
  function end(e?: PointerEvent) {
    if (e && e.pointerId !== id) return;
    window.clearTimeout(timer);
    id = -1;
    if (held && !disabled()) release(x, y);
    held = false;
  }
  function reset() {
    end();
    force = 0;
    canvas.hidden = true;
    for (const { node } of pulled) node.style.removeProperty("translate");
    pulled = [];
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary) {
      end();
      return;
    }
    if (disabled() || e.button !== 0 || !g) return;
    const el = e.target as Element;
    if (
      !el.closest(".app") ||
      el.closest(
        "a,button,input,textarea,select,label,summary,video,audio,img,nav,header,aside,dialog,[role=dialog],[role=button],[contenteditable],.modal,.veil,table,.tile,.skills",
      ) ||
      Array.from(el.childNodes).some(
        (n) => n.nodeType === 3 && n.textContent?.trim(),
      )
    )
      return;
    end();
    id = e.pointerId;
    x = e.clientX;
    y = e.clientY;
    timer = window.setTimeout(() => {
      if (!pulled.length)
        pulled = Array.from(
          canvas.parentElement.querySelectorAll<HTMLElement>(
            ".recentEntry,.identity h2,.tile,.favGrid button,.circuit .package",
          ),
        )
          .slice(0, 40)
          .map((node) => {
            const r = node.getBoundingClientRect();
            return { node, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
          });
      held = true;
      canvas.hidden = false;
    }, 460);
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== id) return;
    if (!held && Math.hypot(x - e.clientX, y - e.clientY) > 9) {
      end();
      return;
    }
    x = e.clientX;
    y = e.clientY;
  }
  function paint(t: number, dt: number) {
    if (!held && !force) return;
    force += (Number(held) - force) * (1 - Math.exp(-dt / (held ? 240 : 138)));
    if (!held && force < 0.012) {
      reset();
      return;
    }
    for (const { node, cx, cy } of pulled) {
      const u = x - cx,
        v = y - cy;
      const f = force * 0.24 * Math.max(0, 1 - Math.hypot(u, v) / 660) ** 2;
      node.style.translate =
        (u - v * 0.35) * f + "px " + (v + u * 0.35) * f + "px";
    }
    canvas.style.left = x + "px";
    canvas.style.top = y + "px";
    const r = force * 68;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 800, 800);
    g.translate(400, 400);
    g.rotate(-0.22);
    g.scale(r, r);
    const haze = g.createRadialGradient(0, 0, 0.8, 0, 0, 5.8);
    haze.addColorStop(0, "#03010b");
    haze.addColorStop(0.25, "#090314ed");
    haze.addColorStop(0.65, "#140f37a0");
    haze.addColorStop(1, "#11113100");
    g.fillStyle = haze;
    g.fillRect(-6, -6, 12, 12);
    g.globalCompositeOperation = "lighter";
    // Lensed far side arches over the horizon. Near side crosses in front.
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 140; i++) {
        const k = i / 140,
          a = 1.23 + k * k * 3.6,
          phase = (t * 3.2) / a ** 1.5 + i * 2.4;
        const b = j ? 0.17 * a : 1.13 + 0.52 * k;
        g.beginPath();
        g.ellipse(0, 0, a, b, 0, j ? 0 : Math.PI, j ? Math.PI : tau);
        g.strokeStyle = i % 3 ? "#ff973a" : "#ffffe2";
        g.globalAlpha = 0.19 * (1 - k);
        g.lineWidth = 0.045;
        g.stroke();
        g.beginPath();
        g.ellipse(0, 0, a, b, 0, phase, phase + 0.15 + (i % 7) * 0.085);
        g.globalAlpha = 0.54 * (1 - k);
        g.lineWidth = 0.013;
        g.stroke();
      }
      if (!j) {
        g.globalAlpha = 1;
        g.globalCompositeOperation = "source-over";
        g.beginPath();
        g.arc(0, 0, 1.04, 0, tau);
        g.fillStyle = "#010107";
        g.fill();
        g.shadowColor = "#ff9036";
        g.shadowBlur = 22;
        g.strokeStyle = "#fff5c6";
        g.lineWidth = 0.038;
        g.stroke();
        g.shadowBlur = 0;
        g.globalCompositeOperation = "lighter";
      }
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }
  function bend(px: number, py: number, t: number) {
    const a = px - x,
      b = py - y,
      d = Math.hypot(a, b);
    const pull = force * Math.max(0, 1 - d / 520) ** 2;
    const theta = Math.atan2(b, a) + pull * (3 + Math.sin(t * 2));
    const z = d * (1 - 0.84 * pull);
    return [x + Math.cos(theta) * z, y + Math.sin(theta) * z];
  }
  return {
    down,
    move,
    end,
    reset,
    paint,
    bend,
    get force() {
      return force;
    },
  };
}
