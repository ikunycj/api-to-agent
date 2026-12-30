import { isDirectRun, showDemo } from '../shared/demo.js'
import { withTools } from './mcp.js'

if (isDirectRun(import.meta.url)) {
  await withTools(async pool => {
    const local = await pool.get('read_file')!('README.md')
    const remoteRead = pool.get('course__read_file')!
    const remote = await remoteRead('README.md')
    showDemo('agent28', { before: ['read_file'], after: [...pool.keys()], sameContent: local === remote, bytes: Buffer.byteLength(remote) })
    try { await remoteRead('../README.md') }
    catch (error) {
      if (!(error instanceof Error && error.message === '只允许读取 README.md')) throw error
      console.log('越界请求已拒绝', error.message)
    }
  })
}
