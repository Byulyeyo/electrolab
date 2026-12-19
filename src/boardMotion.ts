import {
  useLayoutEffect,
  useRef,
  type PointerEvent,
  type KeyboardEvent,
} from "react";

type Drag = {
  id: number;
  x: number;
  y: number;
  time: number;
  vx: number;
  vy: number;
  degrees: number;
};
export function useBoardMotion(
  flat: boolean,
  zoom: number,
  reset: number,
  quiet: boolean,
) {
  const stack = useRef<HTMLDivElement>(null);
  const orientation = useRef<DOMMatrix>(null);
  const pan = useRef({ x: 0, y: 0 });
  const drag = useRef<Drag>(null);
  const frame = useRef(0);

  function stop() {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    drag.current = null;
  }
  function rotate(dx: number, dy: number) {
    const distance = Math.hypot(dx, dy);
    if (!distance) return;
    // Compose in screen coordinates. The front of the board always travels
    // with the pointer, even after the board has turned through 180 degrees.
    const turn = new DOMMatrix().rotateAxisAngleSelf(-dy, dx, 0, distance);
    orientation.current.preMultiplySelf(turn);
    stack.current.style.transform = orientation.current.toString();
  }
  function move(x: number, y: number) {
    const el = stack.current;
    const limit = (value: number, size: number) =>
      Math.max(-size / 2, Math.min(size / 2, value));
    pan.current = { x: limit(x, el.clientWidth), y: limit(y, el.clientHeight) };
    el.style.translate = pan.current.x + "px " + pan.current.y + "px";
  }
  useLayoutEffect(() => {
    stop();
    orientation.current = flat
      ? new DOMMatrix()
      : new DOMMatrix()
          .rotateAxisAngleSelf(1, 0, 0, 58)
          .rotateAxisAngleSelf(0, 0, 1, -24);
    stack.current.style.transform = orientation.current.toString();
    move(0, 0);
  }, [reset, flat]);
  useLayoutEffect(() => {
    stop();
    if (zoom === 1) move(0, 0);
    else move(pan.current.x, pan.current.y);
  }, [zoom, quiet]);
  useLayoutEffect(() => {
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      stop();
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, []);
  function start(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    stop();
    const size = Math.min(
      e.currentTarget.clientWidth,
      e.currentTarget.clientHeight,
    );
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      time: e.timeStamp,
      vx: 0,
      vy: 0,
      degrees: Math.min(0.5, Math.max(0.25, 155 / size)),
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function track(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!dx && !dy) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (zoom > 1) return move(pan.current.x + dx, pan.current.y + dy);
    rotate(dx * d.degrees, dy * d.degrees);
    const dt = Math.max(1, e.timeStamp - d.time);
    const blend = 1 - Math.exp(-dt / 36);
    d.vx += ((dx * d.degrees) / dt - d.vx) * blend;
    d.vy += ((dy * d.degrees) / dt - d.vy) * blend;
    d.time = e.timeStamp;
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    track(e);
    drag.current = null;
    const pause = Math.max(0, e.timeStamp - d.time);
    if (quiet || zoom > 1 || pause > 90) return;
    // Integrate exponential drag rather than applying a fixed decay per frame.
    // Cap the extra turn at about 30 degrees even after a very fast flick.
    const speed = Math.hypot(d.vx, d.vy);
    if (speed < 0.012) return;
    const k = Math.min(1, 0.21 / speed) * Math.exp(-pause / 48);
    let vx = d.vx * k,
      vy = d.vy * k,
      last = performance.now();
    function coast(now: number) {
      const dt = Math.max(0, now - last);
      last = Math.max(now, last);
      const decay = Math.exp(-dt / 145);
      rotate(vx * 145 * (1 - decay), vy * 145 * (1 - decay));
      vx *= decay;
      vy *= decay;
      frame.current =
        Math.hypot(vx, vy) > 0.001 ? requestAnimationFrame(coast) : 0;
    }
    frame.current = requestAnimationFrame(coast);
  }
  function key(e: KeyboardEvent<HTMLDivElement>) {
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
    if (!dx && !dy) return;
    e.preventDefault();
    stop();
    if (zoom > 1) move(pan.current.x + dx * 32, pan.current.y + dy * 32);
    else rotate(dx * 6, dy * 6);
  }
  function cancel(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) stop();
  }
  return {
    stack,
    handlers: {
      onPointerDown: start,
      onPointerMove: track,
      onPointerUp: release,
      onLostPointerCapture: cancel,
      onPointerCancel: cancel,
      onKeyDown: key,
    },
  };
}
