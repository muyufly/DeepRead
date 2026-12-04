import { useEffect, useState } from 'react'
import { ChevronDown, Search, Trash2 } from 'lucide-react'
import { quizDifficulties, quizDifficultyLabels, type ArticleQuiz, type ArticleQuizGroup, type QuizDifficulty, type SavedQuiz } from '../../shared/model'
import { errorMessage } from '@/lib/utils'
import { QuizQuestions } from './quiz-dialog'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'

export interface QuizArchiveFilters {
  query: string
  difficulty: QuizDifficulty | ''
  order: 'newest' | 'oldest'
}

export function QuizArchive({ filters, onFilters, openSource }: {
  filters: QuizArchiveFilters
  onFilters(filters: QuizArchiveFilters): void
  openSource(quiz: ArticleQuiz): void
}) {
  const [groups, setGroups] = useState<ArticleQuizGroup[]>()
  const [error, setError] = useState('')
  const [retaking, setRetaking] = useState<{ set: SavedQuiz; title: string }>()
  const [attempt, setAttempt] = useState(0)
  const [removing, setRemoving] = useState<{ set: SavedQuiz; title: string }>()
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    let active = true
    window.deepread.quizArchive.groups().then((result) => { if (active) setGroups(result) })
      .catch((reason) => { if (active) setError(errorMessage(reason)) })
    return () => { active = false }
  }, [])

  async function remove(quiz: ArticleQuiz) {
    setDeleting(true)
    setDeleteError('')
    try {
      await window.deepread.quizArchive.delete(quiz.articleId, quiz.id)
      setGroups((current) => current?.map((group) => group.articleId === quiz.articleId
        ? { ...group, sets: group.sets.filter((set) => set.quiz.id !== quiz.id) }
        : group).filter((group) => group.sets.length > 0))
      setRemoving(undefined)
    } catch (reason) {
      setDeleteError(errorMessage(reason))
    } finally {
      setDeleting(false)
    }
  }

  const { query, difficulty, order } = filters
  const search = query.trim().toLowerCase()
  const direction = order === 'oldest' ? 1 : -1
  const compareDates = (left: SavedQuiz, right: SavedQuiz) => direction * left.quiz.createdAt.localeCompare(right.quiz.createdAt)
  const visibleGroups = groups?.map((group) => ({
    ...group,
    sets: group.sets.filter(({ quiz, scope }) => (!difficulty || quiz.options.difficulty === difficulty) &&
      (!search || group.title.toLowerCase().includes(search) || scope.toLowerCase().includes(search))).sort(compareDates)
  })).filter((group) => group.sets.length > 0).sort((left, right) => compareDates(left.sets[0], right.sets[0]))

  return <main className="workspace">
    <header className="page-title"><h1>题组</h1></header>
    {!!groups?.length && <div className="section-head">
      <span>{visibleGroups?.reduce((total, group) => total + group.sets.length, 0)} 套题组</span>
      <div className="filters">
        <label className="search"><Search size={16} />
          <input aria-label="搜索题组" placeholder="搜索文章或章节" value={query}
            onChange={(event) => onFilters({ ...filters, query: event.target.value })} />
        </label>
        <select aria-label="难度筛选" value={difficulty}
          onChange={(event) => onFilters({ ...filters, difficulty: event.target.value as QuizArchiveFilters['difficulty'] })}>
          <option value="">全部难度</option>
          {quizDifficulties.map((level) => <option value={level} key={level}>{quizDifficultyLabels[level]}</option>)}
        </select>
        <select aria-label="题组排序" value={order}
          onChange={(event) => onFilters({ ...filters, order: event.target.value as QuizArchiveFilters['order'] })}>
          <option value="newest">最新优先</option>
          <option value="oldest">最早优先</option>
        </select>
      </div>
    </div>}
    {error ? <p className="feedback" role="alert">{error}</p> :
      !groups || !visibleGroups ? <p className="empty" role="status">正在读取题组…</p> :
        !groups.length ? <p className="empty">在阅读器的「理解检验」中保存题组后，可以在这里按文章回顾。</p> :
          !visibleGroups.length ? <p className="empty">没有符合筛选条件的题组。</p> :
          <div className="quiz-groups">{visibleGroups.map((group) =>
            <section key={group.articleId} className="quiz-group" aria-labelledby={'quiz-group-' + group.articleId}>
              <header className="section-head">
                <h2 id={'quiz-group-' + group.articleId}>{group.title}</h2>
                <span className="muted">{group.sets.length} 组</span>
              </header>
              <ul>{group.sets.map(({ quiz, scope }) =>
                <li className="saved-quiz" key={quiz.id}>
                  <details>
                    <summary>
                      <span><strong>{scope}</strong><small>{quiz.questions.length} 题 · {quizDifficultyLabels[quiz.options.difficulty]} · {new Date(quiz.createdAt).toLocaleString('zh-CN')}</small></span>
                      <ChevronDown size={15} />
                    </summary>
                    <ol className="review-questions">{quiz.questions.map((question, index) =>
                      <li key={index}>
                        <p><strong>{question.question}</strong></p>
                        <ul>{question.options.map((option, choice) =>
                          <li key={choice}>{option}{choice === question.answer && <span className="correct-option">正确答案</span>}</li>
                        )}</ul>
                        <p className="muted">{question.explanation}</p>
                      </li>
                    )}</ol>
                  </details>
                  <div className="saved-quiz-actions">
                    <Button variant="ghost" size="small" onClick={() => openSource(quiz)}>返回原文</Button>
                    <Button variant="outline" size="small" onClick={() => {
                      setAttempt(0)
                      setRetaking({ set: { quiz, scope }, title: group.title })
                    }}>重测</Button>
                    <Button variant="ghost" size="icon" aria-label="删除题组" title="删除题组" onClick={() => {
                      setDeleteError('')
                      setRemoving({ set: { quiz, scope }, title: group.title })
                    }}><Trash2 size={15} /></Button>
                  </div>
                </li>
              )}</ul>
            </section>
          )}</div>}
    {retaking && <Modal title="重测题组" description={retaking.title + ' · ' + retaking.set.scope} close={() => setRetaking(undefined)}>
      <div className="quiz-actions">
        <span className="muted">{retaking.set.quiz.questions.length} 题 · {quizDifficultyLabels[retaking.set.quiz.options.difficulty]}</span>
        <Button variant="ghost" size="small" onClick={() => setAttempt((value) => value + 1)}>重新作答</Button>
      </div>
      <QuizQuestions key={retaking.set.quiz.id + '/' + attempt} questions={retaking.set.quiz.questions} />
    </Modal>}
    {removing && <Modal title="删除题组" description={`删除「${removing.title}」下的「${removing.set.scope}」题组？`}
      close={() => { if (!deleting) setRemoving(undefined) }}>
      {deleteError && <p className="feedback" role="alert">{deleteError}</p>}
      <div className="modal-actions">
        <Button variant="outline" disabled={deleting} onClick={() => setRemoving(undefined)}>取消</Button>
        <Button disabled={deleting} onClick={() => void remove(removing.set.quiz)}>{deleting ? '删除中…' : '删除'}</Button>
      </div>
    </Modal>}
  </main>
}
