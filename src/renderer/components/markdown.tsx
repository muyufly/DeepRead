import ReactMarkdown from 'react-markdown'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

export function Markdown({ children }: { children: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}
    urlTransform={(url) => url.startsWith('deepread-asset:') ? url : ''}
    components={{
      a: ({ children }) => <span>{children}</span>,
      img: ({ src, alt, title }) => src ? <img src={src} alt={alt ?? ''} title={title} /> : <span>{alt}</span>
    }}>{children}</ReactMarkdown>
}
