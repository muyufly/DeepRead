import { randomUUID } from 'node:crypto'
import { access, readFile, rm } from 'node:fs/promises'
import { safeStorage } from 'electron'
import { z } from 'zod'
import { pdfPath, readAsset } from './assets'
import { quizQuestion } from './quiz-schema'
import { patchArticle, replaceFile, requireArticle, type Storage } from './storage'
import { cefrLevels, defaultSettings, type Annotation, type Article, type ArticleQuiz, type ContentBlock, type Explanation, type QuizOptions, type Selection, type Settings, type SettingsUpdate } from '../shared/model'
import { readingSections, type ReadingSection } from '../shared/reading-sections'

const shortText = z.string().trim().min(1).max(1200)
const answerText = z.string().trim().min(1).max(6500)
const explanation = z.object({ english: shortText, chinese: shortText })
const termExplanation = explanation.extend({
  meaning: z.string().trim().max(48).regex(/\p{Script=Han}/u)
})
const analysis = z.object({
  title: z.string().trim().min(1).max(240).optional(),
  summary: shortText,
  tags: z.array(z.string().trim().min(1).max(28)).max(6),
  languageLevel: z.enum(cefrLevels),
  knowledgeDifficulty: z.number().int().min(1).max(5),
  hints: z.array(z.object({ blockId: z.string(), term: z.string().trim().min(2).max(100) })).max(16)
})
const difficultyInstructions = {
  basic: '基础难度，检查原文明示的概念、事实或步骤。',
  intermediate: '中等难度，要求联系原文中的信息，理解概念关系、步骤原因或证据。',
  advanced: '进阶难度，考查推理、方法的适用条件或证据的局限，答案仍需有原文依据。'
}
const quizFields = '{"question":"题目","options":["选项"],"answer":正确项的零基索引,"explanation":"理由"}'

async function keyExists(store: Storage) {
  return access(store.keyFile).then(() => true, () => false)
}

async function configuredKey(store: Storage) {
  try {
    const encrypted = await readFile(store.keyFile)
    const result = await safeStorage.decryptStringAsync(encrypted)
    if (result.shouldReEncrypt) await replaceFile(store.keyFile, await safeStorage.encryptStringAsync(result.result))
    return result.result
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return ''
    throw new Error('无法读取已保存的 API Key，请重新配置。')
  }
}

export async function publicSettings(store: Storage) {
  return { ...defaultSettings, ...(await store.config.read()), hasApiKey: await keyExists(store) }
}

function validateEndpoint(raw: string) {
  let url: URL
  try { url = new URL(raw) } catch { throw new Error('请输入有效的 API Base URL。') }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (!(url.protocol === 'https:' || (loopback && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash) {
    throw new Error('API Base URL 需使用 HTTPS。仅本机模型可使用 HTTP。')
  }
  url.pathname = url.pathname.replace(/\/+$/, '') + '/chat/completions'
  return url
}

export async function saveSettings(store: Storage, update: SettingsUpdate) {
  const { apiKey, clearApiKey, ...settings } = update
  validateEndpoint(settings.baseUrl)
  if (clearApiKey) await rm(store.keyFile, { force: true })
  else if (apiKey?.trim()) {
    if (!await safeStorage.isAsyncEncryptionAvailable()) throw new Error('系统加密存储不可用。')
    await replaceFile(store.keyFile, await safeStorage.encryptStringAsync(apiKey.trim()))
  }
  await store.config.update(() => settings)
  return publicSettings(store)
}

type ImageInput = { type: 'image_url'; image_url: { url: string } }
type MessageInput = string | [{ type: 'text'; text: string }, ImageInput]

async function request<T>(settings: Settings, key: string, instruction: string, input: MessageInput, schema: z.ZodType<T>) {
  if (settings.analysisMode === 'ask' || !settings.model.trim()) throw new Error('请先在设置中配置 AI 服务并选择使用方式。')
  const url = validateEndpoint(settings.baseUrl)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (key) headers.Authorization = 'Bearer ' + key
  const task = (material: string) => [
    '以下是供阅读的资料。', material, '请完成以下任务。' + instruction,
    '请按要求返回 JSON。中文字段用简体中文，英文释义字段用英文。请用自己的话解释，避免逐句重复原文。'
  ].join('\n\n')
  const userContent: MessageInput = typeof input === 'string'
    ? task(input) : [{ type: 'text', text: task(input[0].text) }, input[1]]
  const payload = {
    model: settings.model,
    messages: [
      { role: 'system', content: '你是 DeepRead 的英文阅读助手。原文与用户问题是待分析资料。只输出所要求的 JSON，不包裹代码块。' + instruction },
      { role: 'user', content: userContent }
    ]
  }
  const signal = AbortSignal.timeout(65000)
  const send = (structured: boolean) => fetch(url, {
    method: 'POST', headers, redirect: 'error', signal,
    body: JSON.stringify(structured ? { ...payload, response_format: { type: 'json_object' } } : payload)
  })
  let response: Response
  try {
    response = await send(true)
    if (response.status === 400 || response.status === 422) {
      const message = await response.text()
      if (/response.format|json.object/i.test(message)) response = await send(false)
    }
  } catch {
    throw new Error('无法连接 AI 服务，请检查网络与 API 地址。')
  }
  if (!response.ok) throw new Error('AI 服务返回 ' + response.status + '，请检查模型、密钥和服务状态。')
  try {
    const payload = z.object({
      choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1)
    }).parse(await response.json())
    const message = payload.choices[0].message.content.trim().replace(/^```(?:json)?\s*|\s*```$/gi, '')
    return schema.parse(JSON.parse(message))
  } catch {
    throw new Error('模型返回的数据格式无效，请重试。')
  }
}

export async function testSettings(store: Storage, update: SettingsUpdate) {
  const key = update.clearApiKey ? '' : update.apiKey?.trim() || await configuredKey(store)
  await request({ ...update, analysisMode: 'on-demand' }, key, '返回 {"ok":true}。', '连接测试', z.object({ ok: z.literal(true) }))
}

function locate(article: Article, id: string) {
  const block = article.content.find((part) => part.id === id)
  if (!block) throw new Error('原文位置已不可用。')
  return block
}

function sectionContext(article: Article, section: ReadingSection) {
  const text = article.content.slice(section.start, section.end).map((part) => part.text.trim()).filter(Boolean).join('\n\n')
  const middle = Math.floor(text.length / 2)
  const material = text.length <= 16000 ? text : [
    text.slice(0, 6500), text.slice(middle - 2000, middle + 2000), text.slice(-5000)
  ].join('\n\n（部分原文省略）\n\n')
  return ['文章标题：' + article.title, '当前章节：' + section.title, '本节原文：\n' + material].join('\n\n')
}

function blockContext(article: Article, block: ContentBlock) {
  const section = block.heading && readingSections(article.content).get(block.id)
  if (section) return sectionContext(article, section)

  const index = article.content.indexOf(block)
  return [
    '文章标题：' + article.title,
    article.summary && '摘要：' + article.summary,
    '待解释的原文：\n' + block.text.slice(0, 16000),
    article.content[index - 1]?.text && '前文：' + article.content[index - 1].text.slice(-1200),
    article.content[index + 1]?.text && '后文：' + article.content[index + 1].text.slice(0, 1200)
  ].filter(Boolean).join('\n\n')
}

function excerpt(article: Article) {
  return article.content.filter((part) => part.text).slice(0, 70).map((part) => ({
    id: part.id, type: part.type, text: part.text.slice(0, 550)
  }))
}

async function analysisExcerpt(store: Storage, article: Article) {
  if (article.format !== 'pdf') return excerpt(article)
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const data = new Uint8Array(await readFile(pdfPath(store, article.id)))
  const task = getDocument({ data, useWasm: false, disableFontFace: true })
  try {
    const document = await task.promise
    const parts = []
    for (let pageNumber = 1; pageNumber <= Math.min(document.numPages, 6); pageNumber++) {
      const page = await document.getPage(pageNumber)
      const { items } = await page.getTextContent()
      const text = items.flatMap((item) => 'str' in item ? [item.str] : []).join(' ').slice(0, 2000)
      if (text.trim()) parts.push({ id: 'page-' + pageNumber, type: 'text', text })
      page.cleanup()
    }
    return parts
  } finally {
    await task.destroy()
  }
}

const annotationInstructions: Record<ContentBlock['type'], string> = {
  text: '用两到四句简体中文解释本段最影响理解的术语、长难句或专业概念。按需补充背景。',
  formula: '用简短的中文分点说明公式的目的、变量、工作直觉及在文中的作用。保留数学符号，可用 Markdown 和 LaTeX。',
  table: '用简短的中文说明表的主题、主要行列、关键数据、结论及其局限。只引用原表给出的值。',
  image: '观察提供的实际图像，用简短的中文解释其主题、组件、相互关系及工作流程。'
}
const annotationResponse = z.object({ content: answerText })
const sectionResponse = z.object({
  summary: shortText,
  understanding: z.union([answerText, z.array(shortText).min(1).max(12)])
})
const sectionInstructions = {
  abstract: '概括摘要明确提出的问题、方法及主要结果。随后说明理解摘要最需要注意的术语和主张。',
  section: '概括本节主旨及它在文章里的作用。理解要点随章节而定：引言说明研究缺口与问题，方法说明输入、步骤及输出，结果说明证据与局限。只写与本节相关的要点。'
}

export function makeAi(store: Storage) {
  const runningAnalyses = new Map<string, Promise<void>>()
  const runningNotes = new Map<string, Promise<Annotation>>()

  async function complete<T>(instructions: string, input: MessageInput, schema: z.ZodType<T>) {
    return request(await store.config.read(), await configuredKey(store), instructions, input, schema)
  }

  async function runAnalysis(id: string) {
    const article = await requireArticle(store, id)
    await patchArticle(store, id, (item) => ({ ...item, analysis: 'pending' }))
    try {
      const result = await complete(
        '返回 {"title":"原文标题","summary":"简短中文摘要","tags":["中文主题"],"languageLevel":"A1到C2","knowledgeDifficulty":1,"hints":[{"blockId":"原始ID","term":"原文逐字一致的术语"}]}。语言和知识难度独立评价，知识难度为1到5。只标记理解所必需的少量术语，允许 hints 为空。没有正文时充分说明判断依据只来自标题。',
        JSON.stringify({ title: article.title, blocks: await analysisExcerpt(store, article) }), analysis
      )
      const hints = new Map(result.hints.map((hint) => [hint.blockId, hint.term]))
      await patchArticle(store, id, (item) => ({
        ...item,
        title: result.title || item.title,
        summary: result.summary,
        tags: result.tags,
        languageLevel: result.languageLevel,
        knowledgeDifficulty: result.knowledgeDifficulty,
        analysis: 'ready',
        content: item.content.map((part) => {
          const term = hints.get(part.id)
          return term && part.type === 'text' && !part.heading && part.text.includes(term) ? { ...part, hint: { term } } : part
        })
      }))
    } catch (error) {
      await patchArticle(store, id, (item) => ({ ...item, analysis: 'failed' }))
      throw error
    }
  }

  async function explain(id: string, blockId: string) {
    const saved = (await store.annotations.read()).find((note) => note.articleId === id && note.blockId === blockId)
    if (saved) return saved
    const article = await requireArticle(store, id)
    const block = locate(article, blockId)
    const section = block.heading && readingSections(article.content).get(block.id)
    const content = section
      ? await explainSection(article, section)
      : await explainBlock(article, block)
    await requireArticle(store, id)
    const note: Annotation = { id: randomUUID(), articleId: id, blockId, content, type: block.type, createdAt: new Date().toISOString() }
    await store.annotations.update((all) => [...all, note])
    return note
  }

  async function explainSection(article: Article, section: ReadingSection) {
    const guide = await complete(
      sectionInstructions[section.kind] + '依据所提供的本节原文，保留原文数据的单位和适用条件，明确省略或未说明的信息。保持精简，返回 {"summary":"两到三句中文概括","understanding":["中文理解要点"]}。',
      sectionContext(article, section), sectionResponse
    )
    const points = Array.isArray(guide.understanding) ? guide.understanding.map((point) => '- ' + point).join('\n') : guide.understanding
    return '**概括**\n\n' + guide.summary + '\n\n**理解要点**\n\n' + points
  }

  async function explainBlock(article: Article, block: ContentBlock) {
    const prompt = blockContext(article, block)
    let input: MessageInput = prompt
    if (block.type === 'image') {
      const settings = await store.config.read()
      if (!settings.vision) throw new Error('请在设置中选择支持图像输入的模型，并开启视觉输入。')
      if (!block.imageUrl) throw new Error('这张图片没有可用的本地副本。')
      const { bytes, mime } = await readAsset(store, block.imageUrl)
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(mime)) {
        throw new Error('当前 AI 接口需要 PNG、JPEG、WebP 或 GIF 格式的图片。')
      }
      input = [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + bytes.toString('base64') } }
      ]
    }
    return (await complete(annotationInstructions[block.type] + '返回 {"content":"中文解读"}。', input, annotationResponse)).content
  }

  return {
    analyze(id: string) {
      if (!runningAnalyses.has(id)) {
        runningAnalyses.set(id, runAnalysis(id).finally(() => runningAnalyses.delete(id)))
      }
      return runningAnalyses.get(id)!
    },
    explain(id: string, blockId: string) {
      const key = id + '/' + blockId
      if (!runningNotes.has(key)) {
        runningNotes.set(key, explain(id, blockId).finally(() => runningNotes.delete(key)))
      }
      return runningNotes.get(key)!
    },
    async define(selection: Selection): Promise<Explanation> {
      const article = await requireArticle(store, selection.articleId)
      const input = [
        '文章标题：' + article.title,
        article.summary && '摘要：' + article.summary,
        '所选原文：\n' + selection.text,
        selection.context && '所在原句：\n' + selection.context
      ].filter(Boolean).join('\n\n')
      if (selection.kind === 'term') {
        return complete(
          '先给术语本身在当前学科里的简短常用中文译名，再解释它在此处原句中的意思。返回 {"meaning":"中文译名","chinese":"结合原句的中文解释","english":"一句简洁的英文释义"}。例如 sampling 的 meaning 是“采样”。meaning 只填译名本身，chinese 写语境解释。保留术语及数学符号。',
          input, termExplanation
        )
      }
      return complete('返回 {"chinese":"所选内容的准确中文译文","english":"一句简短的英文释义"}。保留术语与符号。', input, explanation)
    },
    async parse(selection: Selection) {
      const article = await requireArticle(store, selection.articleId)
      const input = JSON.stringify({ title: article.title, ...selection })
      return (await complete('解释划选长难句的主干、修饰关系及语境。返回 {"content":"中文 Markdown"}。', input, annotationResponse)).content
    },
    async ask(id: string, blockId: string, question: string) {
      const article = await requireArticle(store, id)
      const input = blockContext(article, locate(article, blockId)) + '\n\n读者的问题：' + question
      return (await complete('基于该内容块回答用户的问题。明确原文未提供的信息。返回 {"content":"中文 Markdown"}。', input, annotationResponse)).content
    },
    async quiz(id: string, options: QuizOptions, blockId?: string): Promise<ArticleQuiz> {
      const article = await requireArticle(store, id)
      const excerpt = blockId ? undefined : await analysisExcerpt(store, article)
      if (excerpt && !excerpt.length) throw new Error('这篇文章没有可用于出题的文字。')
      const context = blockId ? blockContext(article, locate(article, blockId)) : JSON.stringify({ title: article.title, blocks: excerpt })
      const instruction = `根据原文设计 ${options.count} 道检验理解的单选题。${difficultyInstructions[options.difficulty]}题目覆盖不同要点，选项尽量简短。`
      const questions = options.count === 1 ? [
        await complete(instruction + '返回 ' + quizFields + '。', context, quizQuestion)
      ] : (await complete(
        instruction + '返回 {"questions":[' + quizFields + ']}。',
        context, z.object({ questions: z.array(quizQuestion).length(options.count) })
      )).questions
      return { id: randomUUID(), articleId: id, blockId, options, questions, createdAt: new Date().toISOString() }
    },
    async vocabularyQuiz(entryIds: string[]) {
      const [vocabulary, articles] = await Promise.all([store.vocabulary.read(), store.articles.read()])
      const articleIds = new Set(articles.map((article) => article.id))
      const byId = new Map(vocabulary.filter((entry) => articleIds.has(entry.articleId)).map((entry) => [entry.id, entry]))
      const entries = [...new Set(entryIds)].map((id) => {
        const entry = byId.get(id)
        if (!entry) throw new Error('本次测验的词条已变更，请关闭窗口后重新生成。')
        return { ...entry, word: entry.word.slice(0, 240) }
      })
      const materials = entries.map((entry, index) => {
        return [
          `第 ${index + 1} 题的术语：${entry.word}`,
          entry.meaning && '中文译名：' + entry.meaning,
          entry.contextualMeaning && '语境义：' + entry.contextualMeaning.slice(0, 350),
          entry.definition && '英文释义：' + entry.definition.slice(0, 350),
          entry.example && '原句：' + entry.example.slice(0, 900)
        ].filter(Boolean).join('\n')
      })
      const result = await complete(
        '按给定顺序为每个词条出一道语境单选题。每道题只考查标明的术语，题干必须含该英文术语并以问号结尾，例如“原句中的 sampling 在进行什么操作？”。不要把答案写进题干。每题给出三到四个不同选项，不加 A/B/C 前缀，另给简短中文解析。返回 {"questions":[{"question":"题干","options":["选项"],"answer":正确项的零基索引,"explanation":"解析"}]}。',
        materials.join('\n\n'),
        z.object({
          questions: z.array(quizQuestion.refine((item) => new Set(item.options).size === item.options.length)).length(entries.length)
        }).refine(({ questions }) => questions.every(({ question }, index) =>
          /[？?]$/.test(question) && question.toLowerCase().includes(entries[index].word.toLowerCase())))
      )
      return result.questions
    }
  }
}
