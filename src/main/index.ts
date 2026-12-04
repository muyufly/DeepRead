import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, protocol, session } from 'electron'
import { makeStorage } from './storage'
import { registerAssetProtocol } from './assets'
import { registerIpc } from './ipc'

app.setName('DeepRead')
const profile = app.commandLine.getSwitchValue('user-data-dir')
if (profile) app.setPath('userData', resolve(profile))

protocol.registerSchemesAsPrivileged([
  { scheme: 'deepread-asset', privileges: { standard: true, secure: true, stream: true } }
])

if (!app.requestSingleInstanceLock()) app.quit()

function createWindow() {
  const file = join(import.meta.dirname, '../renderer/index.html')
  const startUrl = process.env.ELECTRON_RENDERER_URL || pathToFileURL(file).href
  const window = new BrowserWindow({
    width: 1260,
    height: 880,
    minWidth: 720,
    minHeight: 540,
    backgroundColor: '#faf9f5',
    icon: join(app.getAppPath(), 'resources/icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== startUrl) event.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) void window.loadURL(startUrl)
  else void window.loadFile(file)
}

app.on('second-instance', () => {
  const existing = BrowserWindow.getAllWindows()[0]
  if (!existing) return
  if (existing.isMinimized()) existing.restore()
  existing.focus()
})

app.whenReady().then(async () => {
  const store = makeStorage(app.getPath('userData'))
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  registerAssetProtocol(store)
  await registerIpc(store)
  createWindow()
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow()
  })
}).catch((error: unknown) => {
  console.error('DeepRead failed to start.', error instanceof Error ? error.message : '')
  app.quit()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
