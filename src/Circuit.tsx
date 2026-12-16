import { useEffect, useRef, useState } from "react";
import { Cpu } from "lucide-react";
import { drawChip, traces } from "./chipScene";
import "./circuit.css";

export function Circuit({
  logo,
  orbit,
  dark,
  still,
}: {
  logo?: string;
  orbit: ReturnType<typeof import("./Orbit").useOrbit>;
  dark: boolean;
  still: boolean;
}) {
  const container = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    mark = useRef<HTMLSpanElement>(null);
  const [reduced, setReduced] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [pulse, trigger] = useState(0);
  const pending = useRef(0);
  const opening = useRef(0);
  useEffect(() => {
    const cancel = () => {
      window.clearTimeout(pending.current);
      pending.current = 0;
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    window.addEventListener("keydown", key);
    return () => {
      cancel();
      window.removeEventListener("keydown", key);
    };
  }, []);
  const quiet = still || reduced;
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!pulse) return;
    const id = setTimeout(() => trigger(0), quiet ? 850 : 1650);
    return () => clearTimeout(id);
  }, [pulse, quiet]);
  useEffect(() => {
    const box = container.current,
      surface = canvas.current,
      logoMark = mark.current;
    const ctx = surface.getContext("2d");
    if (!ctx) return;
    let x = 0,
      y = 0,
      tx = 0,
      ty = 0,
      frame = 0,
      last = 0;
    const expanded = orbit.active && !orbit.pcb;
    const from = opening.current,
      goal = Number(expanded),
      start = performance.now();
    const render = () => {
      const t = quiet
        ? 1
        : Math.min(1, (performance.now() - start) / (expanded ? 1540 : 620));
      opening.current =
        from + (goal - from) * (0.5 - 0.5 * Math.cos(t * Math.PI));
      drawChip(ctx, logoMark, dark, x, y, opening.current);
    };
    const resize = () => {
      const width = Math.max(
        250,
        Math.min(
          1500,
          Math.round(box.clientWidth * Math.max(1.6, devicePixelRatio)),
        ),
      );
      surface.width = width;
      surface.height = Math.round(width * 0.68);
      render();
    };
    resize();
    box.dataset.ready = "true";
    const observer = new ResizeObserver(resize);
    observer.observe(box);
    function tick(now: number) {
      const ease = 1 - Math.exp(-Math.min(now - last || 16, 40) / 95);
      last = now;
      x += (tx - x) * ease;
      y += (ty - y) * ease;
      const settled = Math.abs(tx - x) + Math.abs(ty - y) < 0.002;
      if (settled) {
        x = tx;
        y = ty;
      }
      render();
      frame =
        settled && opening.current === goal ? 0 : requestAnimationFrame(tick);
    }
    function tilt(a: number, b: number) {
      tx = a;
      ty = b;
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    function move(e: PointerEvent) {
      const r = box.getBoundingClientRect();
      const limit = (n: number) => Math.max(-1, Math.min(1, n));
      tilt(
        limit(((e.clientX - r.left) / r.width) * 2 - 1),
        limit(((e.clientY - r.top) / r.height) * 2 - 1),
      );
    }
    const reset = () => tilt(0, 0);
    const scene: HTMLElement = orbit.active ? box.closest(".app") : box;
    if (!quiet) {
      if (opening.current !== goal) tilt(0, 0);
      scene.addEventListener("pointermove", move);
      scene.addEventListener("pointerleave", reset);
      scene.addEventListener("pointercancel", reset);
    }
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      scene.removeEventListener("pointermove", move);
      scene.removeEventListener("pointerleave", reset);
      scene.removeEventListener("pointercancel", reset);
    };
  }, [dark, quiet, orbit.active, orbit.pcb]);
  return (
    <div
      ref={container}
      className={
        "circuit" + (quiet ? " quiet" : "") + (pulse ? " powered" : "")
      }
    >
      <svg viewBox="0 0 500 340" aria-hidden="true" fill="none">
        {traces.map(({ path, end }, i) => (
          <g key={i}>
            <path d={path} className="route" />
            <circle cx={end[0]} cy={end[1]} r="2.7" />
            {!quiet && (
              <path
                key={pulse}
                pathLength="100"
                d={path}
                className="signal"
                style={{
                  animationDelay:
                    (pulse ? (i % 4) * 0.058 : -((i * 2.37) % 11)) + "s",
                }}
              />
            )}
          </g>
        ))}
      </svg>
      {logo && (
        <svg className="inkDefs" width="0" height="0" aria-hidden="true">
          <defs>
            <filter id="chip-ink" colorInterpolationFilters="sRGB">
              {/* Keep only the dark artwork, including antialiased edges. */}
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0
                0 0 0 0 0
                0 0 0 0 0
                -0.36 -1.2 -0.14 1.35 0"
              />
            </filter>
          </defs>
        </svg>
      )}
      <div className="package">
        <canvas ref={canvas} aria-hidden="true" />
        <span ref={mark} className="chipMark" aria-hidden="true">
          {logo ? <img src={logo} alt="" /> : <Cpu />}
        </span>
      </div>
      <button
        type="button"
        className="chipSwitch"
        aria-label={
          orbit.active
            ? "退出当前模式"
            : "点亮芯片，单击解构，双击进入 PCB 创世模式"
        }
        title={
          orbit.pcb
            ? "单击退出 · 双击进入星轨"
            : orbit.active
              ? "单击退出 · 双击进入 PCB · 长按空白处拖动黑洞"
              : "单击解构芯片 · 双击 PCB 创世 · 键盘 Shift + Enter 进入 PCB"
        }
        aria-pressed={orbit.active}
        onClick={(e) => {
          const el = e.currentTarget;
          const double = !!pending.current;
          window.clearTimeout(pending.current);
          pending.current = 0;
          const activate = (alt: boolean) => {
            pending.current = 0;
            trigger((n) => n + 1);
            orbit.toggle(el, alt ? (orbit.pcb ? "stars" : "pcb") : undefined);
          };
          if (double || e.detail === 0) activate(double || e.shiftKey);
          else pending.current = window.setTimeout(() => activate(false), 320);
        }}
      />
    </div>
  );
}
