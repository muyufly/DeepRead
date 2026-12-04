import { randomUUID } from 'node:crypto'
import { access, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { z } from 'zod'
import { articleIdPattern, pdfPath } from './assets'
import { makeAi, publicSettings, saveSettings, testSettings } from './ai'
import { finishArxivPdf, importArxiv, importFile, importText, installSample } from './import'
import { articleQuiz, quizOptions } from './quiz-schema'
import { patchArticle, replaceFile, requireArticle, type Storage } from './storage'
import { defaultQuizOptions, masteryLevels, readingModes, vocabularyQuizLimit, type Article, type ArticleQuizGroup, type ArticleSummary, type Selection } from '../shared/model'
import { quizScope } from '../shared/quiz-scope'

const id = z.string().regex(articleIdPattern)
const blockId = z.string().min(1).max(75)
const progress = z.number().finite().min(0).max(1)
const location = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('flow'), blockId, offset: z.number().nonnegative(), end: z.number().nonnegative().optional() }),
  z.object({ kind: z.literal('pdf'), page: z.number().int().min(1), offset: z.number().nonnegative(), end: z.number().nonnegative().optional() })
])
const selection = z.object({
  articleId: id, location, text: z.string().trim().min(1).max(12000),
  context: z.string().max(22000), kind: z.enum(['term', 'passage'])
})
const explanation = z.object({
  meaning: z.string().trim().min(1).max(48).optional(), english: z.string().max(1500), chinese: z.string().max(1500)
})
const sources = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('file') }),
  z.object({ kind: z.literal('text'), title: z.string().trim().min(1).max(240), text: z.string().trim().min(1).max(5_000_000) }),
  z.object({ kind: z.literal('arxiv'), url: z.string().trim().url().max(1600) })
])
const settings = z.object({
  baseUrl: z.string().trim().min(1).max(2048),
  model: z.string().trim().max(240),
  vision: z.boolean(),
  analysisMode: z.enum(['ask', 'automatic', 'on-demand']),
  quizDefaults: quizOptions.default(defaultQuizOptions),
  fontSize: z.number().min(14).max(34),
  lineHeight: z.number().min(1.3).max(2.4),
  theme: z.enum(['light', 'dark', 'system']),
  apiKey: z.string().max(2500).optional(),
  clearApiKey: z.boolean().optional()
})

function summary({ content: _content, ...article }: Article): ArticleSummary {
  return article
}

function localDate() {
  const now = new Date()
  return [
    now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-')
}

function changed(articleId: string) {
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send('article:changed', articleId)
}

function locationMatches(left: Selection['location'], right: Selection['location']) {
  if (left.offset !== right.offset) return false
  if (left.kind === 'flow' && right.kind === 'flow') return left.blockId === right.blockId
  return left.kind === 'pdf' && right.kind === 'pdf' && left.page === right.page
}

export async function registerIpc(store: Storage) {
  const ai = makeAi(store)
  const seededPath = join(store.assets, 'sample-installed')
  if (!await access(seededPath).then(() => true, () => false)) {
    const articles = await store.articles.read()
    if (!articles.some((article) => article.id === 'deepread-sample-attention')) await installSample(store)
    await replaceFile(seededPath, '1')
  }

  async function background(article: Article, automatic: boolean) {
    const settings = await store.config.read()
    if (automatic && settings.analysisMode === 'automatic') {
      void ai.analyze(article.id).catch(() => {}).finally(() => changed(article.id))
    }
    if (article.pdfDownload === 'pending') {
      void finishArxivPdf(store, article).catch(() => {}).finally(() => changed(article.id))
    }
  }

  for (const article of await store.articles.read()) {
    void background(article, article.analysis === 'pending').catch(() => {})
  }

  ipcMain.handle('article:list', async () => (await store.articles.read()).map(summary))
  ipcMain.handle('article:get', (_event, value: unknown) => requireArticle(store, id.parse(value)))
  ipcMain.handle('article:import', async (event, value: unknown) => {
    const source = sources.parse(value)
    let article: Article
    if (source.kind === 'file') {
      const window = BrowserWindow.fromWebContents(event.sender)
      if (!window) throw new Error('无法打开文件选择器。')
      const picked = await dialog.showOpenDialog(window, {
        title: '导入文章', properties: ['openFile'],
        filters: [{ name: '文章文档', extensions: ['pdf', 'md', 'markdown', 'txt'] }]
      })
      if (picked.canceled || !picked.filePaths[0]) return null
      article = await importFile(store, picked.filePaths[0])
    } else if (source.kind === 'text') {
      article = await importText(store, source.title, source.text)
    } else {
      article = await importArxiv(store, source.url)
    }
    void background(article, !article.analysis).catch(() => {})
    changed(article.id)
    return summary(article)
  })
  ipcMain.handle('article:delete', async (_event, value: unknown) => {
    const articleId = id.parse(value)
    await store.articles.update((all) => all.filter((item) => item.id !== articleId))
    await Promise.all([
      store.annotations.update((all) => all.filter((item) => item.articleId !== articleId)),
      store.quizzes.update((all) => all.filter((item) => item.articleId !== articleId)),
      store.vocabulary.update((all) => all.filter((item) => item.articleId !== articleId)),
      rm(join(store.assets, articleId), { recursive: true, force: true })
    ])
    changed(articleId)
  })
  ipcMain.handle('article:mode', (_event, value: unknown, mode: unknown) => {
    const readingMode = z.enum(readingModes).parse(mode)
    return patchArticle(store, id.parse(value), (article) => ({ ...article, readingMode }))
  })
  ipcMain.handle('article:rate', (_event, value: unknown, rate: unknown) => {
    const rating = z.number().int().min(1).max(5).parse(rate)
    return patchArticle(store, id.parse(value), (article) => ({ ...article, rating }))
  })
  ipcMain.handle('article:pdf', async (_event, value: unknown) => {
    const article = await requireArticle(store, id.parse(value))
    if (!article.hasPdf) throw new Error('PDF 原件尚不可用。')
    return new Uint8Array(await readFile(pdfPath(store, article.id)))
  })
  ipcMain.handle('article:original', async (_event, value: unknown) => {
    const article = await requireArticle(store, id.parse(value))
    if (article.pdfDownload !== 'failed') throw new Error('当前无需重新下载 PDF。')
    await patchArticle(store, article.id, (item) => ({ ...item, pdfDownload: 'pending' }))
    changed(article.id)
    await finishArxivPdf(store, article)
    changed(article.id)
  })

  ipcMain.handle('annotation:list', async (_event, value: unknown) => {
    const article = await requireArticle(store, id.parse(value))
    return (await store.annotations.read()).filter((item) => item.articleId === article.id)
  })
  ipcMain.handle('annotation:explain', (_event, value: unknown, target: unknown) => ai.explain(id.parse(value), blockId.parse(target)))

  ipcMain.handle('vocabulary:list', async () => {
    const articles = new Set((await store.articles.read()).map((article) => article.id))
    return (await store.vocabulary.read()).filter((entry) => articles.has(entry.articleId))
  })
  ipcMain.handle('vocabulary:save', async (_event, value: unknown, result: unknown) => {
    const selected = selection.parse(value)
    const definition = explanation.optional().parse(result)
    const article = await requireArticle(store, selected.articleId)
    const same = (entry: Awaited<ReturnType<typeof store.vocabulary.read>>[number]) =>
      entry.articleId === article.id && entry.word === selected.text && locationMatches(entry.location, selected.location)
    const entries = await store.vocabulary.update((all) => {
      const match = all.find(same)
      if (match && !definition) return all
      const lexical = {
        definition: definition?.english || '', contextualMeaning: definition?.chinese || '',
        ...(definition?.meaning ? { meaning: definition.meaning } : {})
      }
      if (match) return all.map((entry) => entry.id === match.id ? { ...entry, ...lexical } : entry)
      return [{
        id: randomUUID(), articleId: article.id, articleTitle: article.title,
        location: selected.location, word: selected.text, ...lexical, example: selected.context,
        mastery: 'new', createdAt: new Date().toISOString()
      }, ...all]
    })
    return entries.find(same)!
  })
  ipcMain.handle('vocabulary:update', async (_event, value: unknown, level: unknown) => {
    const entryId = id.parse(value)
    const mastery = z.enum(masteryLevels).parse(level)
    await store.vocabulary.update((all) => all.map((item) => item.id === entryId ? { ...item, mastery } : item))
  })
  ipcMain.handle('vocabulary:delete', async (_event, value: unknown) => {
    const entryId = id.parse(value)
    await store.vocabulary.update((all) => all.filter((item) => item.id !== entryId))
  })
  ipcMain.handle('reading:list', () => store.reading.read())
  ipcMain.handle('reading:position', async (_event, value: unknown, selected: unknown, ratio: unknown) => {
    const articleId = id.parse(value)
    const anchor = location.parse(selected)
    const amount = progress.parse(ratio)
    await patchArticle(store, articleId, (article) => ({
      ...article, progress: amount, lastReadAt: new Date().toISOString(),
      status: article.status === 'complete' || amount >= 0.99 ? 'complete' : 'reading',
      ...(anchor.kind === 'flow' ? { lastBlockId: anchor.blockId, position: anchor } : { lastPdfPosition: anchor })
    }))
  })
  ipcMain.handle('reading:record', async (event, value: unknown, duration: unknown) => {
    const articleId = id.parse(value)
    const seconds = z.number().int().min(1).max(30).parse(duration)
    const window = BrowserWindow.fromWebContents(event.sender)
    if (!window?.isFocused() || window.isMinimized()) return
    await requireArticle(store, articleId)
    const date = localDate()
    await store.reading.update((all) => {
      const previous = all.find((record) => record.date === date)
      if (!previous) return [...all, { date, duration: seconds, articleIds: [articleId] }]
      return all.map((record) => record.date === date ? {
        date, duration: record.duration + seconds, articleIds: [...new Set([...record.articleIds, articleId])]
      } : record)
    })
  })

  ipcMain.handle('ai:analyze', async (_event, value: unknown) => {
    const articleId = id.parse(value)
    try { await ai.analyze(articleId) } finally { changed(articleId) }
  })
  ipcMain.handle('ai:define', async (_event, value: unknown) => {
    const selected = selection.parse(value)
    const result = await ai.define(selected)
    const present = (await store.vocabulary.read()).some((entry) => entry.articleId === selected.articleId &&
      entry.word === selected.text && locationMatches(entry.location, selected.location))
    if (present) {
      await store.vocabulary.update((all) => all.map((entry) => entry.articleId === selected.articleId &&
        entry.word === selected.text && locationMatches(entry.location, selected.location)
        ? { ...entry, definition: result.english, contextualMeaning: result.chinese, ...(result.meaning ? { meaning: result.meaning } : {}) }
        : entry))
    }
    return result
  })
  ipcMain.handle('ai:parse', (_event, value: unknown) => ai.parse(selection.parse(value)))
  ipcMain.handle('ai:ask', (_event, value: unknown, target: unknown, question: unknown) =>
    ai.ask(id.parse(value), blockId.parse(target), z.string().trim().min(1).max(2400).parse(question)))
  ipcMain.handle('ai:quiz', (_event, value: unknown, options: unknown, target: unknown) =>
    ai.quiz(id.parse(value), quizOptions.parse(options), blockId.optional().parse(target)))
  ipcMain.handle('ai:vocabulary-quiz', (_event, value: unknown) =>
    ai.vocabularyQuiz(z.array(id).min(1).max(vocabularyQuizLimit).parse(value)))

  ipcMain.handle('quiz-archive:groups', async () => {
    const [articles, quizzes] = await Promise.all([store.articles.read(), store.quizzes.read()])
    const byId = new Map(articles.map((article) => [article.id, article]))
    const groups = new Map<string, ArticleQuizGroup>()
    for (const quiz of quizzes) {
      const article = byId.get(quiz.articleId)
      if (!article) continue
      const set = { quiz, scope: quizScope(article.content, quiz.blockId) }
      const group = groups.get(article.id)
      if (group) group.sets.push(set)
      else groups.set(article.id, { articleId: article.id, title: article.title, sets: [set] })
    }
    return [...groups.values()]
  })
  ipcMain.handle('quiz-archive:list', async (_event, value: unknown) => {
    const article = await requireArticle(store, id.parse(value))
    return (await store.quizzes.read()).filter((quiz) => quiz.articleId === article.id)
  })
  ipcMain.handle('quiz-archive:save', async (_event, value: unknown) => {
    const quiz = articleQuiz.parse(value)
    const article = await requireArticle(store, quiz.articleId)
    if (quiz.blockId && !article.content.some((block) => block.id === quiz.blockId)) {
      throw new Error('测验对应的原文位置已不可用。')
    }
    await store.quizzes.update((all) => all.some((item) => item.id === quiz.id) ? all : [quiz, ...all])
  })
  ipcMain.handle('quiz-archive:delete', async (_event, value: unknown, quizId: unknown) => {
    const articleId = id.parse(value)
    const target = z.uuid().parse(quizId)
    await store.quizzes.update((all) => all.filter((quiz) => quiz.articleId !== articleId || quiz.id !== target))
  })

  ipcMain.handle('settings:get', () => publicSettings(store))
  ipcMain.handle('settings:update', (_event, value: unknown) => saveSettings(store, settings.parse(value)))
  ipcMain.handle('settings:test', (_event, value: unknown) => testSettings(store, settings.parse(value)))
}
