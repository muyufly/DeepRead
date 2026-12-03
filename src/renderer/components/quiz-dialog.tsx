import { useEffect, useState } from 'react'
import type { Quiz } from '../../shared/model'
import { errorMessage } from '@/lib/utils'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'

export function QuizDialog({ title, description, generate, close }: {
  title: string; description?: string; generate(): Promise<Quiz[]>; close(): void
}) {
  const [questions, setQuestions] = useState<Quiz[]>([])
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    generate().then((result) => { if (active) setQuestions(result) })
      .catch((reason) => { if (active) setError(errorMessage(reason)) })
    return () => { active = false }
  }, [generate, attempt])

  return <Modal title={title} description={description} close={close}>
    {error ? <p className="feedback" role="alert">{error} <button className="text-action" onClick={() => {
      setError('')
      setAttempt((value) => value + 1)
    }}>重试</button></p> :
      questions.length ? <QuizQuestions questions={questions} /> : <p role="status">正在生成题目…</p>}
  </Modal>
}

export function QuizQuestions({ questions }: { questions: Quiz[] }) {
  const [index, setIndex] = useState(0)
  const [choice, setChoice] = useState<number>()
  const [answers, setAnswers] = useState<number[]>([])
  const question = questions[index]
  const submitted = index < answers.length
  const correctCount = answers.filter((answer, number) => answer === questions[number]?.answer).length

  return <div className="form">
    {questions.length > 1 && <p className="muted">第 {index + 1} / {questions.length} 题</p>}
    <p>{question.question}</p>
    {question.options.map((option, number) => <label className="check" key={number}>
      <input type="radio" name="quiz-answer" disabled={submitted} checked={choice === number} onChange={() => setChoice(number)} />{option}
    </label>)}
    {submitted ? <>
      <p role="status">{choice === question.answer ? '回答正确。' : '正确选项：' + question.options[question.answer] + '。'}{question.explanation}</p>
      {index + 1 < questions.length ? <Button onClick={() => {
        setIndex((value) => value + 1)
        setChoice(undefined)
      }}>下一题</Button> : questions.length > 1 && <p className="muted">答对 {correctCount} / {questions.length} 题</p>}
    </> : <Button disabled={choice === undefined} onClick={() => {
      if (choice !== undefined) setAnswers((current) => [...current, choice])
    }}>提交答案</Button>}
  </div>
}
