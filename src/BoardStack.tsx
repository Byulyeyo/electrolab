import type { CSSProperties } from "react";
import { useBoardMotion } from "./boardMotion";

import type { Pcb } from "./epro";
import { ProjectPlane } from "./ProjectPlane";
const pins = Array.from({ length: 12 }, (_, i) => i * 9 - 49.5);
const mounts = [
  [24, 24],
  [456, 24],
  [456, 276],
  [24, 276],
];

function Plane({ layer }: { layer: number }) {
  const color = ["#90f9ff", "#ffca76", "#49ffc5", "#a798ff"][layer];
  return (
    <svg
      viewBox="0 0 480 300"
      fill="none"
      stroke={color}
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="476"
        height="296"
        rx="13"
        fill={["#0b395a55", "#361c194a", "#075a54dc", "#413f9880"][layer]}
      />
      <path d="M44 13H436 M44 287H436 M12 48V252 M468 48V252" strokeWidth="1" />
      {mounts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="11" />
          <circle cx={x} cy={y} r="6" fill="#031421" />
        </g>
      ))}
      {layer === 2 && (
        <path
          strokeOpacity=".32"
          d={Array.from(
            { length: 67 },
            (_, i) => "M" + (i * 10 - 240) + " 42l240 216",
          ).join(" ")}
          clipPath="inset(0 14px)"
        />
      )}
      {layer === 3 && (
        <>
          <path
            d="M42 28H438V270H42Z M78 60H400V235H78Z"
            fill="#a696ff55"
            fillRule="evenodd"
          />
          {pins.map((n, i) => (
            <path
              key={i}
              d={`M75 ${150 + 2 * n}h${42 + i * 3}l35 35H320l30 -30h55`}
              strokeWidth="3"
            />
          ))}
        </>
      )}
      {[0, 1].map((side) => (
        <g key={side} transform={`translate(${side ? 414 : 42},52)`}>
          {layer === 0 && (
            <rect x="-4" y="-6" width="32" height="208" rx="3" fill="#112643" />
          )}
          {pins.map((_, i) => (
            <g key={i}>
              <circle cx="12" cy={i * 17 + 4} r="6" fill="#061322" />
              {layer === 0 && (
                <rect
                  x="9"
                  y={i * 17 + 1}
                  width="6"
                  height="6"
                  fill="#ffcf80"
                  stroke="none"
                />
              )}
            </g>
          ))}
        </g>
      ))}
      {layer < 2 &&
        [0, 1, 2, 3].map((side) => (
          <g key={side} transform={`translate(240 150) rotate(${90 * side})`}>
            {pins.map((n, i) => {
              const end = side % 2 ? 120 : 186,
                dy = side % 2 ? n * 1.72 : 17 * i - 94;
              const bend = 80 + (5.5 - Math.abs(i - 5.5)) * 4;
              return (
                <g key={i}>
                  <path d={`M58 ${n}h21`} strokeWidth="5" />
                  {layer === 1 && (
                    <>
                      <path
                        d={`M79 ${n}H${bend}L${bend + Math.abs(dy - n)} ${dy}H${end}`}
                        strokeWidth="2.5"
                      />
                      <circle cx={end} cy={dy} r="3" fill="#0e1930" />
                    </>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      {layer === 0 && (
        <>
          <rect
            x="179"
            y="89"
            width="122"
            height="122"
            rx="7"
            fill="#09283e"
            strokeWidth="3"
          />
          <rect x="191" y="101" width="98" height="98" rx="5" fill="#12445a" />
          <circle cx="201" cy="111" r="4" fill={color} />
          <text
            x="240"
            y="157"
            fill={color}
            stroke="none"
            fontFamily="monospace"
            textAnchor="middle"
            fontSize="21"
          >
            MCU
          </text>
          {[94, 335].map((x) => (
            <g key={x}>
              {[54, 231].map((y) => (
                <g key={y}>
                  {pins.slice(0, 4).map((_, i) => (
                    <rect
                      key={i}
                      x={x + i * 16}
                      y={y}
                      width="10"
                      height="19"
                      rx="2"
                      fill="#3d7382"
                    />
                  ))}
                </g>
              ))}
              <rect
                x={x + 3}
                y="120"
                width="46"
                height="60"
                rx="4"
                fill="#164365"
              />
              <circle cx={x + 26} cy="150" r="16" />
              <path d={`M${x + 16} 150h20m-10 -10v20`} />
            </g>
          ))}
        </>
      )}
    </svg>
  );
}

export function BoardStack({
  gap,
  quiet,
  focus,
  photo,
  reset,
  board,
  net,
  zoom = 1,
}: {
  quiet: boolean;
  board?: Pcb;
  net?: string;
  zoom?: number;
  gap: number;
  focus: number;
  photo?: string;
  reset: number;
}) {
  const flat = !!board && focus !== -1;
  const { stack, handlers } = useBoardMotion(flat, zoom, reset, quiet);
  return (
    <div
      className="stage3d"
      tabIndex={0}
      role="group"
      aria-label={
        zoom > 1 ? "拖动或用方向键平移电路板" : "拖动或用方向键旋转电路板"
      }
      {...handlers}
    >
      <div
        className={"stack" + (board ? " projectStack" : "")}
        ref={stack}
        style={
          board
            ? ({
                "--ratio": board.width / board.height,
                "--zoom": zoom,
                "--extent": flat ? 0.88 : 0.64,
              } as CSSProperties)
            : undefined
        }
      >
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="plane"
            style={
              {
                "--offset":
                  focus === -1 ? (1.5 - i) * (0.009 + gap * 0.0023) : 0,
                opacity: focus < 0 || i === focus ? 1 : 0,
              } as CSSProperties
            }
          >
            {board ? (
              <ProjectPlane
                board={board}
                net={net}
                index={i}
                visible={focus < 0 || focus === i}
              />
            ) : photo && i === 0 ? (
              <img src={photo} alt="作品原图" draggable={false} />
            ) : (
              <Plane layer={i} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
