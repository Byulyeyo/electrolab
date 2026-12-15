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
    const render = () => drawChip(ctx, logoMark, dark, x, y);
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
      frame = settled ? 0 : requestAnimationFrame(tick);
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
  }, [dark, quiet, orbit.active]);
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
      <div className="package">
        <canvas ref={canvas} aria-hidden="true" />
        <span ref={mark} className="chipMark" aria-hidden="true">
          {logo ? <img src={logo} alt="" /> : <Cpu />}
        </span>
      </div>
      <button
        type="button"
        className="chipSwitch"
        aria-label={orbit.active ? "关闭芯片星轨" : "点亮芯片"}
        title={orbit.active ? "退出星轨模式" : "点亮芯片，开启星轨模式"}
        aria-pressed={orbit.active}
        onClick={(e) => {
          trigger((n) => n + 1);
          orbit.toggle(e.currentTarget);
        }}
      />
    </div>
  );
}
