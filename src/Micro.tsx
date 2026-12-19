import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ZoomIn, X, ChevronLeft, ChevronRight, Power } from "lucide-react";
import { siteName } from "./brand";
import { emblem, bootFrame, fit, microscope, clamp } from "./silicon";
import "./micro.css";

const stages = [
  [1, "金线键合", "金线跨过封装，将引脚接到裸片边缘的焊盘。"],
  [2, "硅片分区", "放大裸片，观察规则的阵列和分布其间的逻辑区。"],
  [3, "多层互连", "信号沿金属走线传递，通过通孔跨越不同层。"],
  [4, "晶体管阵列", "继续下潜，重复排列的栅极逐渐显现。"],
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
  const [atEnd, setAtEnd] = useState(false);
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const readout = useRef<HTMLOutputElement>(null);
  const seek = useRef<(n: number) => void>(() => {});
  function open() {
    clearTimeout(pending.current);
    pending.current = 0;
    setIndex(0);
    setAtEnd(false);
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
    if (!boot && !stars) {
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
      atMax = false,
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
        if (!quiet && time >= 4.2) {
          show(null);
          return;
        }
        bootFrame(view, src, logo, quiet ? 0.69 : time / 4.2);
        if (!quiet && !revealed && time > 3.8) {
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
        const dt = Math.min(80, Math.max(0, now - prev));
        const k = quiet ? 1 : 1 - Math.exp(-dt / 90);
        prev = now;
        const limit = quiet ? 5 : dt * (target === 0 ? 0.004 : 0.0029);
        depth += Math.max(-limit, Math.min(limit, (target - depth) * k));
        if (Math.abs(depth - target) < 0.006) depth = target;
        if (depth === 0 && target === 0) {
          show(null);
          return;
        }
        x += (tx - x) * k;
        y += (ty - y) * k;
        const zoom = draw(view, depth, quiet ? 0 : time, x, y, src);
        const report = zoom.toFixed(zoom < 10 ? 2 : 1) + "×";
        if (readout.current && readout.current.textContent !== report)
          readout.current.textContent = report;
        if (atMax !== (depth === 5)) {
          atMax = depth === 5;
          setAtEnd(atMax);
        }
        const current = Math.max(0, Math.round(depth) - 1);
        if (current !== level) {
          level = current;
          setIndex(level);
        }
      }
      if (!quiet) request();
    }
    function go(n: number) {
      if (boot || !target) return;
      target = stages[Math.min(4, n)]?.[0] ?? 0;
      request();
    }
    seek.current = go;
    function zoomBy(delta: number) {
      if (boot || !target) return;
      target = Math.max(1, Math.min(5, target + delta));
      request();
    }
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const pixels =
        e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? view.h : 1);
      if (target === 1 && depth === 1 && pixels > 12) go(-1);
      else zoomBy(-pixels / 420);
    }
    const pointers = new Map<number, number[]>();
    let lastSpan = 0,
      exitDrag = 0;
    function down(e: PointerEvent) {
      if (e.target !== c || boot) return;
      c.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      lastSpan = 0;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        lastSpan = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
      }
      exitDrag = 0;
    }
    function up(e: PointerEvent) {
      if (!pointers.delete(e.pointerId)) return;
      if (e.type === "pointerup" && exitDrag > 70 && !pointers.size) go(-1);
      lastSpan = 0;
      exitDrag = 0;
    }
    function move(e: PointerEvent) {
      const prevPoint = pointers.get(e.pointerId);
      if (prevPoint) {
        pointers.set(e.pointerId, [e.clientX, e.clientY]);
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          const span = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]));
          if (lastSpan) zoomBy(Math.log(span / lastSpan) / Math.log(4));
          lastSpan = span;
        } else if (pointers.size === 1) {
          const dy = e.clientY - prevPoint[1];
          exitDrag = target === 1 ? Math.max(0, exitDrag + dy) : 0;
          zoomBy(-dy / Math.min(240, view.h * 0.21));
        }
        return;
      }
      if (!quiet && e.pointerType === "mouse") {
        tx = clamp(e.clientX / view.w) * 2 - 1;
        ty = clamp(e.clientY / view.h) * 2 - 1;
      }
    }
    el.addEventListener("pointermove", move);
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    function resize() {
      view = fit(c);
      request();
    }
    if (!boot) el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("resize", resize);
    request();
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move);
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
      img?.removeEventListener("load", loaded);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("resize", resize);
      el.close();
    };
  }, [scene, quiet, active, stars]);

  const boot = scene === "boot";
  return (
    <>
      {stars ? (
        <button
          type="button"
          className="microEnter"
          title="在芯片上向上滚动或点击进入"
          onClick={open}
        >
          <ZoomIn size={14} />
          微观世界
        </button>
      ) : (
        <button
          title="重播芯片点火与模拟开机自检"
          onClick={() => {
            clearTimeout(pending.current);
            pending.current = 0;
            show("boot");
          }}
        >
          <Power />
          开机自检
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
            <canvas ref={canvas} aria-hidden="true" />
            {boot ? (
              <button className="microClose" onClick={() => show(null)}>
                {quiet ? "关闭" : "跳过"}
              </button>
            ) : (
              <>
                <div className="microHead">
                  结构示意　/　<output ref={readout}>1.00×</output>
                </div>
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
                      disabled={atEnd}
                      onClick={() => seek.current(index + 1)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                  <span>滚轮、拖动或双指缩放 · 反向返回</span>
                </div>
              </>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}
