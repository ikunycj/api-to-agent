# TypeScript 逐章源码

[完整目录](../docs/design/course-catalog.md)中的每章对应一个 `agentNN/main.ts`。从仓库根目录执行 `npm ci`，使用 Node.js 22+ 和 Git。单章命令只编译指定入口及其依赖，章节之间没有导入或重新导出。公共的 [demo.ts](./shared/demo.ts) 只判断是否直接运行和打印演示结果。

## 运行单章

```bash
npm run agent:chapter -- 01
npm run agent:chapter -- 10
npm run agent:chapter -- 28
npm run agent:chapter -- 32 --demo
```

把章号换成下表对应的数字即可。第 01 章只读当前仓库，手写稿由你自己保存。第 02–31 章可离线运行。第 27 章在临时仓库建立真实 Git worktree，第 28、30 章通过本机 MCP 子进程读取本项目 README。其余模型决策使用固定样例。

第 32 章的 `--demo` 创建临时 Git 仓库，脚本模拟模型并真实执行克隆、读写和核验。演示结束会清理临时目录，需要保留交付物时指定新的目标目录。

```bash
npm run agent:chapter -- 32 --demo --dest ./course-demo
cat course-demo/docs/describe.md
```

## 真实 CLI

设置 `OPENAI_BASE_URL`（含 `/v1`）、`OPENAI_API_KEY` 与 `OPENAI_MODEL`，使用支持 Chat Completions 工具调用的模型。README 全文、任务和工具结果会发送给配置的服务，可能产生费用。

```bash
npm run agent:chapter -- 32 --repo https://github.com/ikunycj/api-to-agent.git --dest ./agent-output
```

指定新的目标目录。审阅仓库地址、目录与权限后输入 `y`。非交互运行可用 `--yes` 表示确认此次授权。只允许克隆指定仓库、读取其 README、写入并读回 `docs/describe.md`。程序比较写入内容与读回结果，人工核对简介与原文。默认日志位于 `agent-runs/`，可用 `--log` 指定。

## 逐章阅读

| 章 | 源码 | 技术主题 | 观察重点 |
| --- | --- | --- | --- |
| 01 | [agent01](./agent01/main.ts) | 能工智人 | 用编辑器在 course-manual/docs/describe.md 保存手写稿。重新打开该文件，确认路径和内容，并留下操作记录。 |
| 02 | [agent02](./agent02/main.ts) | 大模型 API | 对照三份请求的 path 和 body，并在模拟响应中找到同一句回答。后续以 Chat Completions 为主。 |
| 03 | [agent03](./agent03/main.ts) | Messages 与多轮对话 | 比较第一轮、第二轮和移除历史的请求。只删掉一条消息可能仍然留有线索。 |
| 04 | [agent04](./agent04/main.ts) | System Prompt | 比较回答中的课程起点和课程周数。原文只支持前者。 |
| 05 | [agent05](./agent05/main.ts) | Sampling | 分组检查请求里改变了哪个参数。模拟回复只用于练习对照，无法据此推算错误率。 |
| 06 | [agent06](./agent06/main.ts) | Output Limit 与 finish_reason | 检查 stop、length 和 HTTP 429 三种记录。请求失败时不应把错误正文当成简介。 |
| 07 | [agent07](./agent07/main.ts) | SSE Streaming | 对照事件流、增量和完整回复。只有角色或停止原因的事件不贡献正文。 |
| 08 | [agent08](./agent08/main.ts) | HTTP Client 与 JSON Parsing | 破坏内层引号、删掉 evidence、换成不存在的引文，分别查看错误发生在哪一步。 |
| 09 | [agent09](./agent09/main.ts) | Tool Protocol Adapter | 对比同一份工具输入、不同的调用 ID 和结果编码。协议转换本身没有读取文件。 |
| 10 | [agent10](./agent10/main.ts) | Agent Loop | 先检查助手调用和工具结果的 ID，再用回填开关和最大轮数分别复现两种中断。 |
| 11 | [agent11](./agent11/main.ts) | Tool Use | 网页模拟两段原文逆序返回。终端同时调用 read_title 和 read_file，尝试替换成未注册的名字。 |
| 12 | [agent12](./agent12/main.ts) | Permission System | 比较批准、拒绝、越界三条路径的审批记录和练习文件。终端补充示例可审批真实读取。 |
| 13 | [agent13](./agent13/main.ts) | Hook System | 把读取路径换成越界路径，检查事件序列中是否缺少 PostToolUse，Stop 是否仍然出现。 |
| 14 | [agent14](./agent14/main.ts) | TodoWrite | 先请求起草，再按顺序读取和起草。对照 before、during 和 after，尝试增加写入与读回。 |
| 15 | [agent15](./agent15/main.ts) | Subagent | 检查 childRequest 和 main，确认主会话的路径提醒没有出现在子任务里。 |
| 16 | [agent16](./agent16/main.ts) | Skill Loading | 比较 available 和 messages。格式整理技能出现在清单里，正文只有选中时才加载。 |
| 17 | [agent17](./agent17/main.ts) | Context Compact | 比较压缩前后的长度，核对调用 ID 与原文。把预算调低到必要材料也放不下再试。 |
| 18 | [agent18](./agent18/main.ts) | Memory System | 检查保存后的事实、开启记忆的新输入以及关闭后的结果，确认旧稿没有混进来。 |
| 19 | [agent19](./agent19/main.ts) | System Prompt Assembly | 比较准备材料与核对简介的两轮请求。核对已撤下的工具是否从说明和 allowedTools 同时消失。 |
| 20 | [agent20](./agent20/main.ts) | Error Recovery | 依次查看 attempts 和 delays，指出哪两次发生了等待，哪两次修改了请求。 |
| 21 | [agent21](./agent21/main.ts) | Task System | 比较重新打开后的任务记录和最终任务板。尝试在阅读完成前认领起草。 |
| 22 | [agent22](./agent22/main.ts) | Background Tasks | 对比 pending、main 和 nextTurn。把后台操作改成抛错，检查通知里的错误。 |
| 23 | [agent23](./agent23/main.ts) | Cron Scheduler | 对照 08:59、09:00 和同一分钟再次轮询。检查会话创建次数及首条消息。 |
| 24 | [agent24](./agent24/main.ts) | Agent Teams | 查看任务板、汇报列表和阅读者历史。找出第二次核对用的是哪一条原文。 |
| 25 | [agent25](./agent25/main.ts) | Team Protocols | 换成其他队友的名字或错误的任务 ID。检查原任务是否仍停留在 running。 |
| 26 | [agent26](./agent26/main.ts) | Autonomous Agents | 找出两位队友分别认领了什么。最终简介要等两条阅读结果都到齐。 |
| 27 | [agent27](./agent27/main.ts) | Worktree Isolation | 在临时仓库里观察三个工作目录、两份草稿和主目录状态。演示结束后自动清理。 |
| 28 | [agent28](./agent28/main.ts) | MCP Tools | 对比连接前后的工具清单、读取字节数和越界错误。无需连接外部服务。 |
| 29 | [agent29](./agent29/main.ts) | RAG | 观察两份 prompt 和抽取式草稿。调整关键词，比较段落编号和实际引用。 |
| 30 | [agent30](./agent30/main.ts) | Integrated Harness | 沿 verify-1 查找认领、审批、工具结果和完成事件。比较切换工具前后的证据。 |
| 31 | [agent31](./agent31/main.ts) | Tracing 与 Evals | 检查只有草稿、读回不符、事实有误和完整交付四种记录。找出自动检查不能发现的错误。 |
| 32 | [agent32](./agent32/main.ts) | CLI 与 End-to-End 验收 | 从执行记录找到写入和读回，再对照第 01 章手写稿，检查项目定位、学习顺序和仍需人工判断的地方。 |

## 演示边界与验证

第 17 章以字符数估算 Token。第 21 章按单调度器顺序更新任务文件。第 23 章仅实现每日固定 UTC 时分的调度。第 24–26 章在单个进程内模拟队友。第 29 章用关键词检索。第 30 章展示运行机制的组合，第 32 章只开放交付所需的三个工具。

```bash
npm run typecheck:code
npm run agent:test
```

测试使用固定模型回复、回环 HTTP 服务、临时 Git 仓库和本机 MCP 进程，不向外部模型收费接口发送请求。
