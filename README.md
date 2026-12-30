<h1 align="center">
  <img src="./web/public/favicon.svg" alt="" width="40" align="absmiddle">
  API to Agent
</h1>

<p align="center"><strong>从一次模型 API 调用开始，逐步构建一个 Agent。</strong></p>

<p align="center">
  <a href="https://agent.xiaoba.blog/">在线学习</a> ·
  <a href="docs/design/course-catalog.md">32 章完整目录</a> ·
  <a href="code/README.md">逐章源码与练习</a>
</p>

## 项目简介

**API to Agent** 带你用 TypeScript 写一个命令行 Agent。给它一个 Git 仓库地址，确认授权后，它就能克隆仓库、阅读 README、把项目简介写进 `docs/describe.md`，再打开文件核对。

这是一个中文、动手实践的 Agent 学习项目。课程从原始 HTTP 请求开始，先搭建 Agent Loop，再加入权限、记忆和任务协作，最终用 CLI 交付项目简介。

**只用浏览器就能开始，不需要 API Key。** 你可以先看讲解、做模拟实验。想在电脑上运行示例时，再准备 Git 和 Node.js 22 或更新版本。

## 从哪里开始

下表按仓库里的[课程目录](docs/design/course-catalog.md)编排。如果在线课程的章号不同，请按主题查找。想体验与本仓库一致的网页实验，可以[在本机打开课程](#在本机打开课程)。

| 你想先弄懂什么 | 从这章开始 | 动手试一次 |
| --- | --- | --- |
| 一个 Agent 需要哪些能力？ | [01 · 能工智人](#留下你的手写稿) | 先不用 AI，自己写一份简介。记下你读了什么、做了哪些判断、把文件存在哪里。 |
| 模型究竟看到了什么？ | [02 · 大模型 API](examples/ch02-http-request/README.md) | 在请求里找 README 原文，在响应里找模型写出的那句话。 |
| 程序读到文件后，模型就知道内容了吗？ | [10 · Agent Loop](#模型怎样看到文件内容) | 取消「回填工具结果」，观察循环停在哪一步。再勾选它，比较下一轮请求。 |
| 拒绝一次写入会怎样？ | 12 · Permission System | 在网页实验里分别批准和拒绝写入，检查练习文件有没有变化。 |

第一次系统学习，建议从第 01 章开始，保留你的手写稿。到第 32 章，把同一件事交给你写的 Agent，再拿两份简介逐句对照。哪一份说清了项目的用途？哪些说法能在 README 里找到原文？

## 课程路线

| 章节 | 学习阶段 | 你会让 Agent 多做什么 |
| --- | --- | --- |
| 01–08 | API 基础 | 把原文和问题发给模型，接上多轮对话，识别被截断的回复，从结果中提取简介和依据。 |
| 09–18 | 协议桥接与 Agent Core | 把模型提出的动作交给工具执行，让程序检查权限、回传结果，并保留下一步要用的证据。 |
| 19–28 | 运行时控制与任务系统 | 遇到失败时决定重试还是修改请求，把长任务拆开交给多个执行者，接入外部工具。 |
| 29–32 | Agent 交付与综合验收 | 从 README 检索相关段落，追踪每次操作，在终端运行 Agent 并验收它写出的文件。 |

## 当前项目内容

课程网站提供 32 章导航、章节讲解和课后验收清单，学习进度保存在当前浏览器。勾完一章的验收项，首页的「继续学习」会带你进入首个未完成章节。

阅读章节时，点击顶部「课程目录」可以收起或展开侧栏，手机上点击「目录」即可查看。目录会展开当前章节所在的篇目，顶部显示已完成章数。通过验收后，有互动实验的章节会把烧瓶图标变绿，其余章节会把章号变绿。

第 02–12 章有互动实验。网页里的文件操作使用练习数据，不会改动你电脑上的文件。每章都有独立的 [TypeScript 源码](code/README.md)，可以挑一章单独运行。

### 模型怎样看到文件内容

打开第 10 章的互动实验，保持「最大请求轮数」为 2，取消「回填工具结果」，点击「运行到底」。程序成功读到了 README，循环却停在「缺少工具结果，停止请求」。

再勾选「回填工具结果」，点到「准备下一轮消息」。这次 `messages` 里多了一条 `role: "tool"` 的消息，里面正是刚才读到的原文。继续运行，模型就能根据它起草简介。

这就是 Agent Loop 中的一轮。**模型提出要读什么，程序负责读取，再把结果带回下一轮请求。**

## 在自己的电脑上练习

### 留下你的手写稿

在终端进入一个适合存放练习的目录，确保其中还没有 `course-manual`。如果已经克隆了项目，直接在仓库根目录阅读 README 即可。

```bash
git clone https://github.com/ikunycj/api-to-agent.git course-manual
cd course-manual
cat README.md
```

用自己的话写两三句，告诉一位新读者这个项目做什么、从哪里开始、最后能做出什么。把它保存为 `docs/describe.md`，用 `cat docs/describe.md` 读回来，为每句话找一处原文依据。

### 在本机打开课程

在刚才的仓库根目录安装依赖，启动课程网站，打开终端显示的本地地址。

```bash
npm ci
npm run dev
```

### 第 10 章 · 看一次完整的工具调用

另开一个终端，进入同一个仓库根目录。运行第 10 章的离线示例，看看刚才在网页上观察到的消息是怎样组装出来的。

```bash
npm run agent:chapter -- 10
```

在输出里找到 `read_file` 的调用 ID，再找带有同一个 `tool_call_id` 的工具消息。它把哪段原文交给了模型？

### 第 32 章 · 检查文件是否真的写好了

先用一个新的目标目录离线演示。模型回复由脚本模拟，Git 克隆、文件写入和读回都在本机真实执行。

```bash
npm run agent:chapter -- 32 --demo --dest ./course-demo
cat course-demo/docs/describe.md
```

演示使用独立的示例仓库。请对照 `course-demo/README.md` 检查这份简介。要和第 01 章的手写稿比较，请按[真实 CLI 运行说明](code/README.md#真实-cli)让 Agent 处理本项目，并把结果放在另一个新目录里。

## 什么时候需要 API Key？

只有连接需要鉴权的模型服务时才需要密钥。网页和终端分别配置。真实请求可能产生费用，发送前请检查目标地址和材料。

<details>
<summary>在网页上试用自己的模型</summary>

第 02 章先讲解模型 API 的请求与响应。打开「章节对比」后的「模型配置」，或从第 02 章讲解中进入。没有模型服务也可以完成模拟实验。

1. 选择厂商或自定义 Chat Completions 服务，核对基址，填写模型 ID 和 API Key。本机免密服务可留空密钥。远程服务需使用 HTTPS 并允许当前网页来源跨域访问。
2. 「高级」里的「流式输出」默认开启，模型测试和第 02 章的真实请求会逐段显示回复。关闭后一次显示完整回复。温度、核采样和输出上限留空时使用服务默认值，浏览器默认等待 60 秒。
3. 在同一页编辑测试提示词，点击「发送测试」即可试用尚未保存的配置。保存后，第 02 章互动实验会使用这份配置。测试提示词和回复不会保存。

「发送测试」和第 02 章的「发送请求」都会直连指定服务，可能产生费用。保存配置本身不会发送请求。

点击保存后，浏览器会将基址、模型名、高级参数和明文 API Key 写入 `localStorage`，刷新后仍可使用。密钥框右侧的眼睛图标只控制显示和隐藏，同源脚本仍可读取密钥。请避免在共享设备上保存密钥，用完可点击「清除配置」。网页和终端配置相互独立。

</details>

<details>
<summary>在终端连接真实模型</summary>

第 32 章需要支持工具调用的 Chat Completions 服务。在终端设置 `OPENAI_BASE_URL`、`OPENAI_MODEL` 和 `OPENAI_API_KEY`，按[真实 CLI 运行说明](code/README.md#真实-cli)启动。确认目标仓库、输出目录和读写范围后再授权。运行时会把 README 全文和工具结果发给选定的服务。

第 12 章的补充终端示例会在你逐次确认后读取 `README.md` 或 `docs/design/course-design.md`，并把获批文件的全文放进后续请求。请先检查文件内容与目标服务地址。

</details>

## 更多练习

- [第 02 章 · 用 curl 发出第一条模型请求](examples/ch02-http-request/README.md)
- [第 08 章 · 从回复里提取原文依据](examples/ch08-json/README.md)
- [第 12 章 · 亲手批准或拒绝文件读取](examples/ch12-agent-loop/README.md)

学习中遇到问题，欢迎在 [GitHub Issues](https://github.com/ikunycj/api-to-agent/issues) 留下章号、操作步骤和去掉密钥的报错信息。

<details>
<summary>参与课程维护</summary>

阅读[课程设计](docs/design/course-design.md)和[任务验收标准](docs/design/user-requirements.md)。提交修改前，按影响范围运行 `npm run typecheck`、`npm run build` 或 `npm run agent:test`，并在 Pull Request 中说明验证结果。

仓库目前没有 `LICENSE` 文件，因此代码和课程内容的再使用、修改与分发条款尚未声明。

</details>
