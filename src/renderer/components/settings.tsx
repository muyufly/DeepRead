import { useState, type FormEvent } from 'react'
import type { PublicSettings, SettingsUpdate } from '../../shared/model'
import { Button } from './ui/button'
import { QuizOptionsFields } from './quiz-options'
import { errorMessage } from '@/lib/utils'

export function SettingsPage({ current, onSave }: {
  current: PublicSettings; onSave(settings: PublicSettings): void
}) {
  const [fields, setFields] = useState<SettingsUpdate>(current)
  const [feedback, setFeedback] = useState<{ text: string; failed?: boolean }>()
  const [busy, setBusy] = useState(false)

  function change<K extends keyof SettingsUpdate>(key: K, value: SettingsUpdate[K]) {
    setFields((previous) => ({ ...previous, [key]: value }))
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    setBusy(true)
    setFeedback(undefined)
    try {
      if (!event) {
        await window.deepread.settings.test(fields)
        setFeedback({ text: '连接成功。' })
      } else {
        const saved = await window.deepread.settings.update(fields)
        setFields(saved)
        onSave(saved)
        setFeedback({ text: '设置已保存。' })
      }
    } catch (error) {
      setFeedback({ text: errorMessage(error), failed: true })
    } finally {
      setBusy(false)
    }
  }

  return <main className="workspace">
    <header className="page-title"><h1>设置</h1></header>
    <form className="settings-form" onSubmit={submit}>
      <section className="settings-section form" aria-labelledby="ai-settings">
        <h2 id="ai-settings">模型服务</h2>
        <p className="muted">使用 AI 时，相关原文、选区、图片或测验词条会发送至你配置的模型服务。</p>
        <label>API Base URL <input required type="url" value={fields.baseUrl} onChange={(event) => change('baseUrl', event.target.value)} /></label>
        <label>API Key <input type="password" autoComplete="new-password" value={fields.apiKey ?? ''}
          placeholder={current.hasApiKey ? '已保存，留空可沿用' : '需要鉴权时填写'}
          onChange={(event) => { change('apiKey', event.target.value); change('clearApiKey', false) }} /></label>
        {current.hasApiKey && <label className="check"><input type="checkbox" checked={fields.clearApiKey ?? false}
          onChange={(event) => change('clearApiKey', event.target.checked)} />清除已保存的密钥</label>}
        <label>模型 <input value={fields.model} onChange={(event) => change('model', event.target.value)} placeholder="服务商提供的模型名称" /></label>
        <label>AI 使用方式
          <select value={fields.analysisMode} onChange={(event) => change('analysisMode', event.target.value as SettingsUpdate['analysisMode'])}>
            <option value="ask">暂不启用 AI</option><option value="on-demand">仅在阅读时主动使用</option><option value="automatic">导入时自动分析</option>
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={fields.vision} onChange={(event) => change('vision', event.target.checked)} />启用模型的视觉输入</label>
        <div><Button type="button" variant="outline" disabled={busy || !fields.model} onClick={() => void submit()}>测试连接</Button></div>
      </section>
      <section className="settings-section form" aria-labelledby="quiz-settings">
        <h2 id="quiz-settings">理解检验</h2>
        <p className="muted">新题组默认使用这两个选项，出题前也可以调整。</p>
        <QuizOptionsFields value={fields.quizDefaults} change={(value) => change('quizDefaults', value)} disabled={busy} />
      </section>
      <section className="settings-section form" aria-labelledby="appearance-settings">
        <h2 id="appearance-settings">外观</h2>
        <label>主题
          <select value={fields.theme} onChange={(event) => change('theme', event.target.value as SettingsUpdate['theme'])}>
            <option value="light">浅色</option><option value="dark">深色</option><option value="system">跟随系统</option>
          </select>
        </label>
      </section>
      <footer className="settings-actions">
        {feedback && <p className={feedback.failed ? 'feedback' : 'muted'} role="status">{feedback.text}</p>}
        <Button disabled={busy} type="submit">{busy ? '处理中…' : '保存设置'}</Button>
      </footer>
    </form>
  </main>
}
