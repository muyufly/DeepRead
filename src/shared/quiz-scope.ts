import type { ContentBlock } from './model'

export function quizScope(content: readonly ContentBlock[], blockId?: string) {
  if (!blockId) return '整篇文章'
  const block = content.find((item) => item.id === blockId)
  return block?.heading ? block.text.replace(/^#{1,6}\s+|\s+#+$/g, '') : '原文片段'
}
