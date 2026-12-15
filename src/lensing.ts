// R/G encode the inverse lens equation. The alpha channel masks the warped
// pixels so the rest of the page uses the original, unfiltered type.
let mapUrl: string;
function displacement() {
  if (mapUrl) return mapUrl;
  const canvas = document.createElement("canvas");
  const n = 512;
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(n, n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * 10) / n - 5,
        y = ((j + 0.5) * 10) / n - 5;
      const r = Math.hypot(x, y);
      const k = Math.min(1, Math.max(0, (5 - r) / 2.6));
      const falloff = k * k * (3 - 2 * k);
      const lens = (2.03 * falloff) / Math.max(0.99, r * r);
      const spin = (0.18 * falloff) / Math.max(1, r * r * r);
      const at = 4 * (j * n + i);
      image.data[at] = 128 - 60 * (x * lens - y * spin);
      image.data[at + 1] = 128 - 60 * (y * lens + x * spin);
      image.data[at + 3] = 255 * Math.min(1, Math.max(0, (4.98 - r) * 3));
    }
  ctx.putImageData(image, 0, 0);
  return (mapUrl = canvas.toDataURL());
}

export function pageLens(canvas: HTMLCanvasElement) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "position:fixed;width:0;height:0;pointer-events:none";
  const layers = Array.from(
    canvas.parentElement.querySelectorAll<HTMLElement>(
      ":scope > main,:scope > aside",
    ),
  ).map((node, i) => {
    const id = "orbit-bend-" + i;
    const filter = document.createElementNS(svg.namespaceURI, "filter");
    filter.id = id;
    filter.setAttribute("color-interpolation-filters", "sRGB");
    filter.innerHTML = `
 <feImage result="field" preserveAspectRatio="none"/>
 <feDisplacementMap in="SourceGraphic" in2="field" xChannelSelector="R" yChannelSelector="G" result="warped"/>
 <feComposite in="warped" in2="field" operator="in" result="inner"/>
 <feComposite in="SourceGraphic" in2="field" operator="out" result="outer"/>
 <feComposite in="outer" in2="inner" operator="arithmetic" k2="1" k3="1"/>`;
    svg.append(filter);
    const image = filter.children[0],
      warp = filter.children[1];
    const before = node.style.filter;
    return { node, image, warp, id, before };
  });
  let lastX = -1,
    lastY = -1,
    lastRadius = -1;
  function clear() {
    lastRadius = -1;
    for (const { node, before } of layers) node.style.filter = before;
    svg.remove();
  }
  function draw(x: number, y: number, force: number) {
    if (!svg.isConnected) {
      for (const { image } of layers)
        image.setAttribute("href", displacement());
      canvas.parentElement.append(svg);
    }
    const radius = ((canvas.offsetWidth * 65) / 800) * force;
    // Let the browser reuse the filter when the mass has settled.
    if (
      Math.abs(x - lastX) +
        Math.abs(y - lastY) +
        5 * Math.abs(radius - lastRadius) <
      0.15
    )
      return;
    lastX = x;
    lastY = y;
    lastRadius = radius;
    for (const { node, image, warp, id, before } of layers) {
      const rect = node.getBoundingClientRect();
      const u = x - rect.left,
        v = y - rect.top,
        span = 5 * radius;
      if (
        u < -span ||
        u > rect.width + span ||
        v < -span ||
        v > rect.height + span ||
        !rect.width
      ) {
        node.style.filter = before;
        continue;
      }
      image.setAttribute("x", String(u - span));
      image.setAttribute("y", String(v - span));
      image.setAttribute("width", String(2 * span));
      image.setAttribute("height", String(2 * span));
      warp.setAttribute("scale", String((radius * 255) / 60));
      node.style.filter = "url(#" + id + ")";
    }
  }
  return { draw, clear };
}
