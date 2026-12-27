<h1 align="center">
  <img src="./web/public/xiaoba/logo.svg" alt="API to Agent" width="360">
</h1>

<p align="center"><strong>从一次模型 API 调用开始，逐步构建一个 Agent。</strong></p>

<p align="center">
  <a href="https://agent.xiaoba.blog/">在线课程</a> ·
  <a href="docs/design/course-design.md">课程设计</a> ·
  <a href="code/README.md">逐章源码</a> ·
  <a href="#开发与贡献">开发与贡献</a>
</p>

<p align="center">
  <a href="https://github.com/ikunycj/api-to-agent/actions/workflows/build.yml"><img src="https://github.com/ikunycj/api-to-agent/actions/workflows/build.yml/badge.svg?branch=main" alt="Build course site"></a>
  <img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white" alt="Node.js 22 or newer">
  <a href="https://vuejs.org/"><img src="https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=fff" alt="Vue 3"></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=fff" alt="TypeScript 5"></a>
</p>

## 项目简介

**API to Agent** 是一套通过动手实践逐步构建 AI Agent 的课程。学习从一次 HTTP 模型 API 请求开始，逐步加入多轮对话、工具调用、Agent Loop、状态管理和插件扩展，最终完成一个可在终端运行、带有明确操作范围和验收步骤的 Agent。

全程使用同一个任务：克隆仓库、阅读 `README.md`、生成项目简介、写入 `docs/describe.md`，最后读回并核对。每个阶段都能看到哪些操作仍由人完成，哪些已经交给模型或程序。

课程网站提供 32 章导航、互动实验、随堂题和验收清单。逐章 TypeScript 源码保留每次能力变化，既能单章阅读，也能运行完整 CLI 路线。

## 课程体验

- **逐步构建**：从原始请求和响应出发，逐章实现 Agent Core，再学习可组合的插件结构。
- **同一任务贯穿**：用 README 项目简介任务观察模型交互、工具执行、写入审批和最终验收如何变化。
- **交互式学习**：课程站点包含章节导航、浏览器实验、随堂题、自查清单和本地学习进度。
- **可运行源码**：`code/agent01` 到 `code/agent32` 展示累计实现。离线演示可在不配置 API Key 的情况下运行。
- **明确操作边界**：完整示例只开放指定仓库的克隆、README 读取和 `docs/describe.md` 写入，不提供任意 shell 工具。

在线课程：[agent.xiaoba.blog](https://agent.xiaoba.blog/)。首页可以从第一章开始，也可以打开目录直接选择章节。Agent Loop 演示可以逐步查看代码与消息；第 12 章实验可以对照允许和拒绝文件读取的结果。学习路线中的小八角色链接到目录分组，目录也支持按基础篇、进阶篇和互动实验筛选。

## 课程路线

从第一章到最后一章，你会用四种方式完成同一个任务。克隆本项目，阅读 `README.md`，把项目简介写入克隆目录下的 `docs/describe.md`。你会先手写一版，再让 AI 帮忙起草，接着逐步确认程序的操作，最后让自己写的 Agent 独立完成。

| 章节 | 学习阶段 | 主要变化 |
| --- | --- | --- |
| 01 | 手写项目简介 | 用 Git 克隆仓库，阅读 README，写下第一版简介，留作对照 |
| 02–08 | 让 AI 帮忙读 README | 把原文放进 HTTP 请求，观察简介的生成、流式响应和解析 |
| 09–11 | 亲手充当工具 | 按模型的请求回传 README 原文，核对并保存第二版简介 |
| 12–18 | Pi 风格 Agent Core | 让本地程序接管读取、回传和执行循环，再接入仓库克隆工具 |
| 19–24 | DSH 插件与写入审批 | 拆分模型、工具和会话服务，预览并批准写入第三版简介 |
| 25–32 | 独立生成与交付 | 让 Agent 自主克隆、阅读、生成并保存简介，读回文件后对照原文验收 |

完整章节安排和最终验收目标见[课程设计](docs/design/course-design.md)与[用户需求](docs/design/user-requirements.md)。

## 仓库结构

```text
.
├── web/                 # Vue 3 + VitePress 课程网站与互动实验
├── code/
│   ├── agent01/         # 逐章累积的 Agent 实现
│   ├── ...
│   └── agent32/
├── examples/            # 可独立运行的章节示例
├── docs/design/         # 课程设计、用户需求与品牌草案
└── .github/workflows/   # GitHub Actions 构建检查
```

浏览器实验以模拟流程为主，不会直接克隆仓库或读写学习者的本机文件。第 02 章可以连接学习者主动配置的免密本机 Chat Completions 兼容服务。终端 CLI 可使用环境变量配置的模型服务，完成仓库克隆、README 读取、简介写入和读回验收。

## 快速开始

需要 Node.js 22 或更新版本。克隆项目并启动课程网站：

```bash
git clone https://github.com/ikunycj/api-to-agent.git
cd api-to-agent
npm ci
npm run dev
```

打开终端显示的本地地址。检查 TypeScript 并生成静态站点：

```bash
npm run typecheck
npm run build
```

静态站点输出到 `web/.vitepress/dist/`。本地预览构建结果可以运行 `npm run preview`。网站使用 Vue 3、TypeScript、VitePress、Tailwind CSS 和 Element Plus。

## 运行终端示例

从项目根目录运行。离线演示使用固定报文，不需要 API 密钥，也不会连接外部模型：

```bash
node examples/ch08-json/main.mjs --demo
node examples/ch12-agent-loop/main.mjs --demo
```

| 示例 | 做什么 | 运行方式 |
| --- | --- | --- |
| [第 02 章：第一条 HTTP 请求](examples/ch02-http-request/README.md) | 用 `curl` 查看请求和响应 | 真实请求需要 curl 8.3+ 及服务配置 |
| [第 08 章：解析项目简介](examples/ch08-json/README.md) | 从响应中提取简介和原文依据，检查字段 | `node examples/ch08-json/main.mjs --demo` |
| [第 12 章：接管文件读取](examples/ch12-agent-loop/README.md) | 手动授权后读取允许的项目文档，并回传工具结果 | `node examples/ch12-agent-loop/main.mjs --demo` |

第 08、12 章的程序需要 Node.js 22+，无需安装额外依赖。运行相关测试：

```bash
node --test examples/ch08-json/client.test.mjs examples/ch12-agent-loop/loop.test.mjs
```

## 运行逐章 Agent 源码

`code/agent01` 至 `code/agent32` 是逐章累积的 TypeScript 模块。查看每章源码与课程路线：[code/README.md](code/README.md)。运行离线演示或完整 CLI：

```bash
npm run agent:chapter -- 12
npm run agent:chapter -- 25
npm run agent:chapter -- 32 --demo
```

离线演示不连接模型服务。第 32 章会使用临时 Git 仓库真实执行克隆、读取、写入与读回，模型交互由固定脚本模拟。要运行真实模型，在终端设置 `OPENAI_BASE_URL`、`OPENAI_API_KEY` 与 `OPENAI_MODEL`，然后执行：

```bash
npm run agent:chapter -- 32 --repo https://github.com/ikunycj/api-to-agent.git --dest ./agent-output
```

交互终端会请求一次任务授权。非交互终端可加 `--yes`，表示你已审阅并接受本次授权范围。Agent 只能克隆指定仓库、读取根目录的 `README.md`、写入该仓库的 `docs/describe.md` 并读回核对。没有任意 shell 工具。README 全文会发送给所配置的模型服务，可能产生费用。默认执行记录保存在被 Git 忽略的 `agent-runs/` 目录。

## 真实模型请求与数据边界

真实请求需要你自己选择并信任 Chat Completions 兼容服务，在终端配置 `OPENAI_BASE_URL`、`OPENAI_MODEL` 和 `OPENAI_API_KEY`。示例从环境变量读取密钥，避免把它写进脚本或提交记录。模型服务可能对请求计费。

第 02 章网页实验只支持免密本机服务，服务还需要允许当前网页来源跨域访问。终端示例的真实模式会向配置的服务发送请求。第 12 章会在你逐次确认后读取 `README.md` 或 `docs/design/course-design.md`，并把获批文件的全文放进后续请求。请先检查文件内容与目标服务地址。

## 开发与贡献

欢迎通过 GitHub [Issues](https://github.com/ikunycj/api-to-agent/issues) 报告课程问题、示例错误或改进建议，也欢迎提交 Pull Request。

提交改动前，按影响范围运行检查：

```bash
npm run typecheck
npm run build
npm run agent:test
```

课程路线变更请同步检查[课程设计](docs/design/course-design.md)和[用户需求](docs/design/user-requirements.md)。示例行为变更请运行相关测试，并在 PR 中说明验证命令和结果。

## 许可证

仓库目前没有 `LICENSE` 文件，因此代码和课程内容的再使用、修改与分发条款尚未声明。
