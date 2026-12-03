import type { ContentBlock } from './model'

export interface ReadingSection {
  kind: 'abstract' | 'section'
  title: string
  start: number
  end: number
}

export function readingSections(blocks: readonly ContentBlock[]) {
  const sections = new Map<string, ReadingSection>()
  for (const [index, block] of blocks.entries()) {
    if (!block.heading) continue
    const title = block.text.replace(/^#{1,6}\s+|\s+#+$/g, '').trim()
    const name = title.replace(/^\d+(?:\.\d+)*[.\s]+/, '').replace(/[*_:：.]/g, '').trim()
    if (/^(?:references|bibliography|acknowledg(?:e)?ments?|参考文献|致谢)$/i.test(name)) continue

    const depth = block.heading
    const kind = /^(?:abstract|摘要)$/i.test(name) ? 'abstract' : 'section'
    const start = index + 1
    let end = start
    let hasText = false
    for (; end < blocks.length; end++) {
      const part = blocks[end]
      if (part.heading && (kind === 'abstract' || part.heading <= depth)) break
      if (!part.heading && part.text.trim()) hasText = true
    }
    if (!hasText) continue
    sections.set(block.id, { kind, title, start, end })
  }
  return sections
}
