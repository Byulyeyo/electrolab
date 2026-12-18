// R/G encode the inverse lens equation. The outer edge is feathered in CSS.
let mapUrl: string;
function displacement() {
  if (mapUrl) return mapUrl;
  const canvas = document.createElement("canvas");
  const n = 384;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(n, n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * 6.4) / n - 3.2,
        y = ((j + 0.5) * 6.4) / n - 3.2;
      const r = Math.hypot(x, y);
      const k = Math.min(1, Math.max(0, (3.2 - r) / 1.52));
      const falloff = k * k * (3 - 2 * k);
      const lens = (2.03 * falloff) / Math.max(0.99, r * r);
      const spin = (0.18 * falloff) / Math.max(1, r * r * r);
      const at = 4 * (j * n + i);
      image.data[at] = 127.5 - 60 * (x * lens - y * spin);
      image.data[at + 1] = 127.5 - 60 * (y * lens + x * spin);
      image.data[at + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  return (mapUrl = canvas.toDataURL());
}

export function pageLens(canvas: HTMLCanvasElement) {
  // Only sample the pixels beneath the moving lens. Its displacement field stays
  // in local coordinates, independent of document height, zoom and scroll.
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:fixed;width:0;height:0;pointer-events:none";
  const patch = document.createElement("div");
  patch.className = "gravityPatch";
  patch.setAttribute("aria-hidden", "true");
  let size = 0;
  // Prepare once during the hold delay, before the first animated frame.
  function warm() {
    if (!mapUrl) displacement();
  }
  function prepare() {
    if (svg.isConnected) return;
    size = ((canvas.getBoundingClientRect().width * 65) / 800) * 6.4;
    if (!size) size = Math.min(innerWidth * 0.98, 740) * 0.52;
    svg.innerHTML = `<filter id="orbit-bend" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
 <feImage result="field" href="${displacement()}" preserveAspectRatio="none"/>
 <feGaussianBlur in="SourceGraphic" stdDeviation="0.54" result="sample"/>
 <feDisplacementMap in="sample" in2="field" xChannelSelector="R" yChannelSelector="G" scale="${(size * 255) / 384}"/>
 <feGaussianBlur stdDeviation="0.52"/>
 </filter>`;
    patch.style.width = patch.style.height = size + "px";
    canvas.before(svg, patch);
  }
  function clear() {
    svg.remove();
    patch.remove();
  }
  function draw(x: number, y: number, force: number) {
    prepare();
    patch.style.transform =
      "translate3d(" +
      (x - size / 2) +
      "px," +
      (y - size / 2) +
      "px,0) scale(" +
      force +
      ")";
  }
  return { draw, clear, warm };
}
