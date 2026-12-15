import {
  readFileSync,
  existsSync,
  readdirSync,
  mkdirSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { build } from "vite";
const manifest = ".openai/hosting.json";
if (!existsSync(manifest) || JSON.parse(readFileSync(manifest)).d1 !== "DB")
  throw Error("需要独立私有站点的 D1 配置");
await build({
  mode: "cloud",
  build: { outDir: "dist/client", emptyOutDir: true },
});
// Keep the optional logo in the private checkout. The worker serves text assets.
const htmlPath = "dist/client/index.html";
const logoPath = "branding/logo.png";
if (existsSync(logoPath)) {
  const logo = readFileSync(logoPath).toString("base64");
  const html = readFileSync(htmlPath, "utf8").replace(
    'href="data:,"',
    'type="image/png" href="data:image/png;base64,' + logo + '"',
  );
  writeFileSync(htmlPath, html);
}
const namePath = "branding/name.txt";
if (existsSync(namePath)) {
  const name = readFileSync(namePath, "utf8").trim();
  if (!name || /[\\/:*?"<>|\x00-\x1f]/.test(name))
    throw Error("请检查站点名称，名称也将用作导出文件名");
  const html = readFileSync(htmlPath, "utf8").replace(
    /<title>.*?<\/title>/,
    () => "<title data-brand>" + name.replaceAll("&", "&amp;") + "</title>",
  );
  writeFileSync(htmlPath, html);
}
const assets = {};
for (const path of [
  "index.html",
  ...readdirSync("dist/client/assets").map((n) => "assets/" + n),
]) {
  if (path.endsWith(".webp")) {
    assets["/" + path] = [
      readFileSync("dist/client/" + path, "base64"),
      "image/webp",
    ];
    continue;
  }
  assets["/" + path] = [
    readFileSync("dist/client/" + path, "utf8"),
    path.endsWith(".js")
      ? "application/javascript"
      : path.endsWith(".css")
        ? "text/css"
        : "text/html",
  ];
}
const digest = existsSync(".initial-sha256")
  ? readFileSync(".initial-sha256", "utf8").trim()
  : "";
const code = readFileSync("cloud/api.mjs", "utf8").replace(
  "export async function inventory",
  "async function inventory",
);
// Optional private data stays in the worker, outside all public client assets.
const batchPath = existsSync("private-portfolio.json")
  ? "private-portfolio.json"
  : "private-favorites.json";
const batch = existsSync(batchPath)
  ? JSON.parse(readFileSync(batchPath, "utf8"))
  : null;
const worker =
  code +
  "\nconst assets=" +
  JSON.stringify(assets) +
  ";\nconst initialDigest=" +
  JSON.stringify(digest) +
  ";\nconst batch=" +
  JSON.stringify(batch) +
  ";\n" +
  `
export default {async fetch(req,env){
 const path=new URL(req.url).pathname
 if(path.startsWith('/api/')){
  try{return await inventory(req,env.DB,initialDigest,batch)}
  catch{return reply({error:'云端暂不可用，请稍后重试'},503)}
 }
 const file=assets[path==='/'?'/index.html':path]
 if(!file)return new Response('Not found',{status:404})
 if(file[1]==="image/webp")return new Response(Uint8Array.from(atob(file[0]),c=>c.charCodeAt(0)),{headers:{"Content-Type":file[1],"Cache-Control":"private, max-age=86400"}})
 return new Response(file[0],{headers:{'Content-Type':file[1]+'; charset=utf-8','Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'}})
}}
`;
mkdirSync("dist/server", { recursive: true });
mkdirSync("dist/.openai", { recursive: true });
writeFileSync("dist/server/index.js", worker);
copyFileSync(manifest, "dist/.openai/hosting.json");
