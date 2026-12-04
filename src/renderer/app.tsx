import { useCallback, useEffect, useState } from 'react'
import { BookOpen, LibraryBig, List, ListChecks, Settings } from 'lucide-react'
import type { Article, ArticleSummary, Location, PublicSettings, ReadingRecord, Vocabulary as Word } from '../shared/model'
import { Library } from './components/library'
import { Reader } from './components/reader'
import { QuizArchive, type QuizArchiveFilters } from './components/quiz-archive'
import { SettingsPage } from './components/settings'
import { Vocabulary } from './components/vocabulary'
import { errorMessage } from '@/lib/utils'

export function App() {
  const [page, setPage] = useState<'library' | 'vocabulary' | 'quizzes' | 'settings'>('library')
  const [quizFilters, setQuizFilters] = useState<QuizArchiveFilters>({ query: '', difficulty: '', order: 'newest' })
  const [articles, setArticles] = useState<ArticleSummary[]>([])
  const [records, setRecords] = useState<ReadingRecord[]>([])
  const [settings, setSettings] = useState<PublicSettings>()
  const [reading, setReading] = useState<{ article: Article; jump?: Location }>()
  const [error, setError] = useState('')
  const refresh = useCallback(async () => {
    const [library, calendar] = await Promise.all([window.deepread.article.list(), window.deepread.reading.list()])
    setArticles(library)
    setRecords(calendar)
  }, [])

  useEffect(() => {
    const load = async () => {
      try {
        await refresh()
        setSettings(await window.deepread.settings.get())
      } catch (error) { setError(errorMessage(error)) }
    }
    void load()
    return window.deepread.article.onChanged((id) => {
      void refresh().catch((error) => setError(errorMessage(error)))
      if (reading?.article.id === id) {
        void window.deepread.article.get(id).then((article) => setReading((current) => current?.article.id === id
          ? { ...current, article } : current)).catch((error) => setError(errorMessage(error)))
      }
    })
  }, [refresh, reading?.article.id])

  useEffect(() => { document.documentElement.dataset.theme = settings?.theme ?? 'light' }, [settings?.theme])

  async function open(id: string, jump?: Location) {
    try {
      setError('')
      setReading({ article: await window.deepread.article.get(id), jump })
    } catch (error) { setError(errorMessage(error)) }
  }

  function showSource(entry: Word) {
    void open(entry.articleId, entry.location)
  }

  if (reading && settings) return <Reader key={reading.article.id} article={reading.article} jump={reading.jump}
    settings={settings} onSettings={setSettings} backLabel={page === 'quizzes' ? '题组' : '书架'} goBack={() => {
      setReading(undefined)
      if (page !== 'quizzes') setPage('library')
      void refresh().catch((error) => setError(errorMessage(error)))
    }} />

  return <div className="shell">
    <aside className="workspace-sidebar">
      <div className="wordmark"><BookOpen size={21} strokeWidth={1.7} /> DeepRead</div>
      <nav aria-label="主导航">
        <button aria-current={page === 'library' ? 'page' : undefined} onClick={() => setPage('library')}><LibraryBig size={17} /> 书架</button>
        <button aria-current={page === 'vocabulary' ? 'page' : undefined} onClick={() => setPage('vocabulary')}><List size={18} /> 生词本</button>
        <button aria-current={page === 'quizzes' ? 'page' : undefined} onClick={() => setPage('quizzes')}><ListChecks size={18} /> 题组</button>
        <button aria-current={page === 'settings' ? 'page' : undefined} onClick={() => setPage('settings')}><Settings size={17} /> 设置</button>
      </nav>
    </aside>
    <div className="workspace-scroll">
      {error && <p role="alert" className="shell-feedback">{error}</p>}
      {settings ? page === 'library'
        ? <Library articles={articles} records={records} open={(id) => void open(id)} refresh={refresh} />
        : page === 'vocabulary' ? <Vocabulary open={showSource} />
          : page === 'quizzes' ? <QuizArchive filters={quizFilters} onFilters={setQuizFilters} openSource={(quiz) => void open(quiz.articleId,
            quiz.blockId ? { kind: 'flow', blockId: quiz.blockId, offset: 0 } : undefined)} />
            : <SettingsPage current={settings} onSave={setSettings} />
        : !error && <p className="empty">正在打开书架…</p>}
    </div>
  </div>
}
