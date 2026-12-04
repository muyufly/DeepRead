# DeepRead

DeepRead 是一款本地优先的 Windows 桌面英文阅读应用，适合外刊、技术文章和论文研读。英文原文居中排版，术语释义和智能批注在对应内容旁出现。

## 核心功能

- **书架** · 导入 arXiv 摘要页或 HTML 链接、本地 PDF、Markdown、TXT 和粘贴文本。arXiv 有 HTML 时优先离线保存正文和插图，同时在后台保留同版本 PDF 原件。书架支持搜索、分类、继续阅读、CEFR 语言难度、1–5 级知识难度和阅读打卡。
- **阅读器** · 流式正文支持公式、表格、图片和排版设置。PDF 保留原页，带文本层的页面支持划选。辅助和深度模式松手即查义或翻译，纯净模式可普通划选及通过右键主动查义。三种模式按文章保存。
- **就地批注** · 在原文附近展开文本、公式、表格和图片解读。生成结果保存在本地，深度模式展开已有批注。理解检验与追问由读者主动发起。
- **摘要与章节带读** · 在 HTML 和 Markdown 中，辅助模式可展开摘要的概括与理解要点，深度模式可按节带读引言、方法、结果等章节。
- **理解检验** · 在设置页选择默认题数与难度，出题前可调整。生成题组可按文章保存，随后离线重测。
- **生词本** · 收藏原词、常用中文译名和原句，管理掌握程度，点击来源返回当时的位置。可以用当前列表中的最多 5 个词条生成单选测验。
- **题组** · 在侧栏按文章查看、筛选和重测已保存的理解检验，也可以在确认后删除单个题组。[复习已保存的题组](#复习已保存的题组)

## 应用截图

| 书架 | 阅读器 |
| --- | --- |
| ![DeepRead 书架](doc/screenshots/library.png) | ![DeepRead 阅读器](doc/screenshots/reader.png) |

阅读器沿用第二轮概念图的纸白单栏、文字工具栏和内联批注样式。[视觉决策与概念图](doc/ui-concepts/README.md)

## 运行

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
3. 展开题组可查看答案和解析，点击「重测」可以离线重新作答。点击「返回原文」后，从阅读器返回题组页时会保留原有的搜索、难度和排序设置。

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

Codex 参与仓库初始化、代码实现、测试和文档编写。ImageGen 用于早期界面概念图。产品范围和视觉方向来自用户确认的需求与评审意见，最终界面以 React、CSS 和真实应用功能实现。内置英文阅读指南由 Codex 辅助撰写，参考文献列在文末。

[产品需求文档](doc/product_doc.md)
