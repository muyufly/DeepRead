import { contextBridge, ipcRenderer } from 'electron'
import type { DeepReadApi } from '../shared/api'

const api: DeepReadApi = {
  article: {
    list: () => ipcRenderer.invoke('article:list'),
    get: (id) => ipcRenderer.invoke('article:get', id),
    import: (source) => ipcRenderer.invoke('article:import', source),
    delete: (id) => ipcRenderer.invoke('article:delete', id),
    mode: (id, mode) => ipcRenderer.invoke('article:mode', id, mode),
    rate: (id, rating) => ipcRenderer.invoke('article:rate', id, rating),
    pdf: (id) => ipcRenderer.invoke('article:pdf', id),
    original: (id) => ipcRenderer.invoke('article:original', id),
    onChanged(listener) {
      const handler = (_event: Electron.IpcRendererEvent, id: string) => listener(id)
      ipcRenderer.on('article:changed', handler)
      return () => ipcRenderer.removeListener('article:changed', handler)
    }
  },
  annotation: {
    list: (id) => ipcRenderer.invoke('annotation:list', id),
    explain: (id, blockId) => ipcRenderer.invoke('annotation:explain', id, blockId)
  },
  vocabulary: {
    list: () => ipcRenderer.invoke('vocabulary:list'),
    save: (data, explanation) => ipcRenderer.invoke('vocabulary:save', data, explanation),
    update: (id, mastery) => ipcRenderer.invoke('vocabulary:update', id, mastery),
    delete: (id) => ipcRenderer.invoke('vocabulary:delete', id)
  },
  reading: {
    list: () => ipcRenderer.invoke('reading:list'),
    position: (id, location, progress) => ipcRenderer.invoke('reading:position', id, location, progress),
    record: (id, seconds) => ipcRenderer.invoke('reading:record', id, seconds)
  },
  ai: {
    analyze: (id) => ipcRenderer.invoke('ai:analyze', id),
    define: (selection) => ipcRenderer.invoke('ai:define', selection),
    parse: (selection) => ipcRenderer.invoke('ai:parse', selection),
    ask: (id, blockId, question) => ipcRenderer.invoke('ai:ask', id, blockId, question),
    quiz: (id, options, blockId) => ipcRenderer.invoke('ai:quiz', id, options, blockId),
    vocabularyQuiz: (entryIds) => ipcRenderer.invoke('ai:vocabulary-quiz', entryIds)
  },
  quizArchive: {
    groups: () => ipcRenderer.invoke('quiz-archive:groups'),
    list: (id) => ipcRenderer.invoke('quiz-archive:list', id),
    save: (quiz) => ipcRenderer.invoke('quiz-archive:save', quiz),
    delete: (articleId, quizId) => ipcRenderer.invoke('quiz-archive:delete', articleId, quizId)
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    update: (settings) => ipcRenderer.invoke('settings:update', settings),
    test: (settings) => ipcRenderer.invoke('settings:test', settings)
  }
}

contextBridge.exposeInMainWorld('deepread', api)
