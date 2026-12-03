import { useCallback, useEffect, useState } from 'react'
import { ArrowUpRight, Search, Trash2 } from 'lucide-react'
import { masteryLevels, vocabularyQuizLimit, type Mastery, type Vocabulary as Entry } from '../../shared/model'
import { Button } from './ui/button'
import { QuizDialog } from './quiz-dialog'
import { errorMessage } from '@/lib/utils'

const labels = { new: '未掌握', learning: '学习中', mastered: '已掌握' }

export function Vocabulary({ open }: { open(entry: Entry): void }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState<Mastery | ''>('')
  const [feedback, setFeedback] = useState('')
  const [quizEntries, setQuizEntries] = useState<string[]>()
  const generateQuiz = useCallback(() => window.deepread.ai.vocabularyQuiz(quizEntries ?? []), [quizEntries])
  const load = () => window.deepread.vocabulary.list().then(setEntries).catch((error) => setFeedback(errorMessage(error)))
  useEffect(() => { void load() }, [])

  const visible = entries.filter((entry) => (!level || entry.mastery === level) &&
    [entry.word, entry.meaning, entry.definition, entry.contextualMeaning, entry.articleTitle].join(' ').toLowerCase().includes(query.trim().toLowerCase()))

  async function update(action: () => Promise<void>) {
    try { await action(); await load() } catch (error) { setFeedback(errorMessage(error)) }
  }

  return <main className="workspace">
    <header className="page-title"><h1>生词本</h1>
      <Button disabled={!visible.length} onClick={() => setQuizEntries(visible.slice(0, vocabularyQuizLimit).map((entry) => entry.id))}>
        生成测验
      </Button>
    </header>
    <div className="section-head"><span>{visible.length} 个词条</span><div className="filters">
      <label className="search"><Search size={16} /><input aria-label="搜索生词" placeholder="搜索词条或文章" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <select aria-label="掌握程度筛选" value={level} onChange={(event) => setLevel(event.target.value as Mastery | '')}>
        <option value="">全部掌握程度</option>{masteryLevels.map((item) => <option value={item} key={item}>{labels[item]}</option>)}
      </select>
    </div></div>
    {feedback && <p className="feedback" role="alert">{feedback}</p>}
    {!visible.length ? <p className="empty">{entries.length ? '没有匹配的词条。' : '阅读时点击释义卡上的书签，收藏需要回顾的术语。'}</p> :
      <ul className="vocabulary-list">{visible.map((entry) => <li key={entry.id}>
        <div>
          <h2>{entry.word}</h2>
          {entry.meaning && <p><strong>{entry.meaning}</strong></p>}
          {entry.contextualMeaning && <p>{entry.contextualMeaning}</p>}
          {entry.definition && <p className="muted">{entry.definition}</p>}
          <blockquote>{entry.example}</blockquote>
          <button className="source-link" onClick={() => open(entry)}>{entry.articleTitle} <ArrowUpRight size={13} /></button>
          <span className="vocabulary-date">{new Date(entry.createdAt).toLocaleDateString('zh-CN')}</span>
        </div>
        <div className="word-actions">
          <select aria-label={entry.word + '掌握程度'} value={entry.mastery} onChange={(event) => {
            const value = event.target.value as Mastery
            void update(() => window.deepread.vocabulary.update(entry.id, value))
          }}>{masteryLevels.map((item) => <option value={item} key={item}>{labels[item]}</option>)}</select>
          <Button variant="ghost" size="icon" aria-label={'删除 ' + entry.word} onClick={() => void update(() => window.deepread.vocabulary.delete(entry.id))}><Trash2 size={16} /></Button>
        </div>
      </li>)}</ul>}
    {quizEntries && <QuizDialog title="生词测验" description={`本次使用当前列表的 ${quizEntries.length} 个词条出题。`}
      generate={generateQuiz} close={() => setQuizEntries(undefined)} />}
  </main>
}
