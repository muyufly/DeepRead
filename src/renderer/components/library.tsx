import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { BookOpen, FileText, Link2, MoreHorizontal, Plus, Search, Star } from 'lucide-react'
import type { ArticleSummary, ImportSource, ReadingRecord } from '../../shared/model'
import { checkInSeconds } from '../../shared/model'
import { dateKey, errorMessage } from '@/lib/utils'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'

const states = { unread: '未读', reading: '阅读中', complete: '已完成' }

function Statistics({ records, articles }: { records: ReadingRecord[]; articles: ArticleSummary[] }) {
  const byDate = new Map(records.map((record) => [record.date, record.duration]))
  const today = new Date()
  const elapsed = records.reduce((sum, record) => sum + record.duration, 0)
  const read = new Set(records.flatMap((record) => record.articleIds))
  for (const article of articles) if (article.lastReadAt) read.add(article.id)
  const day = new Date(today)
  if ((byDate.get(dateKey(day)) ?? 0) < checkInSeconds) day.setDate(day.getDate() - 1)
  let streak = 0
  while ((byDate.get(dateKey(day)) ?? 0) >= checkInSeconds) {
    streak++
    day.setDate(day.getDate() - 1)
  }
  const cells = Array.from({ length: 84 }, (_, index) => {
    const date = new Date(today)
    date.setDate(date.getDate() - (83 - index))
    const key = dateKey(date)
    const seconds = byDate.get(key) ?? 0
    return { key, seconds, level: seconds < checkInSeconds ? 0 : seconds < 300 ? 1 : seconds < 900 ? 2 : 3 }
  })
  const values = [
    ['已读文章', String(read.size)], ['已完成', String(articles.filter((article) => article.status === 'complete').length)],
    ['累计阅读', elapsed >= 60 ? Math.floor(elapsed / 60) + ' 分钟' : elapsed + ' 秒'], ['连续打卡', streak + ' 天']
  ]
  return <section className="reading-overview" aria-label="阅读统计">
    <dl className="metrics">
      {values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="activity">
      <div className="activity-label"><strong>阅读打卡</strong><span>最近 12 周</span></div>
      <div className="heatmap" aria-label="最近 12 周阅读记录">
        {cells.map(({ key, seconds, level }) => <span key={key} data-level={level}
          title={key + ' · ' + Math.floor(seconds / 60) + ' 分钟'} />)}
      </div>
    </div>
  </section>
}

function Cover({ article }: { article: ArticleSummary }) {
  const shade = [...article.title].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 4
  return <div className={'cover cover-' + shade} aria-hidden="true">
    <div className="cover-top"><BookOpen size={15} strokeWidth={1.5} /><span>{article.format === 'html' ? 'HTML' : article.format === 'pdf' ? 'PDF' : 'MD'}</span></div>
    <strong>{article.title}</strong>
  </div>
}

export function Library({ articles, records, open, refresh }: {
  articles: ArticleSummary[]; records: ReadingRecord[]; open(id: string): void; refresh(): Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [importing, setImporting] = useState(false)
  const [removing, setRemoving] = useState<ArticleSummary>()
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState('')
  const [openMenu, setOpenMenu] = useState<string>()
  const activeMenu = useRef<HTMLDivElement>(null)
  const tags = useMemo(() => [...new Set(articles.flatMap((article) => article.tags))].sort(), [articles])
  const visible = articles.filter((article) => (!category || article.tags.includes(category)) &&
    [article.title, article.summary, ...article.tags].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const latest = [...articles].filter(({ lastReadAt, status }) => lastReadAt && status === 'reading')
    .sort((a, b) => (b.lastReadAt || '').localeCompare(a.lastReadAt || ''))[0]

  useEffect(() => {
    if (!openMenu) return
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !activeMenu.current?.contains(event.target)) setOpenMenu(undefined)
    }
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      activeMenu.current?.querySelector('button')?.focus()
      setOpenMenu(undefined)
    }
    document.addEventListener('pointerdown', dismissOutside)
    document.addEventListener('keydown', dismissOnEscape)
    return () => {
      document.removeEventListener('pointerdown', dismissOutside)
      document.removeEventListener('keydown', dismissOnEscape)
    }
  }, [openMenu])

  async function analyze(id: string) {
    setBusy(id)
    setFeedback('')
    try { await window.deepread.ai.analyze(id); await refresh() } catch (error) { setFeedback(errorMessage(error)) }
    finally { setBusy('') }
  }

  return <main className="workspace">
    <header className="page-title"><h1>书架</h1><Button onClick={() => setImporting(true)}><Plus size={16} /> 导入文章</Button></header>
    <Statistics records={records} articles={articles} />
    {latest && <section className="continue-section">
      <h2>继续阅读</h2>
      <button className="continue-item" onClick={() => open(latest.id)}>
        <BookOpen size={20} /><span><strong>{latest.title}</strong><small>已读 {Math.round(latest.progress * 100)}%</small></span>
        <span className="continue-action">继续阅读 →</span>
      </button>
    </section>}
    <section className="books">
      <div className="section-head"><h2>全部文章</h2><div className="filters">
        <label className="search"><Search size={16} /><input aria-label="搜索文章" placeholder="搜索文章" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <select aria-label="文章分类" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">全部分类</option>{tags.map((tag) => <option key={tag}>{tag}</option>)}
        </select>
      </div></div>
      {feedback && <p role="alert" className="feedback">{feedback}</p>}
      {visible.length ? <div className="book-grid">{visible.map((article) => <article className="book" key={article.id}>
        <button className="book-open" onClick={() => open(article.id)} aria-label={'阅读 ' + article.title}>
          <Cover article={article} />
          <span className="book-title">{article.title}</span>
        </button>
        <div className="book-meta">
          <span>{article.tags.length ? article.tags.join(' · ') : '未分类'}</span>
          <span>语言 {article.languageLevel ?? '—'} · 知识 {article.knowledgeDifficulty ?? '—'}/5</span>
          <span>{states[article.status]} · {Math.round(article.progress * 100)}%</span>
          <span className="book-bottom"><Star size={13} />{article.rating ? article.rating + '/5' : '未评分'}</span>
        </div>
        <div className="book-menu" ref={openMenu === article.id ? activeMenu : undefined}>
          <Button variant="ghost" size="icon" title="文章操作" aria-label={'管理 ' + article.title}
            aria-expanded={openMenu === article.id} onClick={() => setOpenMenu((current) => current === article.id ? undefined : article.id)}>
            <MoreHorizontal size={16} />
          </Button>
          {openMenu === article.id && <div className="menu-panel">
            <button disabled={article.analysis === 'pending' || busy === article.id}
              onClick={() => void analyze(article.id)}>{article.analysis === 'pending' ? '分析中…' : article.analysis === 'failed' ? '重试 AI 分析' : 'AI 分析'}</button>
            <label><span>阅读价值</span>
              <select aria-label="阅读价值" value={article.rating || ''} onChange={async (event) => {
                setFeedback('')
                try {
                  await window.deepread.article.rate(article.id, Number(event.target.value))
                  await refresh()
                } catch (error) { setFeedback(errorMessage(error)) }
              }}>
                <option value="" disabled>未评分</option>{[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} 星</option>)}
              </select>
            </label>
            <button onClick={() => { setOpenMenu(undefined); setRemoving(article) }}>移出书架</button>
          </div>}
        </div>
      </article>)}</div> : <p className="empty">{articles.length ? '没有找到符合条件的文章。' : '书架是空的。导入一篇文章即可开始。'}</p>}
    </section>
    {importing && <ImportDialog close={() => setImporting(false)} done={async () => { await refresh(); setImporting(false) }} />}
    {removing && <Modal title="移出书架" description={'删除「' + removing.title + '」的本地副本、批注和收藏。'} close={() => setRemoving(undefined)}>
      <div className="modal-actions"><Button variant="outline" onClick={() => setRemoving(undefined)}>取消</Button>
        <Button onClick={async () => {
          try { await window.deepread.article.delete(removing.id); await refresh() }
          catch (error) { setFeedback(errorMessage(error)) }
          setRemoving(undefined)
        }}>移出书架</Button></div>
    </Modal>}
  </main>
}

function ImportDialog({ close, done }: { close(): void; done(): Promise<void> }) {
  const [mode, setMode] = useState<'arxiv' | 'text'>('arxiv')
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')

  async function send(source: ImportSource) {
    setBusy(true)
    setFeedback('')
    try {
      if (await window.deepread.article.import(source)) await done()
    } catch (error) { setFeedback(errorMessage(error)) }
    finally { setBusy(false) }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    void send(mode === 'arxiv' ? { kind: 'arxiv', url } : { kind: 'text', title, text: body })
  }

  return <Modal title="导入文章" close={() => { if (!busy) close() }}>
    <Button variant="outline" disabled={busy} onClick={() => void send({ kind: 'file' })}><FileText size={16} /> 选择 PDF、Markdown 或 TXT</Button>
    <div className="import-tabs">
      <Button variant={mode === 'arxiv' ? 'outline' : 'ghost'} onClick={() => setMode('arxiv')} disabled={busy}><Link2 size={15} /> arXiv 链接</Button>
      <Button variant={mode === 'text' ? 'outline' : 'ghost'} onClick={() => setMode('text')} disabled={busy}>粘贴文本</Button>
    </div>
    <form className="form" onSubmit={submit}>
      {mode === 'arxiv' ? <label>arXiv 摘要页或 HTML 全文
        <input type="url" required value={url} placeholder="https://arxiv.org/abs/…" onChange={(event) => setUrl(event.target.value)} />
      </label> : <>
        <label>标题 <input value={title} required onChange={(event) => setTitle(event.target.value)} /></label>
        <label>英文正文 <textarea rows={8} required value={body} onChange={(event) => setBody(event.target.value)} /></label>
      </>}
      {feedback && <p role="alert" className="feedback">{feedback}</p>}
      <footer className="modal-actions"><Button type="submit" disabled={busy}>{busy ? '导入中…' : '加入书架'}</Button></footer>
    </form>
  </Modal>
}
