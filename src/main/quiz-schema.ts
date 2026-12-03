import { z } from 'zod'
import { maxReadingQuizQuestions, quizDifficulties } from '../shared/model'
import { articleIdPattern } from './assets'

const quizText = z.string().trim().min(1).max(1200)
export const quizQuestion = z.object({
  question: quizText,
  options: z.array(quizText).min(2).max(5),
  answer: z.number().int().nonnegative(),
  explanation: quizText
}).refine((result) => result.answer < result.options.length)

export const quizOptions = z.object({
  count: z.number().int().min(1).max(maxReadingQuizQuestions),
  difficulty: z.enum(quizDifficulties)
})

export const articleQuiz = z.object({
  id: z.uuid(),
  articleId: z.string().regex(articleIdPattern),
  blockId: z.string().min(1).max(75).optional(),
  options: quizOptions,
  questions: z.array(quizQuestion).min(1).max(maxReadingQuizQuestions),
  createdAt: z.iso.datetime()
}).refine(({ questions, options }) => questions.length === options.count)
