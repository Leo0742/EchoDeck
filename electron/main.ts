import path from 'node:path'
import { app, BrowserWindow, ipcMain, session, systemPreferences } from 'electron'
import { config, safeConfig } from './config'
import { SpeechKitStream } from './speechkit'
import { AnswerCoordinator } from './answers'
import type { AskRequest } from '../src/types'

let mainWindow: BrowserWindow | null = null
let speechKit: SpeechKitStream | null = null
let answers: AnswerCoordinator | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1040,
    minHeight: 680,
    show: false,
    title: 'EchoDeck',
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#09131e',
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  speechKit = new SpeechKitStream(mainWindow)
  answers = new AnswerCoordinator(mainWindow)

  mainWindow.once('ready-to-show', () => mainWindow?.show())

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    speechKit?.stop()
    answers?.stop()
    speechKit = null
    answers = null
    mainWindow = null
  })
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media')
  })

  ipcMain.handle('app:get-config', () => safeConfig())
  ipcMain.handle('permissions:microphone', async () => {
    if (process.platform !== 'darwin') return true
    const status = systemPreferences.getMediaAccessStatus('microphone')
    if (status === 'granted') return true
    if (status === 'denied' || status === 'restricted') return false
    return systemPreferences.askForMediaAccess('microphone')
  })
  ipcMain.handle('stt:start', () => {
    try {
      speechKit?.start()
      return { ok: true }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      mainWindow?.webContents.send('stt:event', { type: 'error', message })
      return { ok: false, error: message }
    }
  })
  ipcMain.on('stt:audio', (_event, audio: ArrayBuffer) => {
    speechKit?.write(Buffer.from(audio))
  })
  ipcMain.handle('stt:stop', () => speechKit?.stop())
  ipcMain.handle('answers:ask', async (_event, request: AskRequest) => {
    try {
      void answers?.ask(request)
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  })

  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  speechKit?.stop()
  answers?.stop()
})

process.on('uncaughtException', (error) => {
  console.error('[EchoDeck] Uncaught error:', error.message)
})

void config
