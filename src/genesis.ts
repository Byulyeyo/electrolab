import { boardDrivers } from "./chipScene";
import { pageLens } from "./lensing";
import { drawDisk } from "./accretion";
type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
export const shutdownMs = 860;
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
  remaining: number,
  now: number,
) {
  g.save();
  g.globalAlpha = 0.73 * Math.min(1, remaining * 4);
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
  const surface = app.querySelector<HTMLCanvasElement>(
    ".circuit .package canvas",
  );
  const rect = surface?.getBoundingClientRect();
  const pins = surface && boardDrivers.get(surface)?.(now);
  type Point = [number, number];
  const point = ([u, v]: Point): Point => [
    rect.left + (u * rect.width) / 500,
    rect.top + (v * rect.height * surface.width) / (500 * surface.height),
  ];
  // One polyline per contact. Both directions use distance along that same path.
  function trace(lane: number, points: Point[], progress: number, hot = false) {
    const path = new Path2D();
    const [start, ...rest] = points;
    path.moveTo(...start);
    let len = 0,
      prev = start;
    for (const p of rest) {
      len += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      path.lineTo(...p);
      prev = p;
    }
    if (len < 1) return;
    const gold = lane % 7 === 2;
    const color = gold ? "#ffca76" : "#75ffdf";
    const end = quiet ? len : progress * len;
    g.lineDashOffset = 0;
    g.lineWidth = hot ? 2 : 1.15;
    g.strokeStyle = gold ? "#e1a75e38" : "#59ddc62b";
    g.stroke(path);
    if (!end) return;
    if (end < len) g.setLineDash([end, len + 1]);
    g.strokeStyle = hot ? "#79ffefbc" : gold ? "#efb06466" : "#38dfb951";
    g.stroke(path);
    g.setLineDash([]);
    if (end < len) {
      const head = Math.min(end, Math.max(8, Math.min(58, len * 0.16)));

      for (const width of [head, Math.min(7, head)]) {
        g.setLineDash([width, len + 1]);
        // On shutdown the white leading edge faces the contact, not the via.
        g.lineDashOffset = (remaining < 1 ? head : width) - end;
        g.strokeStyle = width === head ? color : "#fff";
        g.lineWidth = width === head ? 2 : 3;
        g.stroke(path);
      }
    } else {
      g.beginPath();
      g.arc(...prev, hot ? 5 : 2.6, 0, tau);
      g.strokeStyle = color;
      g.stroke();
      g.fillStyle = "#043a32";
      g.fill();
      if (!quiet && len > 68) {
        g.setLineDash([hot ? 52 : 18, hot ? 165 : 500]);
        g.lineDashOffset = -t * (hot ? 510 : 185) - lane * 65;
        g.strokeStyle = hot ? "#fff" : color;
        g.save();
        g.globalAlpha *= 0.2;
        g.lineWidth += 4;
        g.stroke(path);
        g.restore();
        g.stroke(path);
      }
    }
    g.setLineDash([]);
    g.lineDashOffset = 0;
  }
  function route(start: Point, dest: Point, horizontal: boolean): Point[] {
    const [a, b] = start,
      [u, v] = dest;
    const dx = u - a,
      dy = v - b,
      d = Math.min(Math.abs(dx), Math.abs(dy));
    const sx = d * Math.sign(dx),
      sy = d * Math.sign(dy);
    const mx = (dx - sx) * 0.45,
      my = (dy - sy) * 0.45;
    return horizontal
      ? [start, [a + mx, b], [a + mx + sx, b + sy], [u, b + sy], dest]
      : [start, [a, b + my], [a + sx, b + my + sy], [a + sx, v], dest];
  }
  const nodes = Array.from(
    app.querySelectorAll<HTMLElement>(
      ".recentEntry,.tile,.favGrid button,nav button:not([inert] *)",
    ),
  ).slice(0, 26);
  if (focus?.isConnected && !nodes.includes(focus)) nodes.push(focus);
  const targets = nodes
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width && r.bottom > 0 && r.top < h);
  if (pins?.length && rect.width) {
    const banks: Point[][] = [[], [], [], []];
    for (let i = 0; i < 48; i++) {
      const { pad } = pins[i];
      // Each edge of the package fans out to two adjacent page edges.
      const bank = Math.floor((i + 6) / 12) % 4;
      const slot = (i + 6) % 12;
      banks[bank][slot] = point(pad);
    }
    const destinations = new Map<number, { end: Point; hot: boolean }>();
    for (const { el, r } of targets) {
      const bank = el.closest("nav") ? 2 : r.top > y ? 1 : r.right < x ? 2 : 3;
      const end: Point = [
        bank === 2 ? r.right - 5 : r.left + 9,
        r.top + (bank === 2 ? r.height / 2 : 6),
      ];
      let best = -1,
        dist = Infinity;
      banks[bank].forEach(([u, v], slot) => {
        const lane = (bank * 12 + slot + 42) % 48;
        const d = Math.hypot(u - end[0], v - end[1]);
        if (!destinations.has(lane) && d < dist) {
          best = lane;
          dist = d;
        }
      });
      if (best !== -1) destinations.set(best, { end, hot: el === focus });
    }
    pins.forEach(({ tip, pad, progress }, i) => {
      const bank = Math.floor((i + 6) / 12) % 4,
        slot = (i + 6) % 12;
      const [u, v] = point(pad);
      const target = destinations.get(i);
      const ends: Point[] = [
        [w - 13 - (slot % 3) * 8, v + (slot - 5.5) * 7],
        [u - (slot - 5.5) * 16, h - 16 - (slot % 3) * 9],
        [18 + (slot % 3) * 12, v - (slot - 5.5) * 15],
        [u + (slot - 5.5) * 15, 22 + (slot % 3) * 10],
      ];
      const end = target?.end ?? ends[bank];
      const short =
        !target &&
        (slot % 2 === 0 || (!bank && u >= w - 30) || (bank === 3 && v < 32));
      const path = short
        ? [[u, v] as Point]
        : route([u, v], end, bank % 2 === 0);
      trace(i, [point(tip), ...path], progress, target?.hot);
    });
  } else {
    // Pages without the homepage chip keep a shared virtual bus origin.
    const fallback = (i: number, end: Point, hot = false) =>
      trace(
        i,
        route([x, y], end, true),
        Math.max(0, Math.min(remaining, t * 0.8 - i * 0.008)),
        hot,
      );
    for (let i = 0; i < 6; i++) {
      fallback(i, [18 + i * 12, h * 0.22 + i * 10]);
      fallback(i + 6, [w - 14 - i * 10, h * 0.68 + i * 16]);
      fallback(i + 12, [w * 0.38 - i * 14, h - 20 - i * 9]);
      fallback(i + 18, [w * 0.59 + i * 12, 24 + i * 9]);
    }
    targets.forEach(({ r, el }, i) =>
      fallback(
        i + 24,
        [r.right < x ? r.right - 7 : r.left + 7, r.top + 10],
        focus === el,
      ),
    );
  }
  g.restore();
}

export function gravity(
  canvas: HTMLCanvasElement,
  release: (x: number, y: number, charged: boolean) => void,
  disabled: () => boolean,
) {
  const g = canvas.getContext("2d");
  const lens = pageLens(canvas);
  let id = -1,
    timer = 0,
    warmTimer = 0,
    held = false,
    x = 0,
    y = 0,
    force = 0;
  // Position is integrated independently from the pointer. The outer gas
  // remembers the previous velocity so a reversal bends the disk in stages.
  let tx = 0,
    ty = 0,
    vx = 0,
    vy = 0,
    lagX = 0,
    lagY = 0;
  function advance(dt: number) {
    let remaining = dt / 1000;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 120);
      const dx = tx - x,
        dy = ty - y;
      const spring = held ? 36 / Math.max(1, Math.hypot(dx, dy) / 340) : 0;
      vx += (dx * spring - 9.4 * vx) * step;
      vy += (dy * spring - 9.4 * vy) * step;
      x += vx * step;
      y += vy * step;
      const blend = 1 - Math.exp(-step / 0.21);
      lagX += (vx - lagX) * blend;
      lagY += (vy - lagY) * blend;
      remaining -= step;
    }
  }
  function end(e?: PointerEvent) {
    if (e && e.pointerId !== id) return;
    window.clearTimeout(timer);
    window.clearTimeout(warmTimer);
    id = -1;
    if (held && !disabled() && e?.type === "pointerup")
      release(x, y, force >= 0.94);
    held = false;
  }
  function reset() {
    end();
    clearImage();
  }
  function clearImage() {
    force = 0;
    vx = vy = lagX = lagY = 0;
    canvas.hidden = true;
    lens.clear();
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
    // A text selection can start on mouse-down before the hold timer fires.
    if (e.pointerType === "mouse" && e.cancelable) e.preventDefault();
    end();
    id = e.pointerId;
    tx = e.clientX;
    ty = e.clientY;
    warmTimer = window.setTimeout(lens.warm, 210);
    timer = window.setTimeout(() => {
      if (!force) {
        x = tx;
        y = ty;
      }
      held = true;
      canvas.hidden = false;
    }, 460);
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== id) return;
    if (!held && Math.hypot(tx - e.clientX, ty - e.clientY) > 9) {
      end();
      return;
    }
    tx = e.clientX;
    ty = e.clientY;
  }
  function paint(t: number, dt: number) {
    if (!held && !force) return;
    advance(dt);
    force += (Number(held) - force) * (1 - Math.exp(-dt / (held ? 240 : 138)));
    if (!held && force < 0.012) {
      clearImage();
      return;
    }
    if (held && force > 0.999) force = 1;
    lens.draw(x, y, force);
    canvas.style.transform =
      "translate3d(" + x + "px," + y + "px,0) translate(-50%,-50%)";
    drawDisk(g, t, force, vx, vy, lagX, lagY);
  }
  function bend(px: number, py: number, t: number) {
    const a = px - x,
      b = py - y,
      d2 = a * a + b * b;
    if (d2 >= 520 * 520) return [px, py];
    const d = Math.sqrt(d2);
    const pull = force * (1 - d / 520) ** 2;
    const theta = Math.atan2(b, a) + pull * (3 + Math.sin(t * 2));
    const z = d * (1 - 0.84 * pull);
    return [
      x + Math.cos(theta) * z - lagX * pull * 0.085,
      y + Math.sin(theta) * z - lagY * pull * 0.085,
    ];
  }
  return {
    down,
    move,
    end,
    reset,
    paint,
    bend,
    get dragging() {
      return held;
    },
    get force() {
      return force;
    },
  };
}
