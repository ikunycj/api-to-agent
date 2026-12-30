#!/usr/bin/env bash
set -eu

# 默认继续支持 request.sh '问题'。显式选协议时，第二个参数是问题。
api=chat
case "${1:-}" in
  --chat|--responses|--messages) api="${1#--}"; shift ;;
  --*) echo '用法：request.sh [--chat|--responses|--messages] [问题]' >&2; exit 2 ;;
esac

if [[ "$api" == messages ]]; then
  : "${ANTHROPIC_BASE_URL:?请设置含 /v1 的服务基址}"
  : "${ANTHROPIC_MODEL:?请设置模型名}"
  : "${ANTHROPIC_API_KEY:?请设置服务密钥}"
  base="${ANTHROPIC_BASE_URL%/}"
else
  : "${OPENAI_BASE_URL:?请设置含 /v1 的服务基址}"
  : "${OPENAI_MODEL:?请设置模型名}"
  : "${OPENAI_API_KEY:?请设置服务密钥}"
  base="${OPENAI_BASE_URL%/}"
fi

if [[ "$base" != https://* && ! "$base" =~ ^http://(localhost|127[.]0[.]0[.]1|\[::1\])(:[0-9]+)?/v1$ ]]; then
  echo '请使用可信的 HTTPS 服务地址，只有本机回环地址可使用 HTTP。' >&2
  exit 1
fi

question="${1:-根据 README 写一句项目简介。原文：从一次模型 API 调用开始，逐步构建一个 Agent。}"
# curl 8.3+ 在进程内读取密钥，并将模型名和问题转义为 JSON 字符串。
common=(--disable --globoff --silent --show-error --include --fail-with-body --max-time 60
  --header 'Content-Type: application/json' --variable "question=$question")
openai=(--variable %OPENAI_API_KEY --variable %OPENAI_MODEL
  --expand-header 'Authorization: Bearer {{OPENAI_API_KEY}}')

case "$api" in
  chat)
    curl "${common[@]}" "${openai[@]}" \
      --expand-data '{
        "model": "{{OPENAI_MODEL:json}}",
        "messages": [{"role": "user", "content": "{{question:json}}"}]
      }' --url "$base/chat/completions"
    ;;
  responses)
    curl "${common[@]}" "${openai[@]}" \
      --expand-data '{
        "model": "{{OPENAI_MODEL:json}}",
        "input": "{{question:json}}"
      }' --url "$base/responses"
    ;;
  messages)
    curl "${common[@]}" --variable %ANTHROPIC_API_KEY --variable %ANTHROPIC_MODEL \
      --expand-header 'x-api-key: {{ANTHROPIC_API_KEY}}' \
      --header 'anthropic-version: 2023-06-01' \
      --expand-data '{
        "model": "{{ANTHROPIC_MODEL:json}}",
        "messages": [{"role": "user", "content": "{{question:json}}"}],
        "max_tokens": 256
      }' --url "$base/messages"
    ;;
esac
