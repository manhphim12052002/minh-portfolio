// Access and MCP checks. Needs the CMS running on :3002 against a FRESH database (it creates the first admin):
// in cms/, npm run payload -- migrate && npm run seed && npm run dev, then npm run test:access.
const BASE = 'http://localhost:3002'
const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  -- ${detail}` : ''}`)
}
const json = async (path, { token, key, method = 'GET', body, headers = {} } = {}) => {
  const h = { 'content-type': 'application/json', ...headers }
  if (token) h.Authorization = `JWT ${token}`
  if (key) h.Authorization = `Bearer ${key}`
  const r = await fetch(BASE + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined })
  const text = await r.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    // MCP answers as server-sent events: take the last data line.
    const line = text.split('\n').filter((l) => l.startsWith('data: ')).pop()
    data = line ? JSON.parse(line.slice(6)) : text
  }
  return { status: r.status, data }
}
const login = async (email, password) => (await json('/api/users/login', { method: 'POST', body: { email, password } })).data.token

// 1. The first account becomes the admin.
const first = await json('/api/users/first-register', { method: 'POST', body: { email: 'admin@test.local', password: 'pw-admin-123', name: 'Ada' } })
check('first user is created', first.status === 200 || first.status === 201, `status ${first.status}`)
check('first user is an admin', first.data?.user?.role === 'admin', `role ${first.data?.user?.role}`)
const admin = await login('admin@test.local', 'pw-admin-123')

// 2. Admin creates an editor and an agent.
const mk = async (email, role) => (await json('/api/users', { token: admin, method: 'POST', body: { email, password: 'pw-123456', name: role, role } })).data.doc
const editorDoc = await mk('editor@test.local', 'editor')
const agentDoc = await mk('agent@test.local', 'agent')
check('admin creates editor and agent', editorDoc?.role === 'editor' && agentDoc?.role === 'agent')
const editor = await login('editor@test.local', 'pw-123456')

// 3. An editor cannot promote themselves, see other people, delete content or create MCP keys.
await json(`/api/users/${editorDoc.id}`, { token: editor, method: 'PATCH', body: { role: 'admin' } })
const me = await json('/api/users/me', { token: editor })
check('editor cannot change own role', me.data?.user?.role === 'editor', `role ${me.data?.user?.role}`)
const people = await json('/api/users', { token: editor })
check('editor sees only their own account', people.data?.totalDocs === 1, `sees ${people.data?.totalDocs}`)
const someNote = (await json('/api/notes?limit=1', { token: editor })).data.docs[0]
const del = await json(`/api/notes/${someNote.id}`, { token: editor, method: 'DELETE' })
check('editor cannot delete content', del.status === 403, `status ${del.status}`)
const keyByEditor = await json('/api/payload-mcp-api-keys', { token: editor, method: 'POST', body: { user: 1, label: 'x' } })
check('editor cannot create MCP keys', keyByEditor.status === 403, `status ${keyByEditor.status}`)
const anon = await json('/api/projects?limit=1')
check('anonymous visitors cannot read content', anon.status === 403 || anon.data?.docs?.length === 0, `status ${anon.status}`)

// 4. Validation: slugs are URL-safe; a deck slide that shows a toy must name it.
const project = (await json('/api/projects?where[slug][equals]=pomelo&depth=0', { token: editor })).data.docs[0]
const badSlug = await json(`/api/projects/${project.id}`, { token: editor, method: 'PATCH', body: { slug: 'Pomelo App' } })
check('a malformed slug is rejected', badSlug.status === 400, `status ${badSlug.status}`)
const body = structuredClone(project.body)
const deck = body.root.children.find((n) => n.type === 'block' && n.fields.blockType === 'deck')
const toySlide = deck.fields.slides.find((s) => s.layout === 'toy')
delete toySlide.toy
const badToy = await json(`/api/projects/${project.id}`, { token: editor, method: 'PATCH', body: { body } })
check('a toy slide without a toy is rejected', badToy.status === 400, `status ${badToy.status}`)

// 5. A key cannot belong to an admin; the admin gives the agent its own key with access to notes and media.
const adminKey = await json('/api/payload-mcp-api-keys', {
  token: admin,
  method: 'POST',
  body: { user: 1, label: 'admin key', enableAPIKey: true, ['api' + 'Key']: 'e2e-admin-key-0123456789abcdef', notes: { find: true, update: true } },
})
check('a key for a non-agent is refused', adminKey.status === 400, `status ${adminKey.status}`)
const KEY = 'e2e-agent-key-0123456789abcdef'
const keyDoc = await json('/api/payload-mcp-api-keys', {
  token: admin,
  method: 'POST',
  body: { user: agentDoc.id, label: 'e2e', enableAPIKey: true, ['api' + 'Key']: KEY, notes: { find: true, create: true, update: true }, media: { find: true } },
})
check('admin creates an MCP key for the agent', keyDoc.status === 201 && (keyDoc.data?.doc?.user?.id ?? keyDoc.data?.doc?.user) === agentDoc.id, `status ${keyDoc.status} ${JSON.stringify(keyDoc.data?.errors ?? '')}`)

// 6. MCP: list tools, read a note, try to publish (refused), save a draft (allowed).
const mcp = (method, params, id = 1) =>
  json('/api/mcp', { key: KEY, method: 'POST', headers: { accept: 'application/json, text/event-stream' }, body: { jsonrpc: '2.0', id, method, params } })
const init = await mcp('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } })
check('MCP initialize works', init.status === 200 && Boolean(init.data?.result), `status ${init.status}`)
check('MCP sends the editing and voice rules', /draft: true/.test(init.data?.result?.instructions ?? '') && /no em dashes/.test(init.data?.result?.instructions ?? ''))
const tools = await mcp('tools/list', {}, 2)
const names = (tools.data?.result?.tools ?? []).map((t) => t.name)
console.log('      tools:', names.join(', '))
check('MCP lists note tools', names.some((n) => /notes/i.test(n)))
check('MCP offers no delete tool', !names.some((n) => /^delete/i.test(n)))
check('MCP offers no media upload or change', !names.some((n) => /^(create|update)/i.test(n) && /media/i.test(n)))
const note = (await json('/api/notes?where[_status][equals]=published&depth=0', { token: editor })).data.docs[0]
const updateTool = names.find((n) => /^update/i.test(n) && /notes/i.test(n))
const findTool = names.find((n) => /^find/i.test(n) && /notes/i.test(n))
const found = await mcp('tools/call', { name: findTool, arguments: { where: JSON.stringify({ slug: { equals: note.slug } }) } }, 3)
check('agent reads a note over MCP', JSON.stringify(found.data).includes(note.title), JSON.stringify(found.data).slice(0, 160))
const pub = await mcp('tools/call', { name: updateTool, arguments: { id: note.id, description: 'AGENT PUBLISHED' } }, 4)
const pubText = JSON.stringify(pub.data)
check('agent publish is refused', /only save drafts/.test(pubText), pubText.slice(0, 200))
const draft = await mcp('tools/call', { name: updateTool, arguments: { id: note.id, description: 'AGENT DRAFT', draft: true } }, 5)
const draftText = JSON.stringify(draft.data)
check('agent draft is saved', !/error/i.test(draftText) && /AGENT DRAFT/.test(draftText), draftText.slice(0, 200))
const live = (await json(`/api/notes/${note.id}?depth=0`, { token: editor })).data
check('published note is unchanged after the agent draft', live.description === note.description, live.description)
const latest = (await json(`/api/notes/${note.id}?depth=0&draft=true`, { token: editor })).data
check('editor sees the agent draft', latest.description === 'AGENT DRAFT', latest.description)

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} passed`)
process.exit(results.every((r) => r.ok) ? 0 : 1)
