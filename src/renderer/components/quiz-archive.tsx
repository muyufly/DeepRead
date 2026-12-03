import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { quizDifficultyLabels, type ArticleQuizGroup, type SavedQuiz } from '../../shared/model'
import { errorMessage } from '@/lib/utils'
import { QuizQuestions } from './quiz-dialog'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'

export function QuizArchive() {
  const [groups, setGroups] = useState<ArticleQuizGroup[]>()
  const [error, setError] = useState('')
  const [retaking, setRetaking] = useState<{ set: SavedQuiz; title: string }>()
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    window.deepread.quizArchive.groups().then((result) => { if (active) setGroups(result) })
      .catch((reason) => { if (active) setError(errorMessage(reason)) })
    return () => { active = false }
  }, [])

  return <main className="workspace">
    <header className="page-title"><h1>题组</h1></header>
    {error ? <p className="feedback" role="alert">{error}</p> :
      !groups ? <p className="empty" role="status">正在读取题组…</p> :
        !groups.length ? <p className="empty">在阅读器的「理解检验」中保存题组后，可以在这里按文章回顾。</p> :
          <div className="quiz-groups">{groups.map((group) =>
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
                    <Button variant="outline" size="small" onClick={() => {
                      setAttempt(0)
                      setRetaking({ set: { quiz, scope }, title: group.title })
                    }}>重测</Button>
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
  </main>
}
