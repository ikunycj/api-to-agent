import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

// 课程专用的 stdio 服务端，只实现握手、列出工具和读取 README。
export async function serve() {
  const tool = { name: 'read_file', description: '读取 README.md', inputSchema: {
    type: 'object', properties: { path: { type: 'string' } }, required: ['path'],
  } }
  for await (const line of createInterface({ input: process.stdin })) {
    const { id, method, params } = JSON.parse(line)
    if (id === undefined) continue // 通知不需要回复
    let result
    if (method === 'initialize') {
      result = { protocolVersion: '2025-11-25', serverInfo: { name: 'course', version: '1.0.0' }, capabilities: { tools: {} } }
    } else if (method === 'tools/list') {
      result = { tools: [tool] }
    } else if (method === 'tools/call' && params?.name === tool.name) {
      const allowed = params.arguments?.path === 'README.md'
      const text = allowed ? await readFile('README.md', 'utf8') : '只允许读取 README.md'
      result = { isError: !allowed, content: [{ type: 'text', text }] }
    } else {
      console.log(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: '不支持的调用' } }))
      continue
    }
    console.log(JSON.stringify({ jsonrpc: '2.0', id, result }))
  }
}

type Reader = (path: string) => Promise<string>
export async function withTools<T>(use: (pool: Map<string, Reader>) => Promise<T>) {
  const pool = new Map<string, Reader>()
  pool.set('read_file', async path => {
    if (path !== 'README.md') throw new Error('只允许读取 README.md')
    return readFile(path, 'utf8')
  })
  const client = new Client({ name: 'api-to-agent-course', version: '1.0.0' })
  const transport = new StdioClientTransport({
    command: process.execPath, args: [fileURLToPath(import.meta.url), '--server'],
  })
  try {
    await client.connect(transport)
    const { tools } = await client.listTools()
    for (const { name } of tools) {
      pool.set('course__' + name, async path => {
        const result = await client.callTool({ name, arguments: { path } })
        const block = result.content[0]
        if (block?.type !== 'text') throw new Error('工具未返回文本')
        if (result.isError) throw new Error(block.text)
        return block.text
      })
    }
    return await use(pool)
  } finally { await client.close() }
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2] === '--server') await serve()
