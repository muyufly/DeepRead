import type { ContentBlock, Location, Selection } from '../../shared/model'

export function sourceText(node: Node | null) {
  return (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>('[data-source-text]')
}

function anchorFor(element: HTMLElement) {
  const flow = element.closest<HTMLElement>('[data-block-id]')
  if (flow?.dataset.blockId) return { kind: 'flow', blockId: flow.dataset.blockId } as const
  const pdf = element.closest<HTMLElement>('[data-page]')
  if (pdf?.dataset.page) return { kind: 'pdf', page: Number(pdf.dataset.page) } as const
}

function characterOffset(source: HTMLElement, node: Node, offset: number) {
  const range = document.createRange()
  range.selectNodeContents(source)
  range.setEnd(node, offset)
  return range.toString().length
}

function example(source: HTMLElement, from: number, to: number) {
  const text = source.textContent ?? ''
  const prefix = text.slice(0, from)
  const start = Math.max(prefix.lastIndexOf('. '), prefix.lastIndexOf('! '), prefix.lastIndexOf('? ')) + 1
  const boundary = text.slice(to).search(/[.!?](?:\s|$)/)
  const end = boundary < 0 ? text.length : to + boundary + 1
  return text.slice(Math.max(start, from - 400), Math.min(end, to + 450)).trim()
}

function makeSelection(id: string, source: HTMLElement, text: string, offset: number, end: number, term?: boolean) {
  const target = anchorFor(source)
  if (!target) return
  const location = { ...target, offset, end }
  const result: Selection = {
    articleId: id, location, text, context: example(source, offset, end),
    kind: term || (text.trim().split(/\s+/).length <= 7 && !/[.!?;]$/.test(text)) ? 'term' : 'passage'
  }
  return result
}

export function getSelection(id: string, root: HTMLElement) {
  const selected = window.getSelection()
  if (!selected?.rangeCount || selected.isCollapsed) return
  const range = selected.getRangeAt(0)
  const source = sourceText(range.startContainer)
  const text = selected.toString().trim()
  if (!source || !root.contains(source) || !text) return
  const leading = selected.toString().length - selected.toString().trimStart().length
  const offset = characterOffset(source, range.startContainer, range.startOffset) + leading
  const selection = makeSelection(id, source, text.slice(0, 12000), offset, offset + text.length)
  if (!selection) return
  return { selection, rect: range.getBoundingClientRect() }
}

export function getTermSelection(id: string, button: HTMLElement) {
  const source = sourceText(button)
  const part = button.closest<HTMLElement>('[data-term-wrap]')?.querySelector<HTMLElement>('[data-term]')
  const text = part?.textContent
  if (!source || !part || !text) return
  const offset = characterOffset(source, part, 0)
  const selection = makeSelection(id, source, text, offset, offset + text.length, true)
  if (!selection) return
  return { selection, rect: part.getBoundingClientRect() }
}

export function rangeAt(source: HTMLElement, start: number, end: number) {
  const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let passed = 0
  let began = false
  while (walker.nextNode()) {
    const node = walker.currentNode
    const length = node.textContent?.length ?? 0
    if (!began && start < passed + length) {
      range.setStart(node, start - passed)
      began = true
    }
    if (began && end <= passed + length) {
      range.setEnd(node, end - passed)
      return range
    }
    passed += length
  }
}

export function addTermMarker(source: HTMLElement, block: ContentBlock, saved: boolean) {
  const term = block.hint?.term
  if (!term) return
  const text = source.textContent ?? ''
  const index = text.indexOf(term)
  if (index < 0) return
  const range = rangeAt(source, index, index + term.length)
  if (!range) return
  const wrap = document.createElement('span')
  wrap.dataset.termWrap = ''
  const mark = document.createElement('button')
  mark.type = 'button'
  mark.dataset.term = ''
  mark.textContent = term
  const bookmark = document.createElement('button')
  bookmark.type = 'button'
  bookmark.dataset.bookmark = ''
  bookmark.dataset.saved = String(saved)
  bookmark.title = saved ? '已收藏' : '收藏术语'
  bookmark.setAttribute('aria-label', bookmark.title + ' ' + term)
  wrap.append(mark, bookmark)
  range.deleteContents()
  range.insertNode(wrap)
}

export function targetFor(root: HTMLElement, location: Location) {
  return location.kind === 'flow'
    ? root.querySelector<HTMLElement>('[data-block-id="' + CSS.escape(location.blockId) + '"]')
    : root.querySelector<HTMLElement>('[data-page="' + location.page + '"]')
}
