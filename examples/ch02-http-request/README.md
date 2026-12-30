# 第 02 章 · 大模型 API

第 01 章你已经亲手写过简介。现在把 [README.md](../../README.md) 的一句话交给模型，对照三种 HTTP 请求。以下均为简化报文，`example-model` 代表所选服务支持的模型。可运行 `npm run agent:chapter -- 02` 离线查看[请求与模拟响应](../../code/agent02/main.ts)。

## Chat Completions

客户端发送 `POST /v1/chat/completions`，用 `messages` 数组标明谁说了什么。

```json
{"model":"example-model","messages":[{"role":"user","content":"根据 README 写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。"}]}
```

模拟响应节选

```json
{"choices":[{"message":{"role":"assistant","content":"这门课带你从一次模型 API 调用开始构建 Agent。"},"finish_reason":"stop"}]}
```

在 `choices[0].message.content` 里读正文，`finish_reason` 说明这次生成为什么停止。参见 [OpenAI Chat Completions](https://platform.openai.com/docs/api-reference/chat/create)。

## Responses

客户端发送 `POST /v1/responses`。这次把同一个问题直接放进 `input` 字符串。

```json
{"model":"example-model","input":"根据 README 写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。"}
```

模拟响应节选

```json
{"output":[{"type":"message","role":"assistant","content":[{"type":"output_text","text":"这门课带你从一次模型 API 调用开始构建 Agent。"}]}]}
```

遍历 `output` 里的 `message` 项，再取 `content` 中 `type` 为 `output_text` 的文本块。工具调用等其他项也可能排在前面。参见 [OpenAI Responses](https://platform.openai.com/docs/api-reference/responses/create)。

## Anthropic Messages

客户端发送 `POST /v1/messages`。除了 `messages`，本例用 `max_tokens` 指定最大生成长度。

```json
{"model":"example-model","messages":[{"role":"user","content":"根据 README 写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。"}],"max_tokens":256}
```

模拟响应节选

```json
{"role":"assistant","content":[{"type":"text","text":"这门课带你从一次模型 API 调用开始构建 Agent。"}],"stop_reason":"end_turn"}
```

在顶层 `content` 中找 `type` 为 `text` 的块，观察 `stop_reason`。参见 [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create) 和 [API 版本](https://platform.claude.com/docs/en/api/versioning)。

## 用 curl 发送真实请求

在仓库根目录执行，使用 Bash 和 [curl 8.3+](https://curl.se/docs/manpage.html#--variable)。只运行已配置的服务。每条命令都会向所选服务发送一次请求，可能产生费用。外部服务请使用可信的 HTTPS 地址，本机回环地址可用 HTTP。

1. 使用 OpenAI 时，在环境中配置 `OPENAI_BASE_URL`（例如 `https://api.openai.com/v1`）、`OPENAI_MODEL` 和 `OPENAI_API_KEY`。脚本用 `Authorization: Bearer …` 认证。省略选项时默认使用 Chat Completions。兼容服务可能只支持其中一个接口。

```bash
bash examples/ch02-http-request/request.sh --chat
bash examples/ch02-http-request/request.sh --responses
```

2. 使用 Anthropic 时，单独配置 `ANTHROPIC_BASE_URL`（例如 `https://api.anthropic.com/v1`）、`ANTHROPIC_MODEL` 和 `ANTHROPIC_API_KEY`。脚本发送 `x-api-key` 和 `anthropic-version: 2023-06-01`。

```bash
bash examples/ch02-http-request/request.sh --messages
```

[请求脚本](request.sh)让 curl 从环境变量读取密钥，用 `:json` 转义模型名和问题。不要把密钥写入命令、源码或分享记录。先看 HTTP 状态，再按各自字段找正文。HTTP 4xx 或 5xx 时脚本保留错误正文并返回失败。

试着用下面的命令删掉原文中的学习起点。此时还有足够的依据说课程从 API 调用开始吗？

```bash
bash examples/ch02-http-request/request.sh '根据 README 写一句项目简介。原文：逐步构建一个 Agent。'
```

脚本只发送问题中的摘录，不读取本地文件，也不写入 `docs/describe.md`。第 03 章继续用 Chat Completions 对照两轮 `messages`，到[第 08 章](../ch08-json/README.md)再用程序解析回复。
