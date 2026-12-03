export const readingModes = ['clean', 'assisted', 'deep'] as const
export type ReadingMode = (typeof readingModes)[number]
export const masteryLevels = ['new', 'learning', 'mastered'] as const
export type Mastery = (typeof masteryLevels)[number]
export const cefrLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type LanguageLevel = (typeof cefrLevels)[number]
export type BlockType = 'text' | 'formula' | 'table' | 'image'
export type Theme = 'light' | 'dark' | 'system'

export interface Hint {
  term: string
  label?: string
}

export interface ContentBlock {
  id: string
  type: BlockType
  content: string
  text: string
  heading?: number
  hint?: Hint
  imageUrl?: string
}

export type Location =
  | { kind: 'flow'; blockId: string; offset: number; end?: number }
  | { kind: 'pdf'; page: number; offset: number; end?: number }

export interface Article {
  id: string
  title: string
  format: 'markdown' | 'html' | 'pdf'
  content: ContentBlock[]
  summary: string
  tags: string[]
  languageLevel?: LanguageLevel
  knowledgeDifficulty?: number
  rating?: number
  progress: number
  lastBlockId?: string
  position?: Location
  readingMode: ReadingMode
  sourceUrl?: string
  hasPdf?: boolean
  pdfDownload?: 'pending' | 'ready' | 'failed'
  lastPdfPosition?: Extract<Location, { kind: 'pdf' }>
  status: 'unread' | 'reading' | 'complete'
  createdAt: string
  lastReadAt?: string
  analysis?: 'pending' | 'ready' | 'failed'
}

export type ArticleSummary = Omit<Article, 'content'>
export type ImportSource =
  | { kind: 'file' }
  | { kind: 'text'; title: string; text: string }
  | { kind: 'arxiv'; url: string }

export interface Annotation {
  id: string
  articleId: string
  blockId: string
  type: BlockType
  content: string
  createdAt: string
}

export interface Vocabulary {
  id: string
  articleId: string
  articleTitle: string
  location: Location
  word: string
  meaning?: string
  definition: string
  contextualMeaning: string
  example: string
  mastery: Mastery
  createdAt: string
}

export interface ReadingRecord {
  date: string
  duration: number
  articleIds: string[]
}

export const checkInSeconds = 60
export const idleSeconds = 120

export interface ReadingAppearance {
  fontSize: number
  lineHeight: number
  theme: Theme
}

export interface Settings extends ReadingAppearance {
  baseUrl: string
  model: string
  vision: boolean
  analysisMode: 'ask' | 'automatic' | 'on-demand'
  quizDefaults: QuizOptions
}

export interface PublicSettings extends Settings {
  hasApiKey: boolean
}

export interface SettingsUpdate extends Settings {
  apiKey?: string
  clearApiKey?: boolean
}

export const quizDifficulties = ['basic', 'intermediate', 'advanced'] as const
export type QuizDifficulty = (typeof quizDifficulties)[number]
export const quizDifficultyLabels: Record<QuizDifficulty, string> = {
  basic: '基础', intermediate: '中等', advanced: '进阶'
}
export const maxReadingQuizQuestions = 5

export interface QuizOptions {
  count: number
  difficulty: QuizDifficulty
}

export const defaultQuizOptions: QuizOptions = { count: 1, difficulty: 'intermediate' }

export const defaultSettings: Settings = {
  baseUrl: 'https://api.openai.com/v1',
  model: '',
  vision: false,
  analysisMode: 'ask',
  quizDefaults: defaultQuizOptions,
  fontSize: 20,
  lineHeight: 1.68,
  theme: 'light'
}

export interface Selection {
  articleId: string
  location: Location
  text: string
  context: string
  kind: 'term' | 'passage'
}

export interface Explanation {
  meaning?: string
  english: string
  chinese: string
}

export interface Quiz {
  question: string
  options: string[]
  answer: number
  explanation: string
}

export interface ArticleQuiz {
  id: string
  articleId: string
  blockId?: string
  options: QuizOptions
  questions: Quiz[]
  createdAt: string
}

export interface SavedQuiz {
  quiz: ArticleQuiz
  scope: string
}

export interface ArticleQuizGroup {
  articleId: string
  title: string
  sets: SavedQuiz[]
}

export const vocabularyQuizLimit = 5
