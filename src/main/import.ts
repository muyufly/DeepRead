import { randomUUID } from 'node:crypto'
import { readFile, realpath, rm, stat } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path'
import { load } from 'cheerio'
import { app } from 'electron'
import { toMarkdown } from 'mdast-util-to-markdown'
import type { Definition, Image, Root } from 'mdast'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import sanitizeHtml from 'sanitize-html'
import { unified } from 'unified'
import { assetUrl, pdfPath, saveImage } from './assets'
import { patchArticle, replaceFile, type Storage } from './storage'
import type { Article, ContentBlock } from '../shared/model'

const mb = 1024 * 1024
const arxivHost = new Set(['arxiv.org', 'www.arxiv.org', 'export.arxiv.org'])
const markdownParser = unified().use(remarkParse).use(remarkGfm).use(remarkMath)

function makeArticle(format: Article['format'], title: string): Article {
  return {
    id: randomUUID(), title, format, content: [], summary: '', tags: [], progress: 0,
    readingMode: 'assisted', status: 'unread', createdAt: new Date().toISOString()
  }
}

function plainText(markup: string) {
  return load(markup).text().replace(/\s+/g, ' ').trim()
}

function block(id: number, type: ContentBlock['type'], content: string, text: string): ContentBlock {
  return { id: 'b-' + id, type, content, text }
}

function markdownLinks(root: Root) {
  const definitions = new Map<string, Definition>()
  for (const node of root.children) if (node.type === 'definition' && !definitions.has(node.identifier)) definitions.set(node.identifier, node)

  function links(node: { type: string; children?: unknown[]; identifier?: string }, result: {
    images: Set<Image | Definition>; references: Set<Definition>
  }) {
    if (node.type === 'image') result.images.add(node as Image)
    if ((node.type === 'imageReference' || node.type === 'linkReference') && node.identifier) {
      const definition = definitions.get(node.identifier)
      if (definition) {
        result.references.add(definition)
        if (node.type === 'imageReference') result.images.add(definition)
      }
    }
    for (const child of node.children ?? []) links(child as typeof node, result)
  }

  return (node: Root | Root['children'][number]) => {
    const result = { images: new Set<Image | Definition>(), references: new Set<Definition>() }
    links(node, result)
    return result
  }
}

export function markdownBlocks(markdown: string): ContentBlock[] {
  const parsed = markdownParser.parse(markdown)
  const links = markdownLinks(parsed)
  return parsed.children.flatMap((node, index) => {
    if (node.type === 'definition') return []
    const offset = node.position?.start.offset
    const end = node.position?.end.offset
    const raw = offset === undefined || end === undefined ? toMarkdown(node) : markdown.slice(offset, end)
    const { images, references } = links(node)
    const type = node.type === 'math' ? 'formula' : node.type === 'table' ? 'table' : images.size ? 'image' : 'text'
    const definitions = [...references].map((reference) => toMarkdown(reference))
    const result = block(index + 1, type, [raw, ...definitions].join('\n\n'), raw)
    result.imageUrl = [...images].find((item) => item.url.startsWith('deepread-asset:'))?.url
    if (node.type === 'heading') result.heading = node.depth
    return [result]
  })
}

function withoutRepeatedTitle(blocks: ContentBlock[], title: string) {
  const first = blocks[0]
  if (first?.heading === 1 && first.text.replace(/^#\s+/, '').trim() === title) return blocks.slice(1)
  return blocks
}

export async function importText(store: Storage, title: string, markdown: string) {
  const article = makeArticle('markdown', title.trim())
  article.content = withoutRepeatedTitle(markdownBlocks(markdown), article.title)
  if (!article.content.length) throw new Error('文章正文为空。')
  await store.articles.update((all) => [article, ...all])
  return article
}

async function readLocal(path: string, maximum: number) {
  if ((await stat(path)).size > maximum) throw new Error('文件过大。')
  return readFile(path)
}

async function localizeMarkdown(store: Storage, id: string, path: string, markdown: string) {
  const directory = await realpath(dirname(path))
  const parsed = markdownParser.parse(markdown)
  const changes: { from: number; to: number; value: string }[] = []
  const copied = new Map<string, string | undefined>()
  for (const node of markdownLinks(parsed)(parsed).images) {
    const source = node.url
    const from = node.position?.start.offset
    const to = node.position?.end.offset
    if (from === undefined || to === undefined || /^([a-z][a-z\d+.-]*:|\/|\\)/i.test(source)) continue
    try {
      if (!copied.has(source)) {
        const image = await realpath(resolve(directory, decodeURIComponent(source)))
        const relation = relative(directory, image)
        if (relation.startsWith('..') || isAbsolute(relation)) continue
        copied.set(source, await saveImage(store, id, image, await readLocal(image, 20 * mb)))
      }
      const url = copied.get(source)
      if (url) changes.push({ from, to, value: toMarkdown({ ...node, url }).trimEnd() })
    } catch {
      // Missing images leave their alt text available to the reader.
    }
  }
  for (const change of changes.sort((left, right) => right.from - left.from)) {
    markdown = markdown.slice(0, change.from) + change.value + markdown.slice(change.to)
  }
  return markdown
}

async function putPdf(store: Storage, id: string, bytes: Uint8Array) {
  if (!Buffer.from(bytes.subarray(0, 1024)).includes('%PDF-')) throw new Error('文件不是有效的 PDF。')
  await replaceFile(pdfPath(store, id), bytes)
}

export async function importFile(store: Storage, path: string) {
  const extension = extname(path).toLowerCase()
  if (!['.pdf', '.md', '.markdown', '.txt'].includes(extension)) throw new Error('请选择 PDF、Markdown 或 TXT 文件。')
  const article = makeArticle(extension === '.pdf' ? 'pdf' : 'markdown', basename(path, extension))
  try {
    const bytes = await readLocal(path, extension === '.pdf' ? 100 * mb : 8 * mb)
    if (article.format === 'pdf') {
      await putPdf(store, article.id, bytes)
      article.hasPdf = true
    } else {
      const content = bytes.toString('utf8').replace(/^\uFEFF/, '')
      const title = content.match(/^#\s+([^\r\n]+)/)?.[1]?.trim()
      if (title) article.title = title
      const markdown = await localizeMarkdown(store, article.id, path, content)
      article.content = withoutRepeatedTitle(markdownBlocks(markdown), article.title)
      if (!article.content.length) throw new Error('文章正文为空。')
    }
    await store.articles.update((all) => [article, ...all])
  } catch (error) {
    await rm(join(store.assets, article.id), { recursive: true, force: true })
    throw error
  }
  return article
}

export function arxivId(input: string) {
  let url: URL
  try { url = new URL(input) } catch { throw new Error('请输入有效的 arXiv 链接。') }
  if (url.protocol !== 'https:' || !arxivHost.has(url.hostname) || url.port || url.username || url.password) {
    throw new Error('在线导入仅支持 HTTPS arXiv 摘要页或 HTML 全文链接。')
  }
  const id = url.pathname.match(/^\/(?:abs|html)\/((?:\d{4}\.\d{4,5}|[a-z][a-z.-]+\/\d{7})(?:v[1-9]\d*)?)\/?$/i)?.[1]
  if (!id) throw new Error('无法识别 arXiv 论文编号。')
  return id
}

async function fetchArxiv(url: URL, maximum: number, redirects = 3, signal = AbortSignal.timeout(45000)): Promise<Uint8Array> {
  if (url.protocol !== 'https:' || !arxivHost.has(url.hostname) || url.port || url.username || url.password) {
    throw new Error('arXiv 资源地址不受支持。')
  }
  const response = await fetch(url, { redirect: 'manual', signal })
  if (response.status >= 300 && response.status < 400 && redirects > 0) {
    const location = response.headers.get('location')
    if (location) return fetchArxiv(new URL(location, url), maximum, redirects - 1, signal)
  }
  if (!response.ok || !response.body) throw new Error('arXiv 返回 ' + response.status + '。')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maximum) throw new Error('arXiv 资源过大。')
      chunks.push(value)
    }
  } finally {
    await reader.cancel().catch(() => {})
  }
  return Buffer.concat(chunks, size)
}

const mathTags = [
  'math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'mtext', 'msub', 'msup', 'msubsup',
  'mfrac', 'msqrt', 'mroot', 'munder', 'mover', 'munderover', 'mtable', 'mtr', 'mtd',
  'mspace', 'mstyle', 'mpadded', 'mphantom', 'menclose', 'mfenced'
]

function safeHtml(markup: string) {
  return sanitizeHtml(markup, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags.filter((tag) => tag !== 'a'), 'img', ...mathTags],
    allowedAttributes: {
      img: ['src', 'alt', 'width', 'height'], math: ['display'], td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'], mo: ['stretchy', 'fence', 'separator'], mtable: ['columnalign']
    },
    allowedSchemes: ['deepread-asset'],
    allowProtocolRelative: false,
    nonTextTags: ['style', 'script', 'textarea', 'option', 'annotation', 'annotation-xml', 'svg']
  })
}

export async function parseArxiv(store: Storage, article: Article, markup: string, base: URL) {
  const $ = load(markup)
  const root = $('article').first()
  if (!root.length) throw new Error('arXiv 没有提供可用的 HTML 正文。')
  root.find('nav, script, style, .ltx_page_navbar, .ltx_authors').remove()
  article.title = $('meta[name="citation_title"]').attr('content') || root.find('h1').first().text().trim() || article.title
  root.find('h1').first().remove()

  const elements = root.find('img').toArray()
  const downloaded = new Map<string, Promise<string | undefined>>()
  // Keep the number of simultaneous arXiv asset downloads small.
  for (let i = 0; i < elements.length; i += 4) {
    await Promise.all(elements.slice(i, i + 4).map(async (element) => {
      const image = $(element)
      const source = image.attr('src')
      image.removeAttr('src').removeAttr('srcset')
      if (!source) return
      try {
        const url = new URL(source, base)
        if (!downloaded.has(url.href)) {
          downloaded.set(url.href, fetchArxiv(url, 20 * mb).then((bytes) => saveImage(store, article.id, url.pathname, bytes)))
        }
        const local = await downloaded.get(url.href)
        if (local) image.attr('src', local)
      } catch {
        // Leave the original alternative text in the copy.
      }
    }))
  }

  const blocks = 'h2,h3,h4,h5,h6,p,figure,table,blockquote,ul,ol,pre,.ltx_equationgroup,.ltx_equation,.ltx_table'
  article.content = root.find(blocks).toArray().filter((node) => !$(node).parents(blocks).length).flatMap((node, index) => {
    const element = $(node)
    const heading = /^h[2-6]$/.test(node.name) ? Number(node.name[1]) : undefined
    const type = element.is('.ltx_equationgroup,.ltx_equation') ? 'formula' :
      element.is('table,.ltx_table') ? 'table' : element.is('figure') || element.find('img').length ? 'image' : 'text'
    const html = safeHtml($.html(node))
    const speech = element.find('math').toArray().map((math) => $(math).attr('alttext')).filter(Boolean).join(' ')
    const text = [plainText(html), speech].filter(Boolean).join(' ')
    if (!text && !element.find('img').length) return []
    const result = block(index + 1, type, html, text)
    result.heading = heading
    if (type === 'image') result.imageUrl = element.find('img').first().attr('src')
    return [result]
  })
  if (!article.content.some((part) => part.type === 'text' && part.text.length > 60)) {
    throw new Error('arXiv HTML 正文为空。')
  }
}

export async function finishArxivPdf(store: Storage, article: Article) {
  if (!article.sourceUrl) return
  const id = arxivId(article.sourceUrl)
  try {
    await putPdf(store, article.id, await fetchArxiv(new URL('https://arxiv.org/pdf/' + id), 100 * mb))
    await store.articles.update((all) => all.map((item) => item.id === article.id
      ? { ...item, hasPdf: true, pdfDownload: 'ready' } : item))
    if (!(await store.articles.read()).some((item) => item.id === article.id)) {
      await rm(join(store.assets, article.id), { recursive: true, force: true })
    }
  } catch {
    await patchArticle(store, article.id, (item) => ({ ...item, pdfDownload: 'failed' }))
  }
}

export async function importArxiv(store: Storage, input: string) {
  let id = arxivId(input)
  const article = makeArticle('html', 'arXiv:' + id)
  const existing = (await store.articles.read()).find((item) => item.sourceUrl && arxivId(item.sourceUrl).replace(/v\d+$/, '') === id.replace(/v\d+$/, '') &&
    (!/v\d+$/.test(id) || arxivId(item.sourceUrl) === id))
  if (existing) return existing

  if (!/v\d+$/.test(id)) {
    try {
      const abs = new URL('https://arxiv.org/abs/' + id)
      const metadata = load(Buffer.from(await fetchArxiv(abs, 4 * mb)).toString('utf8'))
      const latest = metadata('meta[name="citation_pdf_url"]').attr('content')?.match(/v[1-9]\d*(?:\.pdf)?$/)?.[0]?.replace('.pdf', '')
        || metadata('.submission-history').text().match(/\[v[1-9]\d*\]/g)?.at(-1)?.slice(1, -1)
      if (latest) id += latest
      article.title = metadata('meta[name="citation_title"]').attr('content') || article.title
    } catch {
      // The full-text and original endpoints can still be available.
    }
  }

  article.sourceUrl = 'https://arxiv.org/abs/' + id
  const html = new URL('https://arxiv.org/html/' + id)
  try {
    await parseArxiv(store, article, Buffer.from(await fetchArxiv(html, 30 * mb)).toString('utf8'), html)
    article.pdfDownload = 'pending'
  } catch {
    article.content = []
    article.format = 'pdf'
    try {
      await putPdf(store, article.id, await fetchArxiv(new URL('https://arxiv.org/pdf/' + id), 100 * mb))
      article.hasPdf = true
      article.pdfDownload = 'ready'
    } catch {
      await rm(join(store.assets, article.id), { recursive: true, force: true })
      throw new Error('无法从 arXiv 下载这篇论文，请核对链接或网络后重试。')
    }
  }
  await store.articles.update((all) => [article, ...all])
  return article
}

export async function installSample(store: Storage) {
  const article = makeArticle('html', 'A Short Guide to Self-Attention')
  const resources = join(app.getAppPath(), 'resources')
  const html = await readFile(join(resources, 'sample.html'), 'utf8')
  article.id = 'deepread-sample-attention'
  await parseArxiv(store, article, html, new URL('https://arxiv.org/'))
  for (const part of article.content) {
    if (part.type === 'image') {
      part.imageUrl = assetUrl(article.id, 'attention-flow.png')
      part.content = part.content.replace('<img ', '<img src="' + part.imageUrl + '" ')
    }
    if (part.type === 'text' && part.text.includes('scaled dot-product attention')) {
      part.hint = { term: 'scaled dot-product attention' }
    }
  }
  await replaceFile(join(store.assets, article.id, 'attention-flow.png'), await readFile(join(resources, 'attention-flow.png')))
  Object.assign(article, {
    summary: '从查询、键、值出发，理解自注意力的计算过程、复杂度及常见变体。',
    tags: ['机器学习', '论文导读'], languageLevel: 'B2', knowledgeDifficulty: 3
  })
  await store.articles.update((all) => [...all, article])
}
