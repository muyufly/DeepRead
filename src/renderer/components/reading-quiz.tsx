import { useEffect, useState } from 'react'
import { quizDifficultyLabels, type Article, type ArticleQuiz, type QuizOptions } from '../../shared/model'
import { errorMessage } from '@/lib/utils'
import { QuizQuestions } from './quiz-dialog'
import { QuizOptionsFields } from './quiz-options'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'

export function ReadingQuizDialog({ article, defaults, blockId, close }: {
  article: Article; defaults: QuizOptions; blockId?: string; close(): void
}) {
  const [options, setOptions] = useState(defaults)
  const [archive, setArchive] = useState<ArticleQuiz[]>()
  const [quiz, setQuiz] = useState<ArticleQuiz>()
  const [attempt, setAttempt] = useState(0)
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    window.deepread.quizArchive.list(article.id).then((items) => {
      if (active) setArchive((current) => current
        ? [...current, ...items.filter((item) => !current.some((saved) => saved.id === item.id))]
        : items)
    }).catch((reason) => {
      if (active) setError(errorMessage(reason))
    })
    return () => { active = false }
  }, [article.id])

  function scope(id?: string) {
    if (!id) return '整篇文章'
    const block = article.content.find((item) => item.id === id)
    return block?.heading ? block.text.replace(/^#{1,6}\s+|\s+#+$/g, '') : '原文片段'
  }

  function open(item: ArticleQuiz) {
    setError('')
    setAttempt(0)
    setQuiz(item)
  }

  async function generate() {
    setError('')
    setGenerating(true)
    try { open(await window.deepread.ai.quiz(article.id, options, blockId)) }
    catch (reason) { setError(errorMessage(reason)) }
    finally { setGenerating(false) }
  }

  async function save(item: ArticleQuiz) {
    setError('')
    setSaving(true)
    try {
      await window.deepread.quizArchive.save(item)
      setArchive((items) => [item, ...(items ?? []).filter((saved) => saved.id !== item.id)])
    } catch (reason) { setError(errorMessage(reason)) }
    finally { setSaving(false) }
  }

  const saved = !!quiz && archive?.some((item) => item.id === quiz.id)
  const available = archive?.filter((item) => !blockId || item.blockId === blockId)

  return <Modal title="理解检验" description={scope(quiz ? quiz.blockId : blockId)} close={close}>
    {quiz ? <>
      <div className="quiz-actions">
        <Button size="small" variant="ghost" onClick={() => { setError(''); setQuiz(undefined) }}>返回题组</Button>
        <span className="muted">{quiz.options.count} 题 · {quizDifficultyLabels[quiz.options.difficulty]}</span>
        <Button size="small" variant="outline" disabled={saving || saved} onClick={() => void save(quiz)}>{saved ? '已保存' : '保存题组'}</Button>
        <Button size="small" variant="ghost" onClick={() => setAttempt((value) => value + 1)}>重新作答</Button>
      </div>
      <QuizQuestions key={quiz.id + '/' + attempt} questions={quiz.questions} />
    </> : <>
      <div className="form">
        <QuizOptionsFields value={options} change={setOptions} disabled={generating} />
        <div><Button disabled={generating} onClick={() => void generate()}>{generating ? '正在生成…' : '生成题目'}</Button></div>
      </div>
      <section className="quiz-archive" aria-label="本篇已保存的题组">
        <h3>已保存题组</h3>
        {!!available?.length ? <ul>{available.map((item) => <li key={item.id}>
          <div>
            <strong>{scope(item.blockId)}</strong>
            <small>{item.options.count} 题 · {quizDifficultyLabels[item.options.difficulty]} · {new Date(item.createdAt).toLocaleString('zh-CN')}</small>
          </div>
          <Button variant="outline" size="small" disabled={generating} onClick={() => open(item)}>重测</Button>
        </li>)}</ul> : <p className="muted">{archive ? '暂无已保存题组。' : error ? '暂时无法读取题组。' : '正在读取题组…'}</p>}
      </section>
    </>}
    {error && <p className="feedback" role="alert">{error}</p>}
  </Modal>
}
