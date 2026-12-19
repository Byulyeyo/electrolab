import { supernova } from "./nova";
import { pcbShutdownMs } from "./chipScene";
import { board, gravity, shutdownMs } from "./genesis";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import "./orbit.css";

type Point = { x: number; y: number };
type Ignition = { pending: boolean; refresh?: () => void };
const reduce = "(prefers-reduced-motion: reduce)";
const tau = Math.PI * 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const colors = {
  studio: ["#66e4ff", "#7592ff", "#b194ff"],
  bench: ["#58f4c8", "#22cacf", "#7592ff"],
  glass: ["#ffedab", "#ffa57e", "#fa87da"],
};

export function useOrbit(still: boolean, blocked: boolean) {
  const [mode, set] = useState<"stars" | "pcb" | null>(null);
  const active = mode !== null,
    pcb = mode === "pcb";
  const [closing, setClosing] = useState(false);
  const exitAt = useRef(0);
  const pcbPhase = useRef(0);
  const ignition = useRef<Ignition>({ pending: false });
  const timer = useRef(0);
  const transition = useRef<ViewTransition | null>(null);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      transition.current?.skipTransition();
    },
    [],
  );
  function toggle(el?: HTMLElement, next?: "stars" | "pcb") {
    if (exitAt.current) return;
    const target = next ?? (active ? null : "stars");
    const quiet = () => still || matchMedia(reduce).matches;
    const flip = () => {
      exitAt.current = 0;
      pcbPhase.current = 0;
      setClosing(false);
      set(target);
    };
    const chip = document.querySelector(".chipSwitch");
    const box = chip?.getBoundingClientRect();
    const visible = box && box.bottom > 0 && box.top < innerHeight;
    function reveal() {
      if (!document.startViewTransition || quiet()) {
        flip();
        return;
      }
      const root = document.documentElement;
      const r = (visible ? chip : el)?.getBoundingClientRect();
      const x = r ? r.left + r.width / 2 : innerWidth / 2,
        y = r ? r.top + r.height / 2 : innerHeight / 2;
      root.style.setProperty("--origin", x + "px " + y + "px");
      root.style.setProperty(
        "--radius",
        Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) +
          "px",
      );
      root.toggleAttribute(
        "data-board-transition",
        !!visible && (pcb || target === "pcb"),
      );
      root.dataset.eclipse = target ? "in" : "out";
      const t = document.startViewTransition(() => flushSync(flip));
      transition.current = t;
      function finish() {
        if (transition.current !== t) return;
        transition.current = null;
        root.removeAttribute("data-board-transition");
        delete root.dataset.eclipse;
        root.style.removeProperty("--origin");
        root.style.removeProperty("--radius");
      }
      t.finished.then(finish, finish);
    }
    transition.current?.skipTransition();
    // Close the live canvas before the browser freezes the outgoing page.
    if (active && (visible || pcb) && !quiet()) {
      exitAt.current = performance.now();
      setClosing(true);
      timer.current = window.setTimeout(
        reveal,
        (pcb ? pcbShutdownMs * (chip ? pcbPhase.current : 1) : shutdownMs) + 32,
      );
    } else reveal();
  }
  useEffect(() => {
    if (!active || blocked) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") toggle();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [mode, blocked, still]);
  function ignite(el: HTMLElement) {
    if (exitAt.current) return;
    ignition.current.pending = true;
    if (mode !== "stars") toggle(el, "stars");
    else ignition.current.refresh?.();
  }
  return { active, toggle, pcb, closing, exitAt, pcbPhase, ignition, ignite };
}

export function OrbitSky({
  ignition,
  exitAt,
  pcb,
  area,
  still,
}: {
  ignition: { current: Ignition };
  exitAt: { current: number };
  pcb: boolean;
  area: keyof typeof colors;
  still: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const ribbon = useRef<SVGPathElement>(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const media = matchMedia(reduce);
    const app = canvas.parentElement;
    const [ice, blue, purple] = pcb
      ? ["#55ffce", "#129885", "#ffa744"]
      : colors[area];
    let w = 0,
      h = 0,
      frame = 0,
      stamp = 0,
      clock = 0,
      quiet = false;
    let pointer: Point = { x: innerWidth * 0.6, y: innerHeight * 0.36 };
    const target = { ...pointer };
    let focus: HTMLElement = null;
    const trail: (Point & { time: number })[] = [];
    const ripples: (Point & { time: number })[] = [];
    const nova = pcb ? null : supernova();
    let staticTimer = 0;
    const field = pcb
      ? null
      : gravity(
          lens.current,
          (x, y, charged) => {
            if (charged) nova.ignite(x, y, clock - 0.54);
            ripples.push({ x, y, time: clock });
          },
          () => quiet,
        );
    const waveLift = new Float32Array(97);
    const stars = Array.from({ length: 960 }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: Math.random() ** 2,
      phase: Math.random() * tau,
    }));
    // Reuse soft light sprites instead of blurring the viewport every frame.
    const lights = [ice, blue, purple, "#ffffff"].map((color) => {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 128;
      const g = tile.getContext("2d"),
        falloff = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [pos, alpha] of [
        [0, "ff"],
        [0.16, "9a"],
        [0.48, "38"],
        [1, "00"],
      ] as const)
        falloff.addColorStop(pos, color + alpha);
      g.fillStyle = falloff;
      g.fillRect(0, 0, 128, 128);
      return tile;
    });
    function glow(
      x: number,
      y: number,
      rx: number,
      ry: number,
      color: number,
      a: number,
    ) {
      ctx.globalAlpha = a;
      ctx.drawImage(lights[color], x - rx, y - ry, rx * 2, ry * 2);
    }
    function dot(x: number, y: number, r: number, color: string, a: number) {
      ctx.globalAlpha = a;
      ctx.fillStyle = color;
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    }
    function line(color: string, alpha: number, width = 1) {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function render(time: number) {
      frame = 0;
      if (
        !quiet &&
        !pcb &&
        document.querySelector("dialog.microView[open],dialog.instrument[open]")
      ) {
        frame = requestAnimationFrame(render);
        return;
      }
      const dt = Math.min(100, time - stamp);
      // Follow display vsync. All motion is time-based, including on 120/144 Hz panels.
      stamp = time;
      if (!quiet) clock += dt * 0.001;
      const t = clock;
      const scroll = scrollY;
      const chip = app.querySelector(".chipSwitch")?.getBoundingClientRect();
      const panel = app.querySelector(".previewHead")?.getBoundingClientRect();
      const cx = chip ? chip.left + chip.width / 2 : w * 0.84,
        cy = chip ? chip.top + chip.height / 2 : h * 0.29;
      const k = 1 - Math.exp(-dt / 95);
      pointer = {
        x: mix(pointer.x, target.x, k),
        y: mix(pointer.y, target.y, k),
      };
      const dx = quiet ? 0 : pointer.x / w - 0.5,
        dy = quiet ? 0 : pointer.y / h - 0.5;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const radius = chip ? chip.width * 1.02 : Math.min(w * 0.22, 320);
      glow(cx, cy, radius * 2, radius * 1.45, 1, 0.46);
      glow(cx + radius * 0.62, cy - 30, radius, radius * 0.94, 2, 0.31);
      const horizon = panel ? panel.top - 6 : h * 0.72;
      glow(w * 0.34, horizon, w * 0.61, 124, 1, 0.18);
      if (!quiet) glow(pointer.x, pointer.y, 210, 210, 0, 0.13);
      // Perspective star field. Clicks send traveling displacement waves across it.
      const warp = quiet ? 0 : Math.max(0, 1 - t / 1.45) ** 3;
      // Taper a short-lived comet over the foreground without capturing clicks.
      while (trail.length && t - trail[0].time > 0.34) trail.shift();
      if (trail.length > 1) {
        const left: string[] = [],
          right: string[] = [];
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1],
            b = trail[i],
            x = b.x - a.x,
            y = b.y - a.y;
          const width =
            (1.85 * (1 - (t - b.time) / 0.34) * i) /
            trail.length /
            (Math.hypot(x, y) || 1);
          left.push(b.x + y * width + "," + (b.y - x * width));
          right.push(b.x - y * width + "," + (b.y + x * width));
        }
        ribbon.current.setAttribute(
          "d",
          "M" + left.join(" ") + " " + right.reverse().join(" ") + "Z",
        );
      } else if (ribbon.current.hasAttribute("d"))
        ribbon.current.removeAttribute("d");
      field?.paint(t, dt);
      if (pcb) {
        const remaining = exitAt.current
          ? Math.max(0, 1 - (time - exitAt.current) / pcbShutdownMs)
          : 1;
        board(ctx, app, cx, cy, w, h, t, quiet, focus, remaining, time);
      }
      if (nova && ignition.current.pending && !exitAt.current) {
        ignition.current.pending = false;
        nova.ignite(cx, cy, quiet ? clock - 0.95 : clock);
        if (quiet)
          staticTimer = window.setTimeout(() => {
            if (!quiet) return;
            nova.clear();
            resize();
          }, 2400);
      }
      const blast = nova?.paint(ctx, t, w, h);
      const near: Point[] = [];
      while (ripples.length && t - ripples[0].time > 2) ripples.shift();
      for (
        let i = 0;
        i < Math.min(stars.length, pcb ? 65 : (w * h) / 1350 + 100);
        i++
      ) {
        const a = stars[i],
          z = a.depth;
        let x =
          (a.x * w + w + dx * z * 62 + Math.cos(t * 0.17 + a.phase) * 11) % w;
        let y =
          (a.y * h +
            h +
            dy * z * 52 -
            ((scroll * z * 0.16) % h) +
            Math.sin(t * 0.22 + a.phase) * 16) %
          h;
        let flash = 0;
        for (const pulse of ripples) {
          const u = x - pulse.x,
            v = y - pulse.y,
            r = Math.hypot(u, v) || 1;
          const d = (r - (t - pulse.time) * 730) / 76;
          if (Math.abs(d) > 3) continue;
          const force = Math.exp(-d * d) * z;
          flash += force;
          x += (u / r) * force * 42;
          y += (v / r) * force * 42;
        }
        if (blast) {
          const u = x - blast.x,
            v = y - blast.y,
            d = Math.hypot(u, v) || 1;
          const impulse = blast.collapsing
            ? -blast.charge * Math.exp(-d / 240)
            : blast.fade * Math.exp(-(((d - blast.wave) / 95) ** 2));
          x += (u / d) * z * impulse * 110;
          y += (v / d) * z * impulse * 110;
          flash += Math.abs(impulse);
        }
        if (field?.force) [x, y] = field.bend(x, y, t);
        else if (!quiet && z > 0.26) {
          const u = pointer.x - x,
            v = pointer.y - y,
            d = u * u + v * v;
          if (d < 22000) {
            const pull = (1 - d / 22000) ** 2 * z;
            x += u * pull * 0.6;
            y += v * pull * 0.6;
            flash += pull;
            if (near.length < 12) {
              for (const star of near) {
                const distance = (star.x - x) ** 2 + (star.y - y) ** 2;
                if (distance > 9800) continue;
                ctx.beginPath();
                ctx.moveTo(star.x, star.y);
                ctx.lineTo(x, y);
                line(ice, 0.38 * (1 - distance / 9800) * (1 - d / 22000), 0.9);
              }
              near.push({ x, y });
            }
          }
        }
        const strength = Math.min(
          1,
          0.16 + z * (0.42 + 0.27 * Math.sin(t * 1.2 + a.phase)) + flash,
        );
        if (warp > 0.01) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(
            x + (cx - x) * warp * z * 0.65,
            y + (cy - y) * warp * z * 0.65,
          );
          line(ice, strength * 0.7);
        }
        if (z > 0.89 || flash > 0.3) glow(x, y, 8, 8, i % 3, strength * 0.52);
        dot(x, y, 0.8 + z * 1.25, i % 3 ? ice : "#fff", strength);
      }
      // A folded light ribbon. Adjacent curves share a phase so the pointer
      // bends the entire fabric, while scroll moves its horizon with the hero.
      if (!pcb && horizon > -180) {
        const span = Math.min(155, h * 0.17, w * 0.15);
        const samples = field?.force ? 72 : 96;
        const peak = quiet
          ? 0
          : Math.max(-68, Math.min(68, (pointer.y - horizon) * 0.32));
        for (let i = 0; i <= samples; i++)
          waveLift[i] =
            peak * Math.exp(-((((i * w) / samples - pointer.x) / 175) ** 2));
        for (let j = 0; j < 29; j++) {
          const f = j / 28;
          ctx.beginPath();
          for (let i = 0; i <= samples; i++) {
            const u = i / samples,
              x = u * w;
            const v = u * 8.7 + t * 0.42 + dx;
            const lift = waveLift[i];
            const y =
              horizon +
              span *
                (Math.sin(v + f * 1.44) * 0.31 +
                  Math.sin(u * 13 - t * 0.39 + f * 0.34) * 0.15 +
                  (f - 0.5) * (0.83 + 0.44 * Math.cos(u * 7 + t * 0.53))) +
              lift * (1 - f * 0.8);
            if (field?.force) {
              const [a, b] = field.bend(x, y, t);
              ctx.lineTo(a, b);
            } else ctx.lineTo(x, y);
          }
          line(
            j < 8 ? ice : j < 18 ? blue : purple,
            j === 2 || j === 24
              ? 0.58
              : 0.08 + 0.13 * Math.sin(f * Math.PI) ** 2,
            j % 11 === 2 ? 1.3 : 0.58,
          );
        }
      }
      // Tilted orbital planes share the chip's actual position, including scroll.
      if (!pcb && cy + radius > 0 && cy - radius < h) {
        for (let n = 0; n < 3; n++) {
          const a = radius * (1 + n * 0.16),
            b = a * (0.42 + 0.07 * n + dy * 0.13),
            angle = -0.42 + n * 0.37 + dx * 0.23;
          ctx.beginPath();
          ctx.ellipse(cx, cy, a, b, angle, 0, tau);
          line([ice, blue, purple][n], 0.45, 0.8);
          for (let i = 0; i < 84; i++) {
            const p =
              t * (n % 2 ? -1 : 1) * (0.54 + n * 0.22) + n * 2.3 - i * 0.009;
            const x =
              cx +
              a * Math.cos(p) * Math.cos(angle) -
              b * Math.sin(p) * Math.sin(angle);
            const y =
              cy +
              a * Math.cos(p) * Math.sin(angle) +
              b * Math.sin(p) * Math.cos(angle);
            if (!i) {
              glow(x, y, 28, 28, n, 0.84);
              glow(x, y, 6, 6, 3, 1);
            }
            dot(x, y, 2.2 - i * 0.02, colors[area][n], (1 - i / 84) * 0.86);
          }
        }
      }
      if (!pcb && focus?.isConnected && !quiet) {
        const r = focus.getBoundingClientRect(),
          tx = r.x + r.width / 2,
          ty = r.y + r.height / 2;
        const color = focus.closest(".worksArea") ? purple : ice;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.bezierCurveTo(cx, ty, tx, cy, tx, ty);
        line(color, 0.19);
        ctx.setLineDash([30, 270]);
        ctx.lineDashOffset = -t * 320;
        line(color, 0.86, 1.6);
        ctx.setLineDash([]);
        glow(tx, ty, r.width * 0.9 + 35, r.height * 0.8 + 38, 0, 0.14);
      }
      for (const pulse of ripples) {
        const age = t - pulse.time;
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, age * 730, 0, tau);
        line(ice, 0.55 * Math.exp(-age * 3), 1.3);
      }
      ctx.globalAlpha = 1;
      if (!quiet && !document.hidden) frame = requestAnimationFrame(render);
    }
    function resize() {
      cancelAnimationFrame(frame);
      quiet = still || media.matches;
      field?.reset();
      if (quiet) {
        clear();
        trail.length = 0;
        ripples.length = 0;
      }
      // Match the actual drawing area even with a reserved scrollbar gutter.
      w = canvas.clientWidth || innerWidth;
      h = canvas.clientHeight || innerHeight;
      const ratio = Math.min(
        devicePixelRatio,
        1.5,
        Math.sqrt(1750000 / (w * h)),
      );
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      stamp = performance.now() - 40;
      render(performance.now());
    }
    function move(e: PointerEvent) {
      if (quiet) return;
      if (field?.dragging) {
        clear();
        return;
      }
      const last = trail[trail.length - 1];
      if (!last || Math.hypot(e.clientX - last.x, e.clientY - last.y) > 3) {
        trail.push({ x: e.clientX, y: e.clientY, time: clock });
        if (trail.length > 36) trail.shift();
      }
      target.x = e.clientX;
      target.y = e.clientY;
      const el = (e.target as Element).closest<HTMLElement>(
        ".recentEntry,.tile,nav button,.favGrid button,.previewHead button,.brand,.enterStock,.skills span",
      );
      if (focus !== el) clear();
      if (!el) return;
      focus = el;
      const r = el.getBoundingClientRect();
      el.style.setProperty(
        "--rx",
        (0.5 - (e.clientY - r.top) / r.height) * 7 + "deg",
      );
      el.style.setProperty(
        "--ry",
        ((e.clientX - r.left) / r.width - 0.5) * 9 + "deg",
      );
      el.style.setProperty("--lx", e.clientX - r.left + "px");
      el.style.setProperty("--ly", e.clientY - r.top + "px");
      el.classList.add("lit");
    }
    function clear() {
      if (!focus) return;
      focus.classList.remove("lit");
      for (const p of ["--rx", "--ry", "--lx", "--ly"])
        focus.style.removeProperty(p);
      focus = null;
    }
    function down(e: PointerEvent) {
      if (quiet) return;
      move(e);
      ripples.push({ x: e.clientX, y: e.clientY, time: clock });
      if (ripples.length > 4) ripples.shift();
    }
    function scroll() {
      field?.reset();
      clear();
      if (quiet) resize();
    }
    function visibility() {
      field?.reset();
      if (document.hidden) cancelAnimationFrame(frame);
      else resize();
    }
    ignition.current.refresh = () => {
      if (quiet && !pcb) {
        clearTimeout(staticTimer);
        resize();
      }
    };
    resize();
    const stop = new AbortController(),
      opts = { signal: stop.signal, passive: true };
    if (field) {
      window.addEventListener("pointerdown", field.down, {
        signal: stop.signal,
        passive: false,
      });
      window.addEventListener("pointermove", field.move, opts);
      window.addEventListener("pointerup", field.end, opts);
      window.addEventListener("pointercancel", field.end, opts);
      window.addEventListener("blur", field.reset, opts);
      document.addEventListener("pointerleave", field.reset, opts);
    }
    window.addEventListener("pointermove", move, opts);
    window.addEventListener("pointerdown", down, opts);
    window.addEventListener("resize", resize, opts);
    window.addEventListener("scroll", scroll, opts);
    document.addEventListener("pointerleave", clear, opts);
    document.addEventListener("visibilitychange", visibility, opts);
    media.addEventListener("change", resize, opts);
    return () => {
      delete ignition.current.refresh;
      clearTimeout(staticTimer);
      stop.abort();
      field?.reset();
      clear();
      cancelAnimationFrame(frame);
    };
  }, [area, still, pcb, exitAt, ignition]);
  return (
    <>
      {!pcb && (
        <canvas
          hidden
          ref={lens}
          width="480"
          height="480"
          className="gravityLens"
          aria-hidden="true"
        />
      )}
      <canvas ref={ref} className="orbitSky" aria-hidden="true" />
      <svg className="comet" aria-hidden="true">
        <path ref={ribbon} />
      </svg>
    </>
  );
}
