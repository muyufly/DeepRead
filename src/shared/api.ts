import type {
  Annotation, Article, ArticleQuiz, ArticleQuizGroup, ArticleSummary, Explanation, ImportSource, Location,
  Mastery, PublicSettings, Quiz, QuizOptions, ReadingMode, ReadingRecord, Selection, SettingsUpdate, Vocabulary
} from './model'

export interface DeepReadApi {
  article: {
    get(id: string): Promise<Article>
    list(): Promise<ArticleSummary[]>
    import(source: ImportSource): Promise<ArticleSummary | null>
    delete(id: string): Promise<void>
    mode(id: string, mode: ReadingMode): Promise<void>
    rate(id: string, rating: number): Promise<void>
    pdf(id: string): Promise<Uint8Array>
    original(id: string): Promise<void>
    onChanged(listener: (id: string) => void): () => void
  }
  annotation: {
    list(articleId: string): Promise<Annotation[]>
    explain(articleId: string, blockId: string): Promise<Annotation>
  }
  vocabulary: {
    list(): Promise<Vocabulary[]>
    save(selection: Selection, explanation?: Explanation): Promise<Vocabulary>
    update(id: string, mastery: Mastery): Promise<void>
    delete(id: string): Promise<void>
  }
  reading: {
    list(): Promise<ReadingRecord[]>
    position(id: string, location: Location, progress: number): Promise<void>
    record(id: string, seconds: number): Promise<void>
  }
  ai: {
    analyze(id: string): Promise<void>
    define(selection: Selection): Promise<Explanation>
    parse(selection: Selection): Promise<string>
    ask(id: string, blockId: string, question: string): Promise<string>
    quiz(id: string, options: QuizOptions, blockId?: string): Promise<ArticleQuiz>
    vocabularyQuiz(entryIds: string[]): Promise<Quiz[]>
  }
  quizArchive: {
    groups(): Promise<ArticleQuizGroup[]>
    list(articleId: string): Promise<ArticleQuiz[]>
    save(quiz: ArticleQuiz): Promise<void>
    delete(articleId: string, quizId: string): Promise<void>
  }
  settings: {
    get(): Promise<PublicSettings>
    update(settings: SettingsUpdate): Promise<PublicSettings>
    test(settings: SettingsUpdate): Promise<void>
  }
}
