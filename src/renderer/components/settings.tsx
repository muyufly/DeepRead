import { useState, type FormEvent } from 'react'
import type { PublicSettings, SettingsUpdate } from '../../shared/model'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'
import { errorMessage } from '@/lib/utils'

export function SettingsDialog({ current, onSave, close }: {
  current: PublicSettings; onSave(settings: PublicSettings): void; close(): void
}) {
  const [fields, setFields] = useState<SettingsUpdate>(current)
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)

  function change<K extends keyof SettingsUpdate>(key: K, value: SettingsUpdate[K]) {
    setFields((previous) => ({ ...previous, [key]: value }))
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault()
    setBusy(true)
    setFeedback('')
    try {
      if (!event) {
        await window.deepread.settings.test(fields)
        setFeedback('连接成功。')
      } else {
        onSave(await window.deepread.settings.update(fields))
        close()
      }
    } catch (error) {
      setFeedback(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <Modal title="设置" description="使用 AI 时，相关原文、选区、图片或测验词条会发送至你配置的模型服务。" close={close}>
    <form className="form" onSubmit={submit}>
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
      <label>主题
        <select value={fields.theme} onChange={(event) => change('theme', event.target.value as SettingsUpdate['theme'])}>
          <option value="light">浅色</option><option value="dark">深色</option><option value="system">跟随系统</option>
        </select>
      </label>
      {feedback && <p className="feedback" role="status">{feedback}</p>}
      <footer className="modal-actions">
        <Button type="button" variant="outline" disabled={busy || !fields.model} onClick={() => void submit()}>测试连接</Button>
        <Button disabled={busy} type="submit">{busy ? '处理中…' : '保存设置'}</Button>
      </footer>
    </form>
  </Modal>
}
