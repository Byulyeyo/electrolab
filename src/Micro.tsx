import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ZoomIn, X, ChevronLeft, ChevronRight } from "lucide-react";
import { siteName } from "./brand";
import { emblem, bootFrame, fit, microscope, clamp } from "./silicon";
import "./micro.css";

const stages = [
  [1, "金线键合", "金线跨过封装，将引脚接到裸片边缘的焊盘。"],
  [1.72, "硅片分区", "放大裸片，观察规则的阵列和分布其间的逻辑区。"],
  [2.82, "多层互连", "信号沿金属走线传递，通过通孔跨越不同层。"],
  [3.87, "晶体管阵列", "继续下潜，重复排列的栅极逐渐显现。"],
  [5, siteName + " 印记", "光沿线路汇聚，在硅片深处点亮专属印记。"],
] as const;
const key = "chip.boot.day";
let lastDay = "";
function due() {
  const today = new Date().toDateString();
  if (lastDay === today) return false;
  try {
    return localStorage.getItem(key) !== today;
  } catch {
    return true;
  }
}
type Scene = "boot" | "micro" | null;
export default function Micro({
  chip,
  quiet,
  stars,
  active,
  pending,
}: {
  chip: RefObject<HTMLCanvasElement>;
  quiet: boolean;
  stars: boolean;
  active: boolean;
  pending: { current: number };
}) {
  const [scene, show] = useState<Scene>(() =>
    !quiet && !active && due() ? "boot" : null,
  );
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const seek = useRef<(n: number) => void>(() => {});
  function open() {
    clearTimeout(pending.current);
    pending.current = 0;
    setIndex(0);
    show("micro");
  }
  useLayoutEffect(() => {
    if (!stars || scene) return;
    const btn = chip.current
      .closest(".circuit")
      .querySelector<HTMLButtonElement>(".chipSwitch");
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey || e.deltaY >= 0) return;
      e.preventDefault();
      open();
    }
    btn.addEventListener("wheel", wheel, { passive: false });
    return () => btn.removeEventListener("wheel", wheel);
  }, [stars, scene]);
  useLayoutEffect(() => {
    if (!scene) return;
    const boot = scene === "boot";
    if (boot ? quiet || active : !stars) {
      show(null);
      return;
    }
    const el = dialog.current,
      c = canvas.current,
      src = chip.current;
    if (boot) {
      lastDay = new Date().toDateString();
      try {
        localStorage.setItem(key, lastDay);
      } catch {}
    }
    el.showModal();
    const img = src.parentElement.querySelector("img");
    let logo = emblem(img),
      draw = boot ? null : microscope(logo),
      view = fit(c);
    function loaded() {
      logo = emblem(img);
      if (!boot) draw = microscope(logo);
      request();
    }
    img?.addEventListener("load", loaded);
    let level = 0,
      target = 1,
      depth = quiet ? 1 : 0,
      frame = 0,
      tx = 0,
      ty = 0,
      x = 0,
      y = 0,
      revealed = false;
    const start = performance.now();
    let prev = start;
    function request() {
      if (!frame) frame = requestAnimationFrame(tick);
    }
    function tick(now: number) {
      frame = 0;
      const time = Math.max(0, now - start) / 1000;
      if (boot) {
        if (time >= 2) {
          show(null);
          return;
        }
        bootFrame(view, src, logo, time / 2);
        if (!revealed && time > 1.6) {
          revealed = true;
          document
            .querySelectorAll(
              ".personal .identity,.personal .historyArea,.personal .worksArea",
            )
            .forEach((node, i) =>
              node.animate(
                [
                  { opacity: 0, translate: "0 10px" },
                  { opacity: 1, translate: "0 0" },
                ],
                {
                  duration: 460,
                  delay: i * 85,
                  fill: "backwards",
                  easing: "ease-out",
                },
              ),
            );
        }
      } else {
        const k = quiet ? 1 : 1 - Math.exp(-Math.min(80, now - prev) / 155);
        prev = now;
        depth += (target - depth) * k;
        if (Math.abs(depth - target) < 0.006) depth = target;
        if (depth === 0 && target === 0) {
          show(null);
          return;
        }
        x += (tx - x) * k;
        y += (ty - y) * k;
        draw(view, depth, quiet ? 0 : time, x, y, src.getBoundingClientRect());
      }
      if (!quiet) request();
    }
    function go(n: number) {
      if (boot || !target) return;
      level = Math.max(-1, Math.min(4, n));
      target = stages[level]?.[0] ?? 0;
      setIndex(Math.max(0, level));
      request();
    }
    seek.current = go;
    let last = 0,
      delta = 0;
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (performance.now() - last < 240) return;
      delta += e.deltaY;
      if (Math.abs(delta) >= 28) {
        go(level - Math.sign(delta));
        delta = 0;
        last = performance.now();
      }
    }
    function move(e: PointerEvent) {
      if (!quiet && e.pointerType === "mouse") {
        tx = clamp(e.clientX / view.w) * 2 - 1;
        ty = clamp(e.clientY / view.h) * 2 - 1;
      }
    }
    el.addEventListener("pointermove", move);
    function resize() {
      view = fit(c);
      request();
    }
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("resize", resize);
    request();
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      img?.removeEventListener("load", loaded);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("resize", resize);
      el.close();
    };
  }, [scene, quiet, active, stars]);
  const touch = useRef<number>(null);
  const boot = scene === "boot";
  return (
    <>
      {stars && (
        <button
          type="button"
          className="microEnter"
          title="在芯片上向上滚动或点击进入"
          onClick={open}
        >
          <ZoomIn size={14} />
          微观世界
        </button>
      )}
      {scene &&
        createPortal(
          <dialog
            ref={dialog}
            className={"microView " + scene}
            aria-label={boot ? "开机动画" : "芯片微观世界"}
            onCancel={(e) => {
              e.preventDefault();
              show(null);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                show(null);
                return;
              }
              if (boot) return;
              if (["ArrowRight", "ArrowUp", "+"].includes(e.key))
                seek.current(index + 1);
              else if (["ArrowLeft", "ArrowDown", "-"].includes(e.key))
                seek.current(index - 1);
              else if (/^[1-5]$/.test(e.key)) seek.current(+e.key - 1);
              else return;
              e.preventDefault();
            }}
          >
            <canvas
              ref={canvas}
              aria-hidden="true"
              onPointerDown={(e) => {
                touch.current = e.clientY;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={(e) => {
                if (
                  touch.current !== null &&
                  Math.abs(touch.current - e.clientY) > 28
                )
                  seek.current(index + Math.sign(touch.current - e.clientY));
                touch.current = null;
              }}
            />
            {boot ? (
              <button className="microClose" onClick={() => show(null)}>
                跳过
              </button>
            ) : (
              <>
                <div className="microHead">芯片微观世界　/　结构示意</div>
                <button
                  className="microClose"
                  aria-label="退出微观世界"
                  onClick={() => seek.current(-1)}
                >
                  <X size={18} />
                </button>
                <div className="microInfo">
                  <div aria-live="polite">
                    <strong>
                      <small>0{index + 1} / 05</small>
                      {stages[index][1]}
                    </strong>
                    <p>{stages[index][2]}</p>
                  </div>
                  <div className="microSteps">
                    <button
                      aria-label={index ? "上一层" : "返回星轨"}
                      onClick={() => seek.current(index - 1)}
                    >
                      <ChevronLeft />
                    </button>
                    {stages.map((s, i) => (
                      <button
                        key={i}
                        aria-label={s[1]}
                        aria-current={i === index ? "step" : undefined}
                        onClick={() => seek.current(i)}
                      />
                    ))}
                    <button
                      aria-label="下一层"
                      disabled={index === 4}
                      onClick={() => seek.current(index + 1)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                  <span>向上滚动或上滑深入 · 反向返回</span>
                </div>
              </>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
