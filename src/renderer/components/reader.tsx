import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, MouseEvent, PointerEvent } from 'react'
import { ArrowLeft, Bookmark, ChevronDown, MoreHorizontal, X } from 'lucide-react'
import { idleSeconds, type Annotation, type Article, type ContentBlock, type Explanation, type Location, type PublicSettings, type Quiz, type ReadingMode, type Selection, type Vocabulary } from '../../shared/model'
import { errorMessage } from '@/lib/utils'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'
import { Markdown } from './markdown'
import { Pdf } from './pdf'
import { addTermMarker, getSelection, getTermSelection, rangeAt, targetFor } from './reader-location'

const modeLabels = { clean: '纯净', assisted: '辅助', deep: '深度' }
const noteLabels = { text: '段落带读', formula: '公式带读', table: '表格带读', image: '图片带读' }
type Anchor = { selection: Selection; rect: DOMRect }
type Card = Anchor & { scrollTop: number; state: 'menu' | 'loading' | 'definition' | 'error'; definition?: Explanation; error?: string; detail?: string; saved?: boolean }

export function Reader({ article, jump, settings, onSettings, goBack }: {
  article: Article; jump?: Location; settings: PublicSettings;
  onSettings(settings: PublicSettings): void; goBack(): void
}) {
  const [mode, setMode] = useState(article.readingMode)
  const [pdf, setPdf] = useState(jump?.kind === 'pdf' || article.format === 'pdf')
  const [notes, setNotes] = useState<Annotation[]>([])
  const [entries, setEntries] = useState<Vocabulary[]>([])
  const [card, setCard] = useState<Card>()
  const [quizTarget, setQuizTarget] = useState<string | null>()
  const [feedback, setFeedback] = useState('')
  const [progress, setProgress] = useState(article.progress)
  const viewport = useRef<HTMLDivElement>(null)
  const request = useRef(0)
  const restored = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const active = useRef(Date.now())
  const highlightCleanup = useRef<number | undefined>(undefined)
  const pendingSeconds = useRef(0)
  const remainingJump = useRef(jump)

  useEffect(() => {
    let present = true
    window.deepread.annotation.list(article.id).then((items) => { if (present) setNotes(items) })
      .catch((error) => { if (present) setFeedback(errorMessage(error)) })
    window.deepread.vocabulary.list().then((items) => { if (present) setEntries(items.filter((entry) => entry.articleId === article.id)) })
      .catch((error) => { if (present) setFeedback(errorMessage(error)) })
    return () => { present = false }
  }, [article.id])

  function closeCard() {
    request.current++
    setCard(undefined)
  }

  const persistPosition = useCallback(() => {
    const root = viewport.current
    if (!root || !restored.current) return
    const rootTop = root.getBoundingClientRect().top
    const elements = Array.from(root.querySelectorAll<HTMLElement>(pdf ? '[data-page]' : '[data-block-id]'))
    const lead = elements.find((item) => item.getBoundingClientRect().bottom > rootTop + 2)
    if (!lead) return
    const top = lead.getBoundingClientRect().top
    const offset = Math.max(0, rootTop - top)
    const maximum = root.scrollHeight - root.clientHeight
    const percentage = maximum > 0 ? Math.min(1, Math.max(0, root.scrollTop / maximum)) : Number(root.scrollHeight > 0)
    const position: Location = pdf
      ? { kind: 'pdf', page: Number(lead.dataset.page), offset }
      : { kind: 'flow', blockId: lead.dataset.blockId!, offset }
    setProgress(percentage)
    void window.deepread.reading.position(article.id, position, percentage).catch((error) => setFeedback(errorMessage(error)))
  }, [article.id, pdf])

  const restore = useCallback(() => {
    const root = viewport.current
    if (!root) return
    if (restored.current) return
    const destination = remainingJump.current ?? (pdf ? article.lastPdfPosition : article.position)
    const target = destination && targetFor(root, destination)
    if (!target && !root.querySelector('[data-block-id], [data-page]')) return
    restored.current = true
    remainingJump.current = undefined
    if (target && destination) {
      const start = target.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop
      root.scrollTop = Math.max(0, start + (destination.end === undefined ? destination.offset : -55))
      if (destination.end !== undefined) {
        target.classList.add('return-target')
        const highlight = () => {
          const source = target.querySelector<HTMLElement>('[data-source-text]')
          const range = source && rangeAt(source, destination.offset, destination.end!)
          if (range) {
            CSS.highlights.set('deepread-origin', new Highlight(range))
            if (destination.kind === 'pdf') {
              root.scrollTop += range.getBoundingClientRect().top - root.getBoundingClientRect().top - 75
            }
            return true
          }
          return false
        }
        if (!highlight() && destination.kind === 'pdf') {
          const watcher = new MutationObserver(() => { if (highlight()) watcher.disconnect() })
          watcher.observe(target, { subtree: true, childList: true })
          window.setTimeout(() => watcher.disconnect(), 7000)
        }
        highlightCleanup.current = window.setTimeout(() => {
          target.classList.remove('return-target')
          CSS.highlights.delete('deepread-origin')
        }, 4500)
      }
    } else root.scrollTop = 0
    persistPosition()
  }, [article.lastPdfPosition, article.position, pdf, persistPosition])

  useLayoutEffect(() => {
    if (!pdf) restore()
    return () => {
      window.clearTimeout(highlightCleanup.current)
      CSS.highlights.delete('deepread-origin')
    }
  }, [pdf, restore])

  useEffect(() => {
    const flush = () => {
      const seconds = pendingSeconds.current
      if (!seconds) return
      pendingSeconds.current = 0
      void window.deepread.reading.record(article.id, seconds).catch(() => {})
    }
    const clock = window.setInterval(() => {
      if (!document.hasFocus() || document.visibilityState !== 'visible' || Date.now() - active.current > idleSeconds * 1000) return
      pendingSeconds.current++
      if (pendingSeconds.current >= 5) flush()
    }, 1000)
    function touch() { active.current = Date.now() }
    function blur() { pendingSeconds.current = 0 }
    const events = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'focus'] as const
    for (const event of events) window.addEventListener(event, touch, { passive: true })
    window.addEventListener('blur', blur)
    return () => {
      window.clearInterval(clock)
      window.clearTimeout(timer.current)
      window.removeEventListener('blur', blur)
      for (const event of events) window.removeEventListener(event, touch)
      flush()
    }
  }, [article.id])

  function scroll() {
    active.current = Date.now()
    if (card && viewport.current?.scrollTop !== card.scrollTop) closeCard()
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(persistPosition, 240)
  }

  function leave() {
    persistPosition()
    goBack()
  }

  function switchView() {
    persistPosition()
    restored.current = false
    closeCard()
    setPdf((value) => !value)
  }

  async function setAppearance(key: 'fontSize' | 'lineHeight' | 'theme', value: number | string) {
    try { onSettings(await window.deepread.settings.update({ ...settings, [key]: value })) }
    catch (error) { setFeedback(errorMessage(error)) }
  }

  function alreadySaved(selected: Selection) {
    return entries.some((entry) => entry.word === selected.text && sameLocation(entry.location, selected.location))
  }

  async function define(target: Anchor) {
    const ticket = ++request.current
    setCard({ ...target, scrollTop: viewport.current?.scrollTop ?? 0, state: 'loading', saved: alreadySaved(target.selection) })
    try {
      const result = await window.deepread.ai.define(target.selection)
      if (request.current === ticket) setCard((previous) => previous && { ...previous, state: 'definition', definition: result })
    } catch (error) {
      if (request.current === ticket) setCard((previous) => previous && { ...previous, state: 'error', error: errorMessage(error) })
    }
  }

  async function save(target: Anchor, result?: Explanation) {
    try {
      const entry = await window.deepread.vocabulary.save(target.selection, result)
      setEntries((all) => [...all.filter((item) => item.id !== entry.id), entry])
      setCard((previous) => previous && sameLocation(previous.selection.location, target.selection.location) ? { ...previous, saved: true } : previous)
    } catch (error) { setFeedback(errorMessage(error)) }
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    if (mode === 'clean' || event.button !== 0 || !(event.target instanceof Element) || event.target.closest('button, .selection-card, .inline-note')) return
    const root = viewport.current
    const anchor = root && getSelection(article.id, root)
    if (anchor) void define(anchor)
    else if (card) closeCard()
  }

  function contextMenu(event: MouseEvent<HTMLDivElement>) {
    const root = viewport.current
    const anchor = root && getSelection(article.id, root)
    if (!anchor) return
    event.preventDefault()
    request.current++
    setCard({
      ...anchor, scrollTop: root?.scrollTop ?? 0,
      rect: new DOMRect(event.clientX, event.clientY, 0, 0),
      state: 'menu', saved: alreadySaved(anchor.selection)
    })
  }

  function clickTerm(event: MouseEvent<HTMLDivElement>) {
    if (mode === 'clean' || !(event.target instanceof Element)) return
    const button = event.target.closest<HTMLElement>('[data-term], [data-bookmark]')
    if (!button) return
    const target = getTermSelection(article.id, button)
    if (!target) return
    if (button.hasAttribute('data-bookmark')) void save(target)
    else void define(target)
  }

  return <main className="reader">
    <header className="reader-bar">
      <Button variant="ghost" size="small" onClick={leave}><ArrowLeft size={16} /> 书架</Button>
      <span className="reader-title" title={article.title}>{article.title}</span>
      <div className="reader-tools">
        <select aria-label="阅读模式" value={mode} onChange={(event) => {
          const value = event.target.value as ReadingMode
          closeCard()
          setMode(value)
          void window.deepread.article.mode(article.id, value).catch((error) => setFeedback(errorMessage(error)))
        }}>{Object.entries(modeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>
        <details className="tool-menu">
          <summary title="阅读排版" aria-label="阅读排版">Aa</summary>
          <div className="menu-panel appearance">
            {!pdf && <>
              <label>字号 <output>{settings.fontSize}</output>
                <input type="range" min="14" max="34" value={settings.fontSize} onChange={(event) => void setAppearance('fontSize', Number(event.target.value))} />
              </label>
              <label>行距 <output>{settings.lineHeight.toFixed(2)}</output>
                <input type="range" min="1.3" max="2.4" step="0.05" value={settings.lineHeight} onChange={(event) => void setAppearance('lineHeight', Number(event.target.value))} />
              </label>
            </>}
            <label>主题 <select value={settings.theme} onChange={(event) => void setAppearance('theme', event.target.value)}><option value="light">浅色</option><option value="dark">深色</option><option value="system">跟随系统</option></select></label>
          </div>
        </details>
        <details className="tool-menu">
          <summary title="阅读工具" aria-label="阅读工具"><MoreHorizontal size={18} /></summary>
          <div className="menu-panel">
            <button onClick={() => setQuizTarget(null)}>理解检验</button>
            {article.hasPdf && article.format !== 'pdf' && <button onClick={switchView}>{pdf ? '切换到流式正文' : '查看 PDF 原版'}</button>}
            {article.pdfDownload === 'pending' && <span className="menu-note">PDF 下载中…</span>}
            {article.pdfDownload === 'failed' && <button onClick={() => {
              void window.deepread.article.original(article.id).catch((error) => setFeedback(errorMessage(error)))
            }}>重新下载 PDF</button>}
          </div>
        </details>
      </div>
    </header>
    {feedback && <div className="reader-feedback" role="status">{feedback}<Button size="icon" variant="ghost" aria-label="关闭提示" onClick={() => setFeedback('')}><X size={14} /></Button></div>}
    <div ref={viewport} className="reader-scroll" onScroll={scroll} onClick={clickTerm} onPointerUp={pointerUp} onContextMenu={contextMenu}
      onPointerDown={(event) => {
        if (card && event.target instanceof Element && !event.target.closest('[data-term], [data-bookmark]')) closeCard()
      }}>
      {pdf ? <Pdf id={article.id} viewport={viewport} ready={restore} /> :
        <article className="article-body" style={{ '--reading-size': settings.fontSize + 'px', '--reading-leading': settings.lineHeight } as CSSProperties}>
          <h1>{article.title}</h1>
          {article.content.map((block) => <section className={'article-block block-' + block.type} key={block.id} data-block-id={block.id}>
            <FlowContent block={block} html={article.format === 'html'} marked={mode !== 'clean'} saved={entries.some((entry) =>
              entry.location.kind === 'flow' && entry.location.blockId === block.id && entry.word === block.hint?.term)} />
            {mode !== 'clean' && !block.heading && <InlineNote
              articleId={article.id} block={block} note={notes.find((note) => note.blockId === block.id)} mode={mode}
              saved={(note) => setNotes((all) => [...all.filter((item) => item.blockId !== note.blockId), note])}
              quiz={() => setQuizTarget(block.id)} />}
          </section>)}
        </article>}
    </div>
    <footer className="reader-footer" aria-label="阅读进度">{Math.round(progress * 100)}%</footer>
    {card && <SelectionCard card={card} close={closeCard} define={() => void define(card)}
      save={() => void save(card, card.definition)} parse={async () => {
        const ticket = request.current
        try {
          const detail = await window.deepread.ai.parse(card.selection)
          if (ticket === request.current) setCard((previous) => previous && { ...previous, detail })
        } catch (error) {
          if (ticket === request.current) setCard((previous) => previous && { ...previous, detail: errorMessage(error) })
        }
      }} />}
    {quizTarget !== undefined && <QuizDialog id={article.id} blockId={quizTarget ?? undefined} close={() => setQuizTarget(undefined)} />}
  </main>
}

function sameLocation(left: Location, right: Location) {
  if (left.offset !== right.offset) return false
  if (left.kind === 'flow' && right.kind === 'flow') return left.blockId === right.blockId
  return left.kind === 'pdf' && right.kind === 'pdf' && left.page === right.page
}

function FlowContent({ block, html, marked, saved }: { block: ContentBlock; html: boolean; marked: boolean; saved: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!html || !ref.current) return
    ref.current.innerHTML = block.content
    if (marked) addTermMarker(ref.current, block, saved)
  }, [block, html, marked, saved])

  return <div ref={ref} data-source-text className="source-content">{!html && <Markdown>{block.content}</Markdown>}</div>
}

function InlineNote({ articleId, block, note, mode, saved, quiz }: {
  articleId: string; block: ContentBlock; note?: Annotation; mode: ReadingMode; saved(note: Annotation): void; quiz(): void
}) {
  const [manual, setManual] = useState<boolean | undefined>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [question, setQuestion] = useState('')
  const [reply, setReply] = useState('')
  const open = manual ?? (mode === 'deep' && !!note)
  const eligible = block.type !== 'text' || !!block.hint || !!note || mode === 'deep'
  useEffect(() => { setManual(undefined) }, [mode])
  if (!eligible) return null

  async function expand() {
    if (open) { setManual(false); return }
    setManual(true)
    if (note || busy) return
    await generate()
  }

  async function generate() {
    setBusy(true)
    setError('')
    try { saved(await window.deepread.annotation.explain(articleId, block.id)) }
    catch (error) { setError(errorMessage(error)) }
    finally { setBusy(false) }
  }

  return <aside className="inline-note">
    <button className="note-toggle" onClick={() => void expand()} aria-expanded={open}>
      {noteLabels[block.type]} <ChevronDown size={13} className={open ? 'rotate-180' : ''} />
    </button>
    {open && <div className="note-body">
      {busy && <p role="status">正在生成批注…</p>}
      {error && <p className="feedback">{error} <button className="text-action" onClick={() => void generate()}>重试</button></p>}
      {note && <>
        <Markdown>{note.content}</Markdown>
        {mode === 'deep' && <>
          <form className="ask-row" onSubmit={async (event) => {
            event.preventDefault()
            try { setReply('正在生成回答…'); setReply(await window.deepread.ai.ask(articleId, block.id, question)) }
            catch (error) { setReply(errorMessage(error)) }
          }}>
            <input aria-label="关于这一段的追问" placeholder="追问这一段" required value={question} onChange={(event) => setQuestion(event.target.value)} />
            <Button size="small" type="submit" variant="outline">提问</Button>
          </form>
          {reply && <Markdown>{reply}</Markdown>}
          <button className="text-action" onClick={quiz}>理解检验</button>
        </>}
      </>}
    </div>}
  </aside>
}

function SelectionCard({ card, close, define, save, parse }: {
  card: Card; close(): void; define(): void; save(): void; parse(): Promise<void>
}) {
  const [parsing, setParsing] = useState(false)
  const width = Math.min(350, window.innerWidth - 30)
  const left = Math.max(15, Math.min(window.innerWidth - width - 15, card.rect.left))
  const above = card.rect.bottom + 250 > window.innerHeight
  const style = { width, left, ...(above ? { bottom: window.innerHeight - card.rect.top + 8 } : { top: card.rect.bottom + 8 }) }
  useEffect(() => {
    function dismiss(event: KeyboardEvent) { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [close])
  return <div className="selection-card" style={style} role="dialog" aria-label="选区释义" onPointerDown={(event) => event.stopPropagation()}>
    {card.state === 'menu' ? <div className="selection-menu">
      <Button variant="ghost" onClick={define}>{card.selection.kind === 'term' ? '查语境义' : '翻译选区'}</Button>
      <Button variant="ghost" onClick={() => { document.execCommand('copy'); close() }}>复制</Button>
      <Button variant="ghost" onClick={close}>取消</Button>
    </div> : <>
      <div className="selection-header"><strong>{card.selection.kind === 'term' ? card.selection.text : '选区翻译'}</strong>
        <Button variant="ghost" size="icon" aria-label={card.saved ? '已收藏' : '收藏选区'} onClick={save}><Bookmark size={16} fill={card.saved ? 'currentColor' : 'none'} /></Button>
        <Button variant="ghost" size="icon" aria-label="收起释义" onClick={close}><X size={16} /></Button>
      </div>
      {card.state === 'loading' && <p role="status">正在查阅语境…</p>}
      {card.state === 'error' && <p className="feedback">{card.error} <button className="text-action" onClick={define}>重试</button></p>}
      {card.definition && <>
        <p>{card.definition.chinese}</p>
        {card.selection.kind === 'term' && <p className="muted">{card.definition.english}</p>}
        {card.selection.kind === 'passage' && card.selection.location.kind === 'flow' &&
          <button className="text-action" disabled={parsing} onClick={async () => {
            setParsing(true)
            try { await parse() } finally { setParsing(false) }
          }}>{parsing ? '正在解析…' : '解析长难句'}</button>}
      </>}
      {card.detail && <Markdown>{card.detail}</Markdown>}
    </>}
  </div>
}

function QuizDialog({ id, blockId, close }: { id: string; blockId?: string; close(): void }) {
  const [quiz, setQuiz] = useState<Quiz>()
  const [error, setError] = useState('')
  const [answer, setAnswer] = useState<number>()
  const [submitted, setSubmitted] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    window.deepread.ai.quiz(id, blockId).then((result) => { if (active) setQuiz(result) })
      .catch((error) => { if (active) setError(errorMessage(error)) })
    return () => { active = false }
  }, [id, blockId, attempt])
  return <Modal title="理解检验" close={close}>
    {error ? <p className="feedback">{error} <button className="text-action" onClick={() => { setError(''); setAttempt((value) => value + 1) }}>重试</button></p> :
      quiz ? <div className="form">
        <p>{quiz.question}</p>
        {quiz.options.map((choice, index) => <label className="check" key={index}>
          <input type="radio" name="quiz-answer" disabled={submitted} checked={answer === index} onChange={() => setAnswer(index)} />{choice}
        </label>)}
        {submitted ? <p role="status">{answer === quiz.answer ? '回答正确。' : '正确选项：' + quiz.options[quiz.answer] + '。'}{quiz.explanation}</p>
          : <Button disabled={answer === undefined} onClick={() => setSubmitted(true)}>提交答案</Button>}
      </div> : <p role="status">正在生成题目…</p>}
  </Modal>
}
