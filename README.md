# DeepRead

DeepRead 是面向大学生、科研初学者和开发者的本地优先英文阅读桌面应用，首个版本优先支持 Windows。原文是阅读主体，语境释义和批注在对应内容附近展开。

## MVP 功能范围

- **个人书架**管理 arXiv 论文、本地 PDF、Markdown 和粘贴文本，展示语言与知识难度、阅读进度及打卡记录。
- **阅读器**提供纯净、辅助和深度三种模式，支持划选词句、收藏术语，以及就地查看文本、公式、表格和图片批注。
- **生词本**保留语境、原句和掌握程度，并支持返回来源位置。

## 技术栈

Electron、electron-vite、React、TypeScript、Tailwind CSS 和 shadcn/ui。应用数据保存为本地 JSON 文件，桌面安装包使用 electron-builder 构建。AI 请求由 Electron Main 进程发送至用户配置的 OpenAI-compatible API。

## 当前进度

仓库处于初始化阶段。Windows 运行环境、依赖安装与启动步骤将在可运行的桌面框架提交时补充。功能范围、验收要求和提交约定见[产品需求文档](doc/product_doc.md)。

## 界面概念图

阅读器概念图使用同一篇示例文章，便于比较正文布局与批注样式。第二轮展示精简版在批注收起和展开时的样子。图稿及设计记录见[阅读器界面概念](doc/ui-concepts/README.md)。

## AI 配置与资源来源

按产品约定，应用将通过设置弹窗配置 API Base URL、API Key 和模型。已导入的内容可离线阅读，在线导入与新的 AI 解释需要网络。

内置示例将使用开放许可文章。文章及其他第三方资源的来源与许可证随资源登记。

## AI 工具使用说明

本阶段使用 Codex 初始化仓库，使用 ImageGen 生成阅读器界面概念图。生成提示词、设计依据及待确认事项见[设计记录](doc/ui-concepts/README.md)。
