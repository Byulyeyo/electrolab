# ElectroLab · 我的电子实验室

买元件之前，先查手里还有多少、放在哪个抽屉、上次花了多少钱。ElectroLab 把元器件库存、出入库流水和采购清单放在同一个中文网页里，电脑和手机都可以用。

[**在线体验虚拟库存**](https://byulyeyo.github.io/electrolab/) · [快速开始](#快速开始) · [从空库存开始](#从空库存开始) · [功能与截图](#功能与截图) · [部署教程](#部署教程) · [备份与迁移](#备份与迁移) · [变更记录](CHANGELOG.md)

![工作台展示库存数量、采购金额、元件分类、最近出入库和库存不足提醒](docs/images/dashboard.png)

> [!IMPORTANT]
> **公开演示**使用虚拟元件和采购流水，所有操作仅在当前页面生效，刷新即重置。演示不访问个人库存，也不支持导入备份。下方截图均来自虚拟演示。
>
> **本地版**（默认构建）在浏览器 IndexedDB 保存数据，不自动同步。**私有云版**需单独部署到启用登录和 D1 的个人站点。云端库存与公开演示相互独立。

## 快速开始

准备好 [Node.js](https://nodejs.org/) 和 [Git](https://git-scm.com/)。建议使用 Node.js 24，测试脚本需要 Node.js 22.18+ 或 24+。

```bash
git clone https://github.com/Byulyeyo/electrolab.git
cd electrolab
npm ci
npm run dev
```

打开终端打印的 **Local** 地址，通常是 `http://localhost:5173/`。默认启动个人版。要在本地体验虚拟库存，请改用 `npm run dev:demo`。按 `Ctrl + K`（macOS 用 `⌘ + K`），输入 `100nF 0603` 查看演示中的品牌、位置和采购单价。用 `Ctrl + C` 停止服务。

### 从空库存开始

使用 `npm run dev` 或 `npm run build` 即可运行个人版，首次使用无需修改源码。已有库存请固定使用同一个地址和浏览器，或在「数据管理」中从 JSON 备份恢复。恢复会覆盖目标端，请先备份。

在「系统设置」修改显示名称，在「存放位置」创建 `元件柜 A / A01`，再点「添加元器件」填写型号、分类、数量和位置。电阻、电容请尽量填全下面的分组参数。

## 功能与截图

### 查库存，按规格或型号浏览

![库存规格管理页面，展示元件值、封装、误差、品牌明细和分位置数量](docs/images/inventory.png)

| 管理方式 | 适用元件 | 如何查看 |
| --- | --- | --- |
| 规格管理 | 电阻、电容、电感 | 直接看元件值、封装、误差和总库存。点「品牌与采购」查看每个品牌的型号、数量、位置、单价和采购记录。 |
| 型号管理 | MOSFET、MCU、运放、传感器等 | 按具体型号查看封装、参数、立创编号、图片及数据手册链接。 |
| 全部 | 所有分类 | 切换表格或卡片，按品牌、封装、分类、位置、标签和库存状态筛选。 |

搜索支持多词组合和常见单位换算，例如 `100nF` 与 `0.1μF`、`4K7` 与 `4.7kΩ`、`220uH` 与 `220μH`。新增元件或计划采购时，系统会提示相同型号和相似参数。

**什么时候会合并显示？** 同类元件先比较元件值、封装和误差。电阻还比较功率与已填工艺，电容比较耐压与已填介质，电感还需要额定电流、饱和电流和直流电阻。缺少关键参数时会单列。汇总仅用于查库存，能否替代还需核对具体电路要求。

### 手机上查货、核对品牌和补货

| 搜索 100 nF | 查看两个品牌 | 深色模式下的采购清单 |
| :---: | :---: | :---: |
| ![按容值检索不同封装的电容](docs/images/search.png) | ![两个品牌各有 50 件和 300 件，合计 350 件](docs/images/brands.png) | ![根据需求和现有库存计算建议采购量](docs/images/orders.png) |

- **跨品牌汇总**：图中的 0603 电容共 350 件，分放在元件柜和贴片元件盒。点击「添加同规格品牌」可沿用规格录入新型号。筛选品牌后，只汇总匹配的记录。
- **出入库**：选择实际品牌和位置，登记采购入库、项目领用、损坏报废或剩余退库。盘点和手动调整填写该位置调整后的数量。流水记录变动前后库存、时间、项目和备注。
- **采购清单**：例如项目需要 30 个 IRFZ44N，选中的库存记录有 6 个，页面建议采购 24 个。确认实际购买量，收货后点击「收货入库」。清单按选中的单条记录计算，不预占库存。
- **工作台**：库存不高于最低库存时提醒补货。累计采购金额来自采购入库流水，当前估值按每条库存的最新单价计算。删除元件会保留历史流水。

## 部署教程

项目使用 React、TypeScript 和 Vite，构建后只需托管 `dist/` 中的静态文件。无需配置 API 密钥。请使用 HTTPS 或本机 localhost，直接双击 HTML 文件无法正常运行。

### 方式一：手动发布到 Netlify

适合想先部署一份、偶尔更新的用户。在项目根目录执行以下命令。

```bash
npm test
npm run build
npx vite preview
```

1. 访问终端输出的预览地址，确认页面能打开、初始库存符合预期，然后按 `Ctrl + C`。
2. 登录 [Netlify Drop](https://app.netlify.com/drop)，把包含 `index.html` 和 `assets/` 的 **dist 文件夹**拖入上传区域。
3. 打开生成的 HTTPS 地址。以后更新时重新构建，在原站点的 **Deploys** 页面上传新的 `dist/`，保留原网址。

参阅 [Netlify 手动部署说明](https://docs.netlify.com/deploy/create-deploys/)。

### 方式二：GitHub Pages 自动部署虚拟演示

适合希望每次推送到自己的 `main` 分支后自动更新网页的用户。

1. Fork 本仓库，在自己的仓库中完成需要的初始化配置。
2. 打开 **Settings → Pages → Build and deployment**，将 **Source** 设为 **GitHub Actions**。
3. 打开 **Actions**，按需在自己的 Fork 启用工作流，选择 [Deploy ElectroLab to GitHub Pages](.github/workflows/pages.yml)，点击 **Run workflow**。之后推送到 `main` 也会自动运行。
4. 在 **Actions** 中查看 **Deploy ElectroLab to GitHub Pages**。构建和部署完成后，从部署记录打开站点。项目站点地址通常是 `https://用户名.github.io/electrolab/`。

工作流用 `npm run build:demo` 生成演示版，读取 Pages 的站点路径并传给 Vite。若页面空白、资源返回 404，请检查工作流是否上传了 `dist/`，以及构建路径是否与仓库名一致。可在本机模拟项目子路径。

```bash
npm run build:demo -- --base=/electrolab/
npx vite preview --base=/electrolab/
```

参考 [Vite 静态部署指南](https://vite.dev/guide/static-deploy.html#github-pages) 和 [GitHub Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)。

## 私有云同步

手机和电脑用同一账号打开同一个私有站点。首次使用请先打开原来记录库存的浏览器。云端为空或仅有初始备份时，旧库存自动迁移；云端已有独立修改时，请分别备份并选择版本。原来的 IndexedDB 数据保留在本机，不再持续更新。

页面在前台每 12 秒检查一次更新，回到页面也会检查。编辑弹窗打开时暂停刷新。保存需要联网，看到“已保存到云端”后再切换设备。如果出现版本冲突，请先记下未保存内容，关闭弹窗同步后再编辑。单次完整库存上限为 12 MB，较大的元件图片建议使用链接。云端保留最近三个版本，重要操作前仍建议下载 JSON 备份。

部署维护者需使用独立的所有者私有 Sites 工作目录，启用 D1 绑定 `DB` 并应用 [SQL 迁移](drizzle/0000_inventory.sql)，使用 `npm run build:cloud` 生成 Worker。该模式依赖 Sites 网关验证的用户身份，不能在直接信任客户端身份头的公开服务器上运行。不要把库存、备份、站点配置或凭据提交到 GitHub。GitHub Pages 继续使用 `build:demo`。

## 备份与迁移

| 目标 | 在「数据管理」中操作 |
| --- | --- |
| 换电脑、换浏览器、从本地迁移到线上 | 在原地址下载 JSON 备份，在新地址选择该文件，核对预览后点击「覆盖恢复」。请先备份目标端已有数据。 |
| 批量录入 | 先导出 Excel 或 CSV 作为模板，保留中文表头。至少需要「型号」列。导入预览时可跳过疑似重复项。 |
| 核对库存 | 导出表格查看各品牌原始明细。「位置明细」优先于「数量」列，表格导入记为库存调整，不会补写历史采购金额。 |

> [!TIP]
> 打开网页发现库存不同，先核对浏览器配置、域名、协议和端口。本地开发、生产预览和正式站点各用独立存储。不要把自己的合同、库存备份或私人采购数据提交到公开仓库。

## 开发与维护

- [src/model.ts](src/model.ts) 和 [src/groups.ts](src/groups.ts) 负责库存、流水、单位匹配与规格汇总。
- [src/data.tsx](src/data.tsx) 读写 IndexedDB，处理文件导入导出。虚拟库存由 [src/model.ts](src/model.ts) 的 `seed(true)` 生成。
- [src/home.tsx](src/home.tsx)、[src/pages.tsx](src/pages.tsx) 和 [src/forms.tsx](src/forms.tsx) 分别实现工作台、业务页面和表单。
- 修改后运行 `npm test` 和 `npm run build`。提交问题时请附浏览器版本、复现步骤和脱敏截图，见 [Issues](https://github.com/Byulyeyo/electrolab/issues)。
