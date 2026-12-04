# DeepRead

DeepRead 是一款本地优先的 Windows 桌面英文阅读应用，适合外刊、技术文章和论文研读。英文原文居中排版，术语释义和智能批注在对应内容旁出现。

## 下载与安装

1. 打开 [GitHub Releases](https://github.com/muyufly/DeepRead/releases/latest)，在 **Assets** 中下载 `DeepRead-Setup-0.4.6.exe`（Windows 10/11 x64）。
2. 运行安装程序，从开始菜单打开 **DeepRead**。安装包未签名，可以用发布页提供的 SHA-256 校验下载文件。
3. 在书架打开内置的 *A Short Guide to Self-Attention* 开始阅读。需要生成新的术语释义、带读或测验时，请先[配置 AI](#配置-ai)。

[项目演示视频（MP4）](https://github.com/muyufly/DeepRead/releases/download/v0.4.6/DeepRead-Demo-zh-CN.mp4) 展示了导入、分模式带读、划词收藏、生词测验，以及题组保存和离线重测。

## 核心功能

- **书架** · 导入 arXiv 摘要页或 HTML 链接、本地 PDF、Markdown、TXT 和粘贴文本。arXiv 有 HTML 时优先离线保存正文和插图，同时在后台保留同版本 PDF 原件。书架支持搜索、分类、继续阅读、CEFR 语言难度、1–5 级知识难度和阅读打卡。
- **阅读器** · 流式正文保留公式、表格与图片，字号和行距可调。PDF 保留原页，带文本层的页面支持划选。保留了 PDF 原件的 arXiv 文章可在正文与原版之间切换。
- **术语与就地批注** · 划选术语可查看常用中文译名、原句中的含义和简短英文释义。批注在文本、公式、表格或图片旁展开，并保存到本地。
- **生词本** · 保存术语、释义、原句及原文位置，按掌握程度筛选和复习。可从当前列表取最多 5 个词条生成语境单选题。
- **理解检验与题组** · 可针对整篇文章或正在解读的内容出题，出题前可调整题数和难度。在侧栏按文章回顾答案、搜索章节、筛选难度、按日期排序或离线重测。[复习已保存的题组](#复习已保存的题组)

### 三种阅读模式

| 模式 | 适合什么场景 |
| --- | --- |
| 纯净 | 连续阅读英文原文，遇到生词时可右键主动查义。 |
| 辅助 | 划选即查义或翻译。HTML 或 Markdown 文章有摘要标题时，可展开中文概括和理解要点。 |
| 深度 | 在辅助模式的基础上展开已有批注，按节带读引言、方法和结果等章节，还可追问和发起理解检验。 |

阅读模式按文章保存。已下载的材料、批注和题组可离线打开。

## 应用截图

| 书架 | 阅读器 |
| --- | --- |
| ![DeepRead 书架](doc/screenshots/library.png) | ![DeepRead 阅读器](doc/screenshots/reader.png) |

阅读器沿用第二轮概念图的纸白单栏、文字工具栏和内联批注样式。[视觉决策与概念图](doc/ui-concepts/README.md)

## 从源码运行

使用 Windows 10/11 x64、Node.js 22.13+ 或 24，以及随 Node 安装的 npm。首次启动会下载 Electron。以下命令在仓库根目录执行。

```powershell
npm ci
npm run dev
```

生产构建及本地预览如下。

```powershell
npm run build
npm start
```

Windows NSIS 安装包使用 `npm run package:win` 生成，输出位于 `dist/`。首次打包需要下载构建工具。当前构建未配置代码签名。

## 配置 AI

1. 在书架打开 **设置**，填写服务商的 **API Base URL** 和 **模型**。服务商要求鉴权时填写 **API Key**。Base URL 通常以 `/v1` 结尾，应用会自动追加 `/chat/completions`。
2. 选择「仅在阅读时主动使用」或「导入时自动分析」。选用图像模型时开启「启用模型的视觉输入」。
3. 点击「测试连接」，成功后保存。AI 模式开启时，触发具体功能所需的原文、选区或图片会发送至该服务。

内置文章可直接阅读。在线导入和发起新解释需要网络，除非使用本机模型服务来生成解释。已保存的文章、插图、PDF 和批注可以离线打开。个人数据位于 Electron 的 `userData` 目录，Windows 上通常为 `%APPDATA%\DeepRead`。配置密钥由 Electron safeStorage 加密，Renderer 只读取密钥是否已保存。

## 复习已保存的题组

1. 在阅读器打开「理解检验」，选择题数和难度，点击「生成题目」。生成后点击「保存题组」，题组才会出现在侧栏的「题组」页。
2. 在「题组」页搜索文章标题或章节名称，也可以按难度筛选。每篇文章内的题组按生成日期排序，文章分组的顺序也会随筛选结果变化。选「最新优先」时，文章分组按各组符合条件的最新一套题排序。选「最早优先」时，则按各组符合条件的最早一套题排序。
3. 展开题组可查看答案和解析，点击「重测」可以离线重新作答。点击「返回原文」后，从阅读器返回题组页时会保留原有的搜索、难度和排序设置。需要整理时，可以确认删除单个题组。

## 技术栈

Electron、electron-vite、React、TypeScript、Tailwind CSS、shadcn/ui、PDF.js、react-markdown、remark-gfm、remark-math、rehype-katex 和 electron-builder。Main 进程管理导入与本地 JSON 数据，Preload 提供与业务对应的 IPC 接口。

## 第三方资源及许可证

| 资源 | 来源与许可证 |
| --- | --- |
| 内置文章 *A Short Guide to Self-Attention* 及流程图 | DeepRead 原创内容，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| 内置文章参考文献 | [Attention Is All You Need](https://arxiv.org/abs/1706.03762)、[Longformer](https://arxiv.org/abs/2004.05150)、[FlashAttention](https://arxiv.org/abs/2205.14135)。文献仅作为参考来源，仓库配套资源使用原创图文。 |
| PDF.js | [Mozilla PDF.js · Apache-2.0](https://github.com/mozilla/pdf.js/blob/master/LICENSE) |
| 数学公式与字体 | [KaTeX · MIT](https://github.com/KaTeX/KaTeX/blob/main/LICENSE)，[字体 · SIL OFL 1.1](https://github.com/KaTeX/KaTeX/issues/339) |
| 图标与界面组件 | [Lucide · ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE)，[shadcn/ui · MIT](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md)，[Radix Primitives · MIT](https://github.com/radix-ui/primitives/blob/main/LICENSE) |

Node 依赖锁定于 `package-lock.json`，各依赖的许可证随 npm 软件包提供。通过 arXiv 导入的文章适用原作者声明的许可。

## AI 工具使用说明

Codex 参与仓库初始化、代码实现、测试和文档编写。ImageGen 用于早期界面概念图和应用图标候选。产品范围和视觉方向来自用户确认的需求与评审意见，最终界面以 React、CSS 和真实应用功能实现。内置英文阅读指南由 Codex 辅助撰写，参考文献列在文末。

[产品需求文档](doc/product_doc.md)
