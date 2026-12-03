import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Annotation, Article, ArticleQuiz, ReadingRecord, Settings, Vocabulary } from '../shared/model'
import { defaultSettings } from '../shared/model'

export async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return fallback
    throw error
  }
}

export async function replaceFile(file: string, data: string | Uint8Array): Promise<void> {
  const temporary = file + '.' + randomUUID() + '.tmp'
  await mkdir(dirname(file), { recursive: true })
  try {
    await writeFile(temporary, data)
    await rename(temporary, file)
  } finally {
    await rm(temporary, { force: true })
  }
}

export class JsonFile<T> {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private path: string, private initial: T) {}

  async read(): Promise<T> {
    await this.queue
    return readJson(this.path, this.initial)
  }

  update(updateValue: (previous: T) => T): Promise<T> {
    const next = this.queue.then(async () => {
      const value = updateValue(await readJson(this.path, this.initial))
      await replaceFile(this.path, JSON.stringify(value, null, 2) + '\n')
      return value
    })
    this.queue = next.catch(() => {})
    return next
  }
}

export function makeStorage(root: string) {
  const data = (name: string) => join(root, 'data', name + '.json')
  return {
    articles: new JsonFile<Article[]>(data('articles'), []),
    annotations: new JsonFile<Annotation[]>(data('annotations'), []),
    quizzes: new JsonFile<ArticleQuiz[]>(data('quizzes'), []),
    vocabulary: new JsonFile<Vocabulary[]>(data('vocabulary'), []),
    reading: new JsonFile<ReadingRecord[]>(data('reading-records'), []),
    config: new JsonFile<Settings>(join(root, 'config.json'), defaultSettings),
    keyFile: join(root, 'secrets.enc'),
    assets: join(root, 'assets')
  }
}

export type Storage = ReturnType<typeof makeStorage>

export async function requireArticle(store: Storage, id: string): Promise<Article> {
  const article = (await store.articles.read()).find((item) => item.id === id)
  if (!article) throw new Error('这篇文章已从书架移除。')
  return article
}

export async function patchArticle(store: Storage, id: string, changes: (item: Article) => Article) {
  await store.articles.update((all) => all.map((article) => article.id === id ? changes(article) : article))
}
