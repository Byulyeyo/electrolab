// Orthographic projection of a ceramic package with four banks of bent leads.
// Coordinates are in the artwork's 500 × 340 view box, with Z pointing up.
type Point = [number, number];
export type Contact = {
  tip: Point;
  pad: Point;
  progress: number;
  delay: number;
};
export const contactProgress = (power: number, delay: number) =>
  Math.max(0, Math.min(1, (power - delay) / (1 - delay)));
export const boardDrivers = new WeakMap<
  HTMLCanvasElement,
  (now: number) => Contact[]
>();
export const pcbShutdownMs = 1080;
export const pcbStartupMs = 1460;
// A single reversible timeline keeps the pins seated until current has returned.
export function boardPose(phase: number) {
  const segment = (start: number, end: number) =>
    Math.max(0, Math.min(1, (phase - start) / (end - start)));
  const t = segment(0, 0.425);
  const seat = t * t * t * (10 + t * (-15 + 6 * t));
  const travel = segment(0.39, 1);
  // Smooth the ends but keep the middle of a long trace nearly constant in speed.
  const power = travel * (0.55 + 0.45 * travel * (3 - 2 * travel));
  return { seat, power };
}
const pins = Array.from({ length: 12 }, (_, i) => (i - 5.5) * 16);
function edge(side: number, distance: number, along: number): Point {
  switch (side) {
    case 0:
      return [distance, along];
    case 1:
      return [-along, distance];
    case 2:
      return [-distance, -along];
    default:
      return [along, -distance];
  }
}
function camera(x: number, y: number, open = 0) {
  const angle = 0.68 + x * 0.135,
    pitch = 0.79 - y * 0.104 - open * 0.27;
  const c = Math.cos(angle),
    s = Math.sin(angle),
    v = Math.sin(pitch),
    h = Math.cos(pitch);
  function project(a: number, b: number, z: number): Point {
    return [250 + a * c - b * s, 181 + open * 44 + (a * s + b * c) * v - z * h];
  }
  return { project, c, s, v, h };
}
export const traces = [0, 1, 2, 3].flatMap((side) =>
  [1, 4, 7, 10].map((pin, i) => {
    const { project } = camera(0, 0);
    const along = pins[pin];
    const start = project(...edge(side, 112, along), 0);
    const turn = project(
      ...edge(side, 155 + (side % 2 ? 3 - i : i) * 12, along),
      0,
    );
    const direction = side === 0 || side === 3 ? 1 : -1;
    const end: Point = [turn[0] + direction * (i % 2 ? 30 : 94), turn[1]];
    return { path: "M" + start + " L" + turn + " L" + end, end };
  }),
);

export function drawChip(
  ctx: CanvasRenderingContext2D,
  mark: HTMLElement,
  dark: boolean,
  x: number,
  y: number,
  open = 0,
  seat = 0,
  power = 0,
) {
  const contacts: Contact[] = [];
  // Ease toward a slightly more overhead view as the package meets the board.
  // Reduce the pointer tilt at contact so moving the mouse cannot pull the pins away.
  const drop = 9 * seat;
  const follow = 1 - 0.76 * seat;
  const { project, c, s, v, h } = camera(
    x * follow + 0.44 * seat,
    y * follow - 0.89 * seat,
    open,
  );
  const neutral = camera(0, 0);
  const scale = ctx.canvas.width / 500;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, 500, 340);
  ctx.translate(0, drop);
  const gradient = (a: Point, b: Point, colors: string[]) => {
    const g = ctx.createLinearGradient(...a, ...b);
    colors.forEach((color, i) =>
      g.addColorStop(i / (colors.length - 1), color),
    );
    return g;
  };
  function polygon(points: Point[], paint: string | CanvasGradient) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fillStyle = paint;
    ctx.fill();
  }
  // The cross section turns down at the shoulder and flattens onto the PCB.
  const profile: Point[] = [
    [102, 15],
    [114, 15],
    [118, 14],
    [121, 11],
    [124, 6],
    [127, 4],
    [138, 4],
  ];
  for (const side of [2, 3, 0, 1]) {
    for (const along of pins) {
      const at = (i: number, w: number, dz = 0) =>
        project(...edge(side, profile[i][0], along + w), profile[i][1] + dz);
      // Use the very same projection and terminal cross-section as the lead.
      const tip = at(profile.length - 1, 0, -1.9);
      tip[1] += drop;
      const index = (along + 88) / 16;
      const pad = neutral.project(
        ...edge(side, 175 + (index % 2) * 11, along * 1.24),
        0,
      );
      const phase = index / 11;
      const delay = 0.06 + 0.24 * phase;
      contacts[side * 12 + index] = {
        tip,
        pad,
        delay,
        progress: contactProgress(power, delay),
      };
      const left = profile.map((_, i) => at(i, -5)),
        right = profile.map((_, i) => at(i, 5));
      const rim = side === 0 || side === 3 ? 5 : -5;
      polygon(
        [
          ...profile.map((_, i) => at(i, rim)),
          ...profile.map((_, i) => at(i, rim, -3.8)).reverse(),
        ],
        "#69707c",
      );
      polygon([left[6], right[6], at(6, 5, -3.8), at(6, -5, -3.8)], "#9099a6");
      const shimmer =
        0.5 + 0.5 * Math.cos(along * 0.041 + side * 2 + x * 3.8 + y * 2.2);
      const mid = 125 + Math.round(94 * shimmer);
      const silver = "rgb(" + mid + "," + (mid + 5) + "," + (mid + 11) + ")";
      const paint = gradient(left[0], left[6], [
        "#565d69",
        silver,
        "#fafcff",
        "#969da8",
        "#535d6c",
        silver,
        "#ffffff",
        "#b1bac7",
      ]);
      const lead = [...left, ...right.reverse()];
      polygon(lead, paint);
      if (power > 0) {
        const bright = Math.max(0, Math.min(1, (power - 0.24 * phase) * 11));
        if (bright) {
          ctx.save();
          ctx.globalAlpha = bright * (0.42 + 0.38 * Math.sin(bright * Math.PI));

          polygon(lead, "#62ffdb");
          ctx.lineWidth = 3;
          ctx.strokeStyle = "#45ffcd63";
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.beginPath();
      for (const p of left) ctx.lineTo(...p);
      ctx.strokeStyle = "#ffffffba";
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }
  }
  ctx.save();
  ctx.transform(c, s * v, -s, c * v, 250, 181 + open * 44);
  const face = (z: number, r: number, paint: string | CanvasGradient) => {
    ctx.beginPath();
    ctx.roundRect(-r - (z * h * s) / v, -r - (z * h * c) / v, 2 * r, 2 * r, 14);
    ctx.fillStyle = paint;
    ctx.fill();
  };
  const wall = gradient(
    [-120, 100],
    [95, -100],
    dark
      ? ["#161c25", "#293241", "#080d14", "#303847", "#131721"]
      : ["#ccd0da", "#9fa5b1", "#e7e9ef", "#9da2af", "#bcc2cc"],
  );
  for (let z = 4; z < 16; z++)
    face(
      z,
      109 - Math.abs(16 - z) * 0.18,
      z === 15 ? (dark ? "#090d15" : "#959baa") : wall,
    );
  // The carrier, lifted die and cover share the pin camera.
  if (open > 0) {
    face(16, 106, "#112c48");
    face(17, 99, "#b48346");
    face(18, 97, "#07182e");
    ctx.save();
    const die = 19 + open * 48;
    const local = (z: number) => [(-z * h * s) / v, (-z * h * c) / v] as Point;
    for (let i = 0; i < 4; i++)
      for (const along of pins) {
        const at = (r: number, d: number, z: number): Point => {
          const [a, b] = edge(i, r, d),
            [u, v] = local(z);
          return [a + u, b + v];
        };
        const p = at(101, along, 19),
          q = at(55, along * 0.52, die + 4);
        ctx.fillStyle = "#ffd494";
        ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6);
        ctx.beginPath();
        ctx.moveTo(...p);
        ctx.quadraticCurveTo(...at(82, along * 0.76, die + 32 * open), ...q);
        ctx.strokeStyle = gradient(p, q, ["#ba7537", "#fff6bb", "#ffae46"]);
        ctx.lineWidth = 1.55;
        ctx.stroke();
      }
    face(die - 3, 57, "#146798");
    face(die, 56, "#a3ffff");
    face(die + 1, 54, "#071936");
    ctx.translate(...local(die + 2));
    for (let i = 0; i < 4; i++) {
      for (let n = -46; n <= 46; n += 6) {
        ctx.fillStyle = "#ffce78";
        ctx.fillRect(n, -53, 3, 6);
        ctx.fillStyle = "#49dfff";
        ctx.fillRect(n, -45, 2, 4);
      }
      ctx.rotate(Math.PI / 2);
    }
    ctx.strokeStyle = "#409de0";
    ctx.lineWidth = 1;
    ctx.strokeRect(-39, -39, 78, 78);
    ctx.restore();
    ctx.translate(...local(open * 122));
    ctx.globalAlpha = (1 - open * 0.82) ** 2;
  }
  for (let z = 16; z < 28; z++) face(z, 109 - Math.abs(16 - z) * 0.18, wall);
  ctx.globalAlpha = 1 - open * 0.78;
  face(28, 106, dark ? "#556273" : "#fefeff");
  face(
    29,
    104,
    gradient(
      [-128 + x * 32, -136],
      [100, 120 + y * 30],
      dark
        ? ["#0b1019", "#303845", "#171c28", "#0b0e16"]
        : ["#d5d9e2", "#fcfdff", "#e7eaf1", "#c5cbd6"],
    ),
  );
  const sx = (-29 * h * s) / v,
    sy = (-29 * h * c) / v;
  const gleam = ctx.createRadialGradient(
    sx - 48 + x * 70,
    sy - 54 + y * 70,
    0,
    sx - 48 + x * 70,
    sy - 54 + y * 70,
    168,
  );
  gleam.addColorStop(0, dark ? "#9bb9ff22" : "#ffffffa8");
  gleam.addColorStop(1, "#ffffff00");
  face(29, 103, gleam);
  if (seat > 0 && seat < 1) {
    // Sweep in chip coordinates so light follows the projected lid.
    const sweep = sx + seat * 290 - 145;
    const beam = ctx.createLinearGradient(sweep - 46, sy, sweep + 46, sy);
    beam.addColorStop(0, "#1ae4ba00");
    beam.addColorStop(0.46, "#40ffd957");
    beam.addColorStop(0.5, "#cbfff9f0");
    beam.addColorStop(0.535, "#49ffe95a");
    beam.addColorStop(1, "#64f8da00");
    ctx.save();
    ctx.globalAlpha *= 0.55 * Math.sin(Math.PI * seat);
    face(29, 103, beam);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(sx - 83, sy - 83, 5, 0, Math.PI * 2);
  ctx.fillStyle = gradient(
    [sx - 83, sy - 88],
    [sx - 83, sy - 78],
    dark ? ["#020509", "#485267"] : ["#9fa7b6", "#fff"],
  );
  ctx.fill();
  if (open > 0) {
    ctx.globalAlpha = open * 0.88;
    ctx.strokeStyle = "#82edff";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(sx - 104, sy - 104, 208, 208, 14);
    ctx.stroke();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = "#55adff";
    ctx.strokeRect(sx - 91, sy - 91, 182, 182);
  }
  ctx.restore();
  mark.style.width = 25 - open * 10 + "%";
  mark.style.transform =
    "translate(-50%,-50%) matrix(" +
    [c, s * v, -s, c * v, 0, 0].join(",") +
    ")";
  mark.style.top = (181 + drop + 44 * open - (29 + 40 * open) * h) / 3.4 + "%";
  return contacts;
}
