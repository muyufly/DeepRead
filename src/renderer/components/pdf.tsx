import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { getDocument, GlobalWorkerOptions, TextLayer } from 'pdfjs-dist'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import 'pdfjs-dist/web/pdf_viewer.css'
import { errorMessage } from '@/lib/utils'

GlobalWorkerOptions.workerSrc = worker

export function Pdf({ id, viewport, ready }: {
  id: string; viewport: RefObject<HTMLDivElement | null>; ready(): void
}) {
  const [document, setDocument] = useState<PDFDocumentProxy>()
  const [first, setFirst] = useState<PDFPageProxy>()
  const [width, setWidth] = useState(760)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let task: ReturnType<typeof getDocument> | undefined
    window.deepread.article.pdf(id).then(async (bytes) => {
      if (!active) return
      task = getDocument({ data: new Uint8Array(bytes), useWasm: false, useSystemFonts: true })
      const pdf = await task.promise
      const firstPage = await pdf.getPage(1)
      if (active) { setDocument(pdf); setFirst(firstPage) }
    }).catch((error) => { if (active) setError(errorMessage(error)) })
    return () => { active = false; void task?.destroy() }
  }, [id])

  useEffect(() => {
    const root = viewport.current
    if (!root) return
    const resize = new ResizeObserver(() => setWidth(Math.max(350, Math.min(840, root.clientWidth - 70))))
    resize.observe(root)
    return () => resize.disconnect()
  }, [viewport])

  useEffect(() => {
    if (first) ready()
  }, [first, ready])

  if (error) return <p className="empty" role="alert">{error}</p>
  if (!document || !first) return <p className="empty">正在打开 PDF…</p>

  return <section className="pdf-document" aria-label="PDF 原版阅读">
    {Array.from({ length: document.numPages }, (_, index) => <Page key={index + 1}
      document={document} number={index + 1} first={first} width={width} />)}
  </section>
}

function Page({ document, number, first, width }: {
  document: PDFDocumentProxy; number: number; first: PDFPageProxy; width: number
}) {
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState<PDFPageProxy | undefined>(number === 1 ? first : undefined)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const reference = (page ?? first).getViewport({ scale: 1 })
  const scale = width / reference.width
  const pageBounds = { width, height: reference.height * scale }

  useEffect(() => {
    if (!frame.current) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '600px' })
    observer.observe(frame.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible || page) return
    let active = true
    document.getPage(number).then((result) => { if (active) setPage(result) })
      .catch((error) => { if (active) setError(errorMessage(error)) })
    return () => { active = false }
  }, [document, number, page, visible])

  useEffect(() => {
    const target = canvas.current
    const layer = text.current
    if (!visible || !page || !target || !layer) return
    const pageViewport = page.getViewport({ scale })
    const density = Math.min(window.devicePixelRatio, 2)
    target.width = Math.floor(pageViewport.width * density)
    target.height = Math.floor(pageViewport.height * density)
    layer.replaceChildren()
    layer.style.setProperty('--scale-factor', String(scale))
    layer.style.setProperty('--total-scale-factor', String(scale))
    layer.style.setProperty('--user-unit', '1')
    let active = true
    const render = page.render({
      canvas: target, viewport: pageViewport,
      transform: density === 1 ? undefined : [density, 0, 0, density, 0, 0]
    })
    const words = new TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport: pageViewport })
    Promise.all([render.promise, words.render()]).catch((error) => {
      if (active) setError(errorMessage(error))
    })
    return () => {
      active = false
      render.cancel()
      words.cancel()
      layer.replaceChildren()
      target.width = 0
      target.height = 0
    }
  }, [page, scale, visible])

  return <section className="pdf-page" ref={frame} data-page={number} style={pageBounds} aria-label={'第 ' + number + ' 页'}>
    {visible && !error && <><canvas ref={canvas} /><div ref={text} className="textLayer" data-source-text /></>}
    {error && <p className="feedback">{error}</p>}
  </section>
}
