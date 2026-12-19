import { boardBytes } from "./boardFile";
import type { Pcb } from "./epro";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Activity, Box, Pause, Play, X, RotateCcw } from "lucide-react";
import { signal } from "./signal";
import { fit } from "./silicon";
import type { Work } from "./lab";
import { BoardStack } from "./BoardStack";
import "./instruments.css";

function Instrument({
  title,
  icon,
  label,
  still,
  children,
}: {
  title: string;
  icon: ReactNode;
  label: string;
  still: boolean;
  children: (quiet: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [reduced, reduce] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const el = dialog.current;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => reduce(media.matches);
    change();
    media.addEventListener("change", change);
    el.showModal();
    return () => {
      media.removeEventListener("change", change);
      el.close();
    };
  }, [open]);
  const quiet = still || reduced;
  return (
    <>
      <button onClick={() => setOpen(true)} title={title}>
        {icon}
        {label}
      </button>
      {open &&
        createPortal(
          <dialog
            className={"instrument" + (quiet ? " quiet" : "")}
            ref={dialog}
            aria-label={title}
            onCancel={(e) => {
              e.preventDefault();
              setOpen(false);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Escape") {
                e.preventDefault();
                setOpen(false);
              }
            }}
          >
            <div className="deck">
              <div className="instrumentHead">
                {icon}
                <h2>{title}</h2>
                <button
                  aria-label={"关闭" + title}
                  onClick={() => setOpen(false)}
                >
                  <X />
                </button>
              </div>
              {children(quiet)}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}

const waves = ["正弦波", "方波", "三角波", "PWM"];
const timebase = [0.05, 0.1, 0.2, 0.5, 1];
const gains = [0.5, 1, 2, 5];

function Slider({
  name,
  value,
  label,
  min,
  max,
  step = 1,
  set,
}: {
  name: string;
  value: number;
  label: string;
  min: number;
  max: number;
  step?: number;
  set: (value: number) => void;
}) {
  return (
    <label className="dial">
      <span>{name}</span>
      <b>{label}</b>
      <input
        type="range"
        aria-label={name}
        aria-valuetext={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}

function Oscilloscope({ quiet }: { quiet: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [wave, select] = useState(0),
    [hz, tune] = useState(1000),
    [duty, width] = useState(35);
  const [speed, scale] = useState(2),
    [gain, adjust] = useState(1),
    [second, compare] = useState(true);
  const [paused, hold] = useState(false),
    [cursor, measure] = useState(0.375);
  const sweep = useRef(0.5);
  const ms = timebase[speed],
    volts = gains[gain],
    duration = 10 * ms,
    cycles = (duration * hz) / 1000;
  const running = !quiet && !paused;
  useLayoutEffect(() => {
    const c = canvas.current;
    let view = fit(c),
      frame = 0,
      last = performance.now();
    let traces: Path2D[] = [];
    function resize() {
      view = fit(c);
      const { w, h } = view;
      traces = [wave, ...(second ? [0] : [])].map((type, ch) => {
        const path = new Path2D();
        const samples = Math.max(Math.ceil(w * 1.5), Math.ceil(cycles * 120));
        for (let i = 0; i <= samples; i++) {
          const u = i / samples;
          const v = signal(type, cycles * u + (ch ? 0.25 : 0), duty);
          path.lineTo(u * w, h * (0.5 - v / (8 * volts)));
        }
        return path;
      });
      render(performance.now());
    }
    function render(now: number) {
      cancelAnimationFrame(frame);
      const { g, w, h } = view;
      if (running)
        sweep.current =
          (sweep.current + Math.max(0, Math.min(50, now - last)) / 2150) % 1;
      last = now;
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 2; i++) {
        g.beginPath();
        for (let n = 0; n <= (i ? 50 : 40); n++) {
          const a = i ? (w * n) / 50 : (h * n) / 40,
            len = n % 5 === 0 ? 5 : 2;
          if (i) {
            g.moveTo(a, h / 2 - len);
            g.lineTo(a, h / 2 + len);
          } else {
            g.moveTo(w / 2 - len, a);
            g.lineTo(w / 2 + len, a);
          }
        }
        g.strokeStyle = "#85cfd39a";
        g.lineWidth = 1;
        g.stroke();
      }
      traces.forEach((path, i) => {
        const color = i ? "#ffca6b" : "#51ffca";
        g.strokeStyle = color;
        g.lineJoin = "round";
        for (const [weight, opacity] of [
          [11, 0.05],
          [5, 0.14],
          [1.8, 0.94],
        ]) {
          g.globalAlpha = opacity;
          g.lineWidth = weight;
          g.stroke(path);
        }
        g.globalAlpha = 1;
        if (!quiet) {
          g.save();
          g.beginPath();
          g.rect(sweep.current * w - w * 0.05, 0, w * 0.05, h);
          g.clip();
          g.strokeStyle = "#efffff";
          g.lineWidth = 2.6;
          g.stroke(path);
          g.restore();
        }
      });
      if (running) frame = requestAnimationFrame(render);
    }
    const observer = new ResizeObserver(resize);
    observer.observe(c);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [cycles, wave, volts, duty, second, running, quiet]);
  const value = signal(wave, cursor * cycles, duty);
  function sample(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    measure(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
  }
  return (
    <div className="scopeLayout">
      <div className="monitor">
        <div className="scopeRead">
          <b>CH1　{waves[wave]}</b>
          {second && <b>CH2　正弦 +90°</b>}
          <span>{quiet ? "静态" : paused ? "保持" : "扫描"} · 模拟信号</span>
        </div>
        <div className="graticule">
          <canvas
            ref={canvas}
            tabIndex={0}
            role="slider"
            aria-label="CH1 测量光标"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={duration * cursor}
            aria-valuetext={
              (duration * cursor).toFixed(3) + " ms, " + value.toFixed(2) + " V"
            }
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                measure(
                  Math.max(
                    0,
                    Math.min(
                      1,
                      cursor + (e.key === "ArrowRight" ? 0.005 : -0.005),
                    ),
                  ),
                );
              }
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              sample(e);
            }}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse" || e.buttons) sample(e);
            }}
          />
          <div className="cross" style={{ left: cursor * 100 + "%" }}>
            <i style={{ top: (0.5 - value / (8 * volts)) * 100 + "%" }} />
          </div>
        </div>
        <div className="scopeRead">
          <b>
            CH1　{(duration * cursor).toFixed(3)} ms　{value.toFixed(2)} V
          </b>
          <span>
            {ms} ms/div　{volts} V/div
          </span>
        </div>
      </div>
      <div className="controls">
        <div className="scopeMeasure">
          <strong>{(hz / 1000).toFixed(2)} kHz</strong>
          <span>
            {(1000 / hz).toFixed(3)} ms　{wave === 3 ? "3.3" : "4.0"} Vpp
          </span>
        </div>
        <div className="switches">
          {waves.map((w, i) => (
            <button key={w} aria-pressed={wave === i} onClick={() => select(i)}>
              {w}
            </button>
          ))}
        </div>
        <Slider
          name="频率"
          label={hz + " Hz"}
          min={100}
          max={2500}
          step={50}
          value={hz}
          set={tune}
        />
        {wave === 3 && (
          <Slider
            name="占空比"
            label={duty + "%"}
            min={5}
            max={95}
            value={duty}
            set={width}
          />
        )}
        <Slider
          name="时基"
          label={ms + " ms/div"}
          min={0}
          max={timebase.length - 1}
          value={speed}
          set={scale}
        />
        <Slider
          name="垂直档位"
          label={volts + " V/div"}
          min={0}
          max={gains.length - 1}
          value={gain}
          set={adjust}
        />
        <div className="switches">
          <button aria-pressed={second} onClick={() => compare(!second)}>
            CH2 参考
          </button>
          {!quiet && (
            <button onClick={() => hold(!paused)}>
              {paused ? <Play /> : <Pause />}
              {paused ? "继续" : "暂停"}
            </button>
          )}
        </div>
        <small>在波形上移动光标，读取 CH1 瞬时电压。</small>
      </div>
    </div>
  );
}
export function Scope({ still }: { still: boolean }) {
  return (
    <Instrument
      title="示波器模式"
      label="示波器"
      icon={<Activity />}
      still={still}
    >
      {(quiet) => <Oscilloscope quiet={quiet} />}
    </Instrument>
  );
}

export function Hologram({ works, still }: { works: Work[]; still: boolean }) {
  return (
    <Instrument
      title="作品集全息拆解"
      label="全息拆解"
      icon={<Box />}
      still={still}
    >
      {() => <Viewer works={works} />}
    </Instrument>
  );
}
function Viewer({ works }: { works: Work[] }) {
  const [id, select] = useState(
    works.find((w) => w.featured && w.attachment)?.id ||
      works.find((w) => w.attachment)?.id ||
      works.find((w) => w.featured)?.id ||
      works[0]?.id,
  );
  const work = works.find((w) => w.id === id);
  const file = work?.attachment;
  const [result, loaded] = useState<{
    file: typeof file;
    board?: Pcb;
    error?: string;
  }>();
  const [net, highlight] = useState(""),
    [zoom, magnify] = useState(1);
  const board = file && result?.file === file ? result.board : undefined;
  const error = file && result?.file === file ? result.error : undefined;
  useEffect(() => {
    if (!file) return;
    const ctl = new AbortController();
    Promise.all([boardBytes(file, ctl.signal), import("./epro")])
      .then(([bytes, { parseProject }]) => {
        if (!ctl.signal.aborted) loaded({ file, board: parseProject(bytes) });
      })
      .catch((e) => {
        if (!ctl.signal.aborted)
          loaded({
            file,
            error:
              e instanceof TypeError
                ? "读取工程失败，请检查附件和网络连接。"
                : e.message || "工程无法读取",
          });
      });
    return () => ctl.abort();
  }, [file]);
  const [gap, spread] = useState(78),
    [focus, isolate] = useState(-1);
  const [reset, home] = useState(0);
  const layers = file
    ? ["元件布局", "顶层走线", "钻孔", "底层走线"]
    : [work?.photo ? "作品原图" : "元件", "走线", "基板", "底铜"];
  const notes = board
    ? [
        "封装轮廓、位号与焊盘位置",
        "顶层走线、焊盘与已保存的铺铜",
        "过孔与通孔焊盘的位置",
        "底面铜层按顶视方向对齐",
      ]
    : [
        work?.photo
          ? "顶层显示作品原图，下方各层为通用结构示意。"
          : "封装引脚与顶层焊盘对齐，连接器分布在板边。",
        "信号沿铜箔布线，通过过孔连接另一面。",
        "绝缘基材支撑元件，并隔开上下两层铜箔。",
        "底面铺铜形成连续区域，避开不同网络的焊盘。",
      ];
  return (
    <div className="scopeLayout holoLayout">
      <div className="projection">
        {file && !board ? (
          <div className="projectStatus" role="status">
            {error || "正在校验并读取 PCB 工程…"}
          </div>
        ) : (
          <>
            <BoardStack
              key={work?.id}
              board={board}
              net={net}
              zoom={zoom}
              gap={gap}
              focus={focus}
              photo={work?.photo}
              reset={reset}
            />
            <span>
              {board
                ? "工程实图 · " + (focus < 0 ? "分层" : layers[focus])
                : work?.photo
                  ? "原图与通用 PCB 示意"
                  : "PCB 结构示意"}{" "}
              · {zoom > 1 ? "拖动平移" : "拖动旋转"}
            </span>
          </>
        )}
      </div>
      <div className="controls">
        {works.length > 1 && (
          <select
            aria-label="选择作品"
            value={work?.id}
            onChange={(e) => {
              select(e.target.value);
              highlight("");
              magnify(1);
              isolate(-1);
            }}
          >
            {works.map((w) => (
              <option value={w.id} key={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        )}
        <div className="workCaption">
          <strong>{work?.title || "双层 PCB 示例"}</strong>
          <small>
            {work
              ? [work.kind, work.version, work.date].filter(Boolean).join(" · ")
              : "添加作品后可在这里查看照片与档案。"}
          </small>
        </div>
        {board && (
          <>
            <small className="boardStats">
              {board.parts.length} 个元件 · {board.pads.length} 个焊盘 ·{" "}
              {board.tracks.length} 段走线 · {board.vias.length} 个过孔
            </small>
            <select
              aria-label="高亮网络"
              value={net}
              onChange={(e) => highlight(e.target.value)}
            >
              <option value="">全部网络</option>
              {board.names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </>
        )}
        {(!file || board) && (
          <>
            {board && focus !== -1 ? (
              <Slider
                name="局部放大"
                label={zoom.toFixed(1) + "×"}
                min={1}
                max={5}
                step={0.1}
                value={zoom}
                set={magnify}
              />
            ) : (
              <Slider
                name="拆解间距"
                label={gap + "%"}
                min={0}
                max={100}
                value={gap}
                set={(n) => {
                  isolate(-1);
                  spread(n);
                }}
              />
            )}
            <div className="switches">
              <button
                onClick={() => {
                  magnify(1);
                  isolate(-1);
                  if (!board || focus < 0) spread(gap ? 0 : 78);
                }}
              >
                {board && focus >= 0 ? "全部图层" : gap ? "合拢" : "展开"}
              </button>
              <button
                onClick={() => {
                  magnify(1);
                  highlight("");
                  home((n) => n + 1);
                  isolate(-1);
                  spread(78);
                }}
              >
                <RotateCcw />
                复位
              </button>
            </div>
            <div className="switches">
              {layers.map((l, i) => (
                <button
                  key={l}
                  aria-pressed={focus === i}
                  onClick={() => {
                    if (focus === i) magnify(1);
                    isolate(focus === i ? -1 : i);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
            <small>
              {focus < 0
                ? "选择一层单独查看，再次点击恢复全部。"
                : notes[focus]}
            </small>
          </>
        )}
        {work && (
          <div className="workNotes">
            {[
              ["作品简介", work.summary],
              ["设计要点", work.design],
              ["调试与验证", work.tests],
            ].map(
              ([label, text]) =>
                text && (
                  <div key={label}>
                    <b>{label}</b>
                    <p>{text}</p>
                  </div>
                ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}
