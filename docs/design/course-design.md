# 从一次 HTTP 请求到一个完整的 AI Agent

第一章，读者亲手克隆本项目，阅读 `README.md`，把项目简介写进 `docs/describe.md`。最后一章，把[同一段任务说明](user-requirements.md#交给-agent-的任务)交给自己写的 Agent。把两份简介和操作记录放在一起，看看哪些信息有原文支持，哪些步骤还需要人来做。

课程围绕一个问题向前推进。上一版还需要人手动做什么，下一版如何用可观察的程序接管这一步？

## 一、教学路线

[完整目录](course-catalog.md)是四篇 32 章的维护入口。章节主标题直接写技术主题，下一行解释它要解决的问题。第 01 章保留「能工智人」作为开场，第 02 章「大模型 API」对照三种常见接口，之后以 Chat Completions 贯穿主线。

| 章节 | 读者遇到的问题 | 对应的练习 |
| --- | --- | --- |
| 01–08 · API 基础 | 从手写稿到模型草稿，模型究竟看到了什么？ | 克隆并手写基线，用 curl 发请求，检查历史、依据、采样、停止原因、SSE 和结构化字段 |
| 09–18 · 协议桥接与 Agent Core | 模型要读文件，谁去执行？ | 将调用转为内部请求，用循环回填，加入工具、审批、Hook、计划、委派、技能、压缩和记忆 |
| 19–28 · 运行时控制与任务系统 | 单次循环怎样处理失败和长任务？ | 按轮组装输入、恢复错误、管理任务、调度队友、隔离文件、接入 MCP |
| 29–32 · Agent 交付与综合验收 | 如何验证真正交付了有依据的简介？ | 检索证据、组装 Harness、检查执行轨迹，用 CLI 完成并核对文件 |

## 二、同一项交付的五个节点

遵循[用户需求](user-requirements.md)，每次交付使用新目录，保留旧稿用于最终对照。第 01 章手写，第 11 章由模型起草、人工核对保存，第 20 章在逐步审批下检查操作与失败，第 28 章验证扩展后的工具和团队协作，第 32 章授权一次后由 CLI 自行执行。中间章节聚焦单项机制，完整的真实克隆和写入由终章演示。

第 01 章先在终端完成下列步骤。

```bash
git clone https://github.com/ikunycj/api-to-agent.git course-manual
cd course-manual
cat README.md
```

用自己的话把项目用途、学习起点和预期成果写入 `docs/describe.md`，运行 `cat docs/describe.md` 读回。将操作分为工具执行的克隆、读取、写入和读回，以及模型承担的起草。读者负责授权和判断依据是否充足。

## 三、课程参考与源码组织

参考 [Learn Claude Code](https://learn.shareai.run/zh/) 按机制组织章节，用 [Learn Claude Code 版本对比](https://learn.shareai.run/zh/compare/) 作为源码对照的设计参考。从 [learn-pi-agent](https://github.com/yiz-hhh/learn-pi-agent)、[from-chat-to-agent](https://github.com/xesam/from-chat-to-agent)、[agent-book-code](https://github.com/hyyhf/agent-book-code) 和 [learn-deepseek-harness](https://github.com/NanmiCoder/learn-deepseek-harness) 借鉴独立实验、工具循环和运行时组装的讲法。课程围绕自己的 README 任务展开，各章无须安装上述项目。

[逐章源码](../../code/README.md)按 `code/agentNN/main.ts` 组织。每章可独立编译运行，允许重复前章的关键实现，不跨章导入。每章给出原理、观察点、练习和自查清单。网页中的实验、命令行真实文件操作和模拟回复分别标明。

## 四、最值得做的差异化

### 1. 始终展示原始 API 请求的变化

以第 03 章为例。第一轮只发一段简化的课程介绍。下面的 `example-model` 是占位符，请求体是示意，回复和工具结果均为模拟数据。

```json
{
  "model": "example-model",
  "messages": [
    {"role": "user", "content": "课程介绍：从原始 HTTP 请求开始，逐步写出 Agent。"}
  ]
}
```

假设模型回复「这门课从 HTTP 请求讲到 Agent。」如果服务端没有保留会话状态，第二轮只发送「这门课从哪里开始？」时，模型就看不到上一轮的课程介绍。

下面对比同一个问题的两种发法。把上一轮的用户消息和模型回复一起放进第二次请求，观察它现在能看到什么。

```diff
 {
   "model": "example-model",
   "messages": [
+    {"role": "user", "content": "课程介绍：从原始 HTTP 请求开始，逐步写出 Agent。"},
+    {"role": "assistant", "content": "这门课从 HTTP 请求讲到 Agent。"},
     {"role": "user", "content": "这门课从哪里开始？"}
   ]
 }
```

这里的短期记忆来自客户端保存并重新发送的对话历史。删掉第一条消息，再看看模型能否从助手的回复里找到课程起点。要让它彻底失去这条线索，还要删掉哪条消息？

第 09 章请模型根据 README 写一段项目简介。这次客户端只提供本地文件的读取工具。对照两份请求，检查哪一处声明了工具、哪一处决定是否允许模型自行选择调用。

```diff
 {
   "model": "example-model",
-  "messages": [{"role": "user", "content": "请根据 README.md 写一段项目简介。"}]
+  "messages": [{"role": "user", "content": "请根据 README.md 写一段项目简介。"}],
+  "tools": [{
+    "type": "function",
+    "function": {
+      "name": "read_file",
+      "description": "读取本项目的 README.md",
+      "parameters": {
+        "type": "object",
+        "properties": {"path": {"type": "string"}},
+        "required": ["path"]
+      }
+    }
+  }],
+  "tool_choice": "auto"
 }
```

假设模型选择调用 `read_file`。下面是模拟响应中的 `choices[0].message` 片段。此时模型只提出了读取请求。

```json
{
  "role": "assistant",
  "content": null,
  "tool_calls": [{
    "id": "call_123",
    "type": "function",
    "function": {"name": "read_file", "arguments": "{\"path\":\"README.md\"}"}
  }]
}
```

第 09 章手动填入原文，第 10 章将执行和回填接入循环，第 11 章按工具名分发，第 12 章在执行前检查范围和审批。下面只展示消息列表的变化，工具结果节选自 README 首段。

```diff
 "messages": [
-  {"role": "user", "content": "请根据 README.md 写一段项目简介。"}
+  {"role": "user", "content": "请根据 README.md 写一段项目简介。"},
+  {
+    "role": "assistant",
+    "content": null,
+    "tool_calls": [{
+      "id": "call_123",
+      "type": "function",
+      "function": {"name": "read_file", "arguments": "{\"path\":\"README.md\"}"}
+    }]
+  },
+  {"role": "tool", "tool_call_id": "call_123", "content": "这是一个中文、动手实践的 Agent 学习项目。课程从原始 HTTP 请求开始，先搭建 Agent Loop，再加入权限、记忆和任务协作，最终用 CLI 交付项目简介。"}
 ]
```

注意两处相同的 `call_123`。助手消息里的 `id` 标识一次调用，工具消息里的 `tool_call_id` 说明这条结果属于哪次调用。模型读到结果后，可以直接回答，也可以提出下一次调用。

以 DeepSeek 的 Chat Completions 接口为例，可对照官方的[多轮对话](https://api-docs.deepseek.com/zh-cn/guides/multi_round_chat/)和[工具调用](https://api-docs.deepseek.com/zh-cn/guides/tool_calls/)文档。以上示例聚焦消息结构，实际回传时应遵循所用模型和模式对助手消息字段的要求。

### 2. 让学习者亲手充当一次 Agent

第 11 章用同一份 README 的两个片段，试试只看文件名能否正确回传结果。

1. 为这一轮手动实验给 `read_file` 增加 `section` 参数，要求模型分别读取 `README.md` 的「首段」和「当前项目内容」。
2. 读出两次调用的参数和 ID。打开本次克隆的 README，按分段要求摘录原文。
3. 保留助手的调用请求，给每个片段填入对应的 `tool_call_id`，再用 `curl` 发送下一轮请求。另存一份草稿，调换两个 ID。即使文件名都正确，模型现在会把哪个片段当成首段？
4. 对照原文核实模型写的简介。它有没有把课程目标写成今天就能运行的功能？修改后将简介保存到 `docs/describe.md`。

第 12 章的终端示例改用只接收 `path` 的 `read_file`，经确认后由程序读取全文。第 32 章的 CLI 将克隆、读取、写入和读回放进同一次授权。

### 3. 将 API 参数和 Agent 机制区分开来

持续补全 API 参数，并不会自然产生 Agent。随着项目演进，可以把每次新增的能力归到三个层次。

| 层次 | 负责的事情 | 在生成项目简介时做了什么 |
| --- | --- | --- |
| 模型 API | 文本生成、采样、推理、提出工具调用请求 | 请求克隆仓库和读取 README，返回参数和调用 ID，根据回传的原文起草简介 |
| 上下文管理 | 组织对话历史、提示词、知识、记忆和工具结果 | 保留任务说明、调用请求、克隆路径和匹配的 README 原文 |
| Agent 运行程序 | 执行工具、循环决策、权限控制、任务管理和终止条件 | 按授权克隆仓库、读取 README、写入并回读简介 |

到了后期，底层 API 的请求结构可能几乎没有变化。程序通过改变每轮提供的信息、允许的操作及执行方式，就能处理更复杂的任务。

## 五、可视化学习项目

### 当前工作台

首页、学习路径、课程结构和侧栏共用四篇分组。全部章节支持讲解、源码阅读与课后验收。章节对比展示技术目标、知识点、教学内容和任务。勾选本章全部验收项后，首页和侧栏将该章标记为已完成。学习进度保存在浏览器的 `from-api-to-agent.progress.v2`。

| 章节 | 浏览器实验 | 本机补充示例 |
| --- | --- | --- |
| 02 | 先读懂一次请求与响应，再通过「模型配置」预览并按需发送 Chat Completions 请求，也可对照三种接口的模拟报文 | [三种 curl 请求与官方文档](../../examples/ch02-http-request/README.md) |
| 03–07 | 编辑历史、切换引用要求、比较采样、识别截断、拼接 SSE | [逐章运行](../../code/README.md) |
| 08–09 | 编辑响应，解析内层 JSON，转换两种工具协议并手动回填 | [HTTP 客户端](../../examples/ch08-json/README.md) |
| 10–12 | 调整循环轮数和回填，切换工具注册，配对结果，批准或拒绝虚拟文件操作 | [真实读取审批](../../examples/ch12-agent-loop/README.md) |

第 02 章默认打开「讲解」。读者从请求地址、鉴权头和 JSON 请求体中找到服务基址、密钥和模型 ID，再从本章或「章节对比」后的「模型配置」填写这三项。点击保存会将配置和明文密钥写入浏览器的 `localStorage`。密钥框默认遮挡内容，点击眼睛图标可查看或隐藏密钥。「清除配置」会删除本地记录。终端示例另从环境变量读取密钥。

模型配置和测试在同一页。选择厂商后会预填基址，也可以自定义。配置区的「高级」按钮默认收起，展开后可调整 `temperature`、`top_p`、输出上限和浏览器等待时间。生成参数留空就不发送该字段。设置输出上限时，[OpenAI](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 预设使用 `max_completion_tokens`，其余地址使用 `max_tokens`。模型支持的参数以对应服务的文档为准，可查阅 [DeepSeek](https://api-docs.deepseek.com/api/create-chat-completion/)、[阿里云百炼](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope)和 [Ollama](https://docs.ollama.com/api/openai-compatibility)。

「高级」中的「流式输出」默认开启。模型测试和第 02 章的真实请求会发送 `stream: true`，按第 07 章的方式拼接 `delta.content`，分别检查 `[DONE]` 和 `finish_reason`。关闭后发送 `stream: false`，从完整响应的 `message.content` 读取正文。

「发送测试」使用当前表单和测试提示词，第 02 章的「发送请求」使用已保存的配置和实验问题。两者都会直连指定的 Chat Completions 服务，可能产生费用。保存配置、切换厂商和模拟实验均不发出模型请求。远程服务使用 HTTPS，本机回环服务可用 HTTP 和免密模式。网页实验不会访问学习者的本机文件。

第 09 章参考 [OpenAI Function Calling](https://platform.openai.com/docs/guides/function-calling) 和 [Anthropic 工具使用](https://platform.claude.com/docs/en/agents-and-tools/tool-use/implement-tool-use)。第 20 章以 [Anthropic 错误类型](https://platform.claude.com/docs/en/api/errors)中的 529 为过载示例，具体错误和长度字段以所选服务为准。

### 新版规划 · 在浏览器里修改并运行教学源码

以下为后续规划。当前网页提供源码阅读与专项交互，编辑和运行完整 TypeScript 仍在本地进行。

新版按[课程目录](course-catalog.md)组织，每章提供一个在线实验区（Playground）。读者打开网页就能动手，无需先安装开发环境或配置模型密钥。第一章在练习仓库里手写简介。进入 API 章节后，先看原始 HTTP 请求与响应，再用 TypeScript 把读者刚刚手动完成的步骤写成程序。

**读者修改哪份源码，平台就运行哪份源码。** 第一版选用 TypeScript，让浏览器实验和本地 Node.js 程序共用同一章的消息处理、工具调用和执行循环。读者可以在网页上验证自己的改动，再把同一段逻辑带到终端。

#### 每章只增加一个主要机制

- 先用上一章的版本复现一个问题，再通过「源码版本对照」（Diff）查看本章改了哪些代码。注释解释改动的原因和操作顺序。
- 每章提供完整、可独立运行的示例。允许复制前章代码，章节之间不互相导入。前期尽量只用 `main.ts`，等工具或权限逻辑需要单独阅读时再拆分文件。
- 默认展示当章源码和运行结果。读者可以修改代码、运行、单步执行或恢复初始源码。随章节进展，按需展开原始报文、`messages`、工具参数与结果、审批记录和文件变化。

#### 平台负责运行环境，读者负责 Agent 逻辑

以 `read_file` 为例，读者编写工具处理函数，决定允许读取哪些路径、怎样把正文交还给模型。平台提供读取文件的能力。网页从隔离的练习仓库读取，本地程序从获准访问的实际仓库读取。读者可以查看两种实现，在线编译、沙箱隔离和文件系统适配留到课程末尾选读。

| 运行方式 | 模型响应从哪里来 | 读者可以验证什么 |
| --- | --- | --- |
| 浏览器离线演示 | 固定的模拟响应 | 实际执行修改后的代码，检查消息、工具调用和虚拟文件变化 |
| 浏览器在线实验 | 读者主动选择并连接的真实模型服务 | 对照实际发出的请求与返回的响应，观察改动怎样影响模型的下一步选择 |
| 本地 Node.js 运行 | 模拟响应或真实模型服务，运行时标明来源 | 通过 CLI 实际执行 Git 克隆、文件读写与读回核验，完成最终交付 |

#### 实验示例 · 读完 README，模型为什么还不知道内容？

新版第 10 章 Agent Loop 沿用第 09 章解析出的工具调用。先载入一条请求读取 `README.md` 的模拟响应，单步执行到工具返回正文，再检查下一轮请求。每次挑战只改一处，完成后恢复源码重跑。

| 实验挑战 | 观察与验收 |
| --- | --- |
| 删除回填工具结果的代码 | 工具记录中仍有 README 正文。检查下一轮请求的 `messages`，找出缺失的 `role: tool` 消息 |
| 把最大请求轮数改为 1 | 第一轮提出读取请求后，程序没有机会再次请求模型。检查停止原因是否为轮数耗尽，是否误报已生成简介 |
| 恢复结果回填和轮数上限 | 核对助手消息中调用的 `id` 与工具消息的 `tool_call_id`，确认第二轮请求带上了正文。切换到真实模型后，再对照 README 核实简介 |

## 六、最后一章怎样验收

从新目录和空白会话开始，交给 Agent [原始任务](user-requirements.md#交给-agent-的任务)和仓库地址。运行结束后，打开新仓库中的 `docs/describe.md`，对照该仓库的 README 和执行记录检查。

| 检查什么 | 怎么核对 |
| --- | --- |
| Agent 克隆了本项目吗？ | 查看仓库地址、目标目录和克隆结果。确认读取的是本次克隆的仓库根目录下的 `README.md` |
| 读完简介能了解这个项目吗？ | 对照 README，检查简介能否说明项目做什么、怎样学习，是否把后续目标误写成已有功能 |
| 文件写对了吗？ | 核对写入路径、实际文件内容和回读结果。只在对话里给出草稿不算交付 |
| 哪一步出错了？ | 如果克隆、读取、写入或回读失败，检查程序是否明确说明失败步骤和未完成的部分 |

最后取出第一章的手写简介和操作记录，并排比较。两份简介各自保留了哪些信息？哪些说法经得起原文核对？当初反复复制、核查和保存的步骤，今天还有哪些离不开人？
