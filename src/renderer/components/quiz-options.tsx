import { maxReadingQuizQuestions, quizDifficulties, quizDifficultyLabels, type QuizDifficulty, type QuizOptions } from '../../shared/model'

export function QuizOptionsFields({ value, change, disabled }: {
  value: QuizOptions; change(value: QuizOptions): void; disabled?: boolean
}) {
  return <div className="quiz-fields">
    <label>题目数量
      <select disabled={disabled} value={value.count} onChange={(event) => change({ ...value, count: Number(event.target.value) })}>
        {Array.from({ length: maxReadingQuizQuestions }, (_, i) => i + 1).map((count) => <option value={count} key={count}>{count} 题</option>)}
      </select>
    </label>
    <label>难度
      <select disabled={disabled} value={value.difficulty} onChange={(event) => change({ ...value, difficulty: event.target.value as QuizDifficulty })}>
        {quizDifficulties.map((difficulty) => <option value={difficulty} key={difficulty}>{quizDifficultyLabels[difficulty]}</option>)}
      </select>
    </label>
  </div>
}
