import path from 'node:path'
import { app, BrowserWindow, clipboard, globalShortcut, ipcMain, session, shell, systemPreferences } from 'electron'
import { config, envPath, safeConfig } from './config'
import { SpeechKitStream } from './speechkit'
import { AnswerCoordinator } from './answers'
import { VisualAnswerCoordinator } from './visualAnswer'
import type { AskRequest, VisualAnswerRequest, VisualFollowUpRequest } from '../src/types'
import { openScreenRecordingSettings } from './screenSettings'
import {
  registerVisualShortcut,
  registerVisualVoiceFollowUpShortcut,
  sendVisualAskScreenShortcut,
  sendVisualVoiceFollowUpShortcut,
  type VisualShortcutRegistration
} from './visualShortcut'
import { registerTextNewTopicShortcut } from './textContextShortcut'
import { SettingsService } from './settingsService'
import { VISUAL_ASK_CHANNEL, VISUAL_EVENT_CHANNEL } from '../src/visualIpc'
import { CompactWindowController, handleCompactModeSet } from './compactWindow'
import { compactShortcutLog, registerCompactShortcut, sendCompactModeShortcut } from './compactShortcut'

let mainWindow: BrowserWindow | null = null
let speechKit: SpeechKitStream | null = null
let answers: AnswerCoordinator | null = null
let visualAnswer: VisualAnswerCoordinator | null = null
let visualShortcut: VisualShortcutRegistration | null = null
let visualVoiceFollowUpShortcut: VisualShortcutRegistration | null = null
let textNewTopicShortcut: VisualShortcutRegistration | null = null
let stealthShortcut: VisualShortcutRegistration | null = null
let compactShortcut: VisualShortcutRegistration | null = null
let stealthActive = false
let compactWindow = new CompactWindowController({
  compactWidth: config.ui.compactWindowWidth,
  compactHeight: config.ui.compactWindowHeight
})

function toggleStealth() {
  if (!mainWindow) return
  stealthActive = !stealthActive
  mainWindow.setContentProtection(stealthActive)
  mainWindow.webContents.send('stealth:toggle', stealthActive)
}

function installVisualShortcut() {
  visualShortcut?.dispose()
  visualVoiceFollowUpShortcut?.dispose()
  textNewTopicShortcut?.dispose()
  stealthShortcut?.dispose()
  compactShortcut?.dispose()
  visualShortcut = registerVisualShortcut(
    globalShortcut,
    config.vision.shortcut,
    config.vision.shortcutFallback,
    () => sendVisualAskScreenShortcut(mainWindow?.webContents)
  )
  visualVoiceFollowUpShortcut = config.vision.voiceFollowUpEnabled
    ? registerVisualVoiceFollowUpShortcut(
        globalShortcut,
        config.vision.voiceFollowUpShortcut,
        () => sendVisualVoiceFollowUpShortcut(mainWindow?.webContents)
      )
    : null
  textNewTopicShortcut = registerTextNewTopicShortcut(
    globalShortcut,
    config.textContext.newTopicShortcut,
    () => answers?.newTopic()
  )
  stealthShortcut = registerTextNewTopicShortcut(
    globalShortcut,
    config.stealthShortcut,
    () => toggleStealth()
  )
  compactShortcut = registerCompactShortcut(
    globalShortcut,
    config.compactShortcut,
    config.compactShortcutFallback,
    () => {
      console.info('[EchoDeck][Compact] global shortcut triggered')
      sendCompactModeShortcut(mainWindow?.webContents)
    }
  )
  const compactDiagnostic = compactShortcutLog(compactShortcut.diagnostic)
  if (compactShortcut.diagnostic.registeredShortcut) console.info('[EchoDeck][Compact] global shortcut registration', compactDiagnostic)
  else console.warn('[EchoDeck][Compact] global shortcut unavailable', compactDiagnostic)
}

function createWindow() {
  compactWindow = new CompactWindowController({
    compactWidth: config.ui.compactWindowWidth,
    compactHeight: config.ui.compactWindowHeight
  })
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
  visualAnswer = new VisualAnswerCoordinator(mainWindow)
  installVisualShortcut()

  mainWindow.once('ready-to-show', () => mainWindow?.show())

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
  }

  mainWindow.on('closed', () => {
    speechKit?.stop()
    answers?.stop()
    visualAnswer?.cancel()
    visualShortcut?.dispose()
    visualVoiceFollowUpShortcut?.dispose()
    textNewTopicShortcut?.dispose()
    stealthShortcut?.dispose()
    compactShortcut?.dispose()
    speechKit = null
    answers = null
    visualAnswer = null
    visualShortcut = null
    visualVoiceFollowUpShortcut = null
    textNewTopicShortcut = null
    stealthShortcut = null
    compactShortcut = null
    mainWindow = null
  })
}

app.whenReady().then(() => {
  const settings = new SettingsService(envPath)
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media')
  })

  ipcMain.handle('app:get-config', () => safeConfig(visualShortcut?.diagnostic, visualVoiceFollowUpShortcut?.diagnostic, textNewTopicShortcut?.diagnostic, compactShortcut?.diagnostic))
  ipcMain.handle('settings:get', () => settings.snapshot())
  ipcMain.handle('settings:save', (_event, values) => settings.save(values))
  ipcMain.handle('settings:reveal-secret', (_event, key: string) => settings.revealSecret(key))
  ipcMain.handle('settings:copy-secret', (_event, key: string) => {
    const result = settings.revealSecret(key)
    if (!result.ok) return result
    clipboard.writeText(result.value ?? '')
    return { ok: true }
  })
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
  ipcMain.handle('clipboard:write', (_event, text: string) => {
    clipboard.writeText(text)
  })
  ipcMain.handle('compact-mode:set', (_event, active: boolean) => {
    return handleCompactModeSet(compactWindow, mainWindow, active)
  })
  ipcMain.handle('answers:ask', async (_event, request: AskRequest) => {
    try {
      void answers?.ask(request)
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  })
  ipcMain.handle('text-context:get', () => answers?.getTextContext() ?? { enabled: config.textContext.enabled, compactContext: '', turnCount: 0, charCount: 0 })
  ipcMain.handle('text-context:new-topic', () => {
    if (!answers) return { ok: false, error: 'Text context is unavailable' }
    answers.newTopic()
    return { ok: true }
  })
  ipcMain.handle(VISUAL_ASK_CHANNEL, (_event, request: VisualAnswerRequest) => {
    console.info('[EchoDeck][Visual] ask-screen IPC received', { source: request.source })
    if (!visualAnswer) return { ok: false, error: 'Visual Answer is unavailable' }
    void visualAnswer.ask(request).catch((error) => {
      const message = error instanceof Error ? error.message : String(error)
      console.error('[EchoDeck][Visual] unhandled Ask Screen failure', message.slice(0, 300))
      mainWindow?.webContents.send(VISUAL_EVENT_CHANNEL, { type: 'error', kind: 'capture', message })
    })
    return { ok: true }
  })
  ipcMain.handle('visual-answer:follow-up', (_event, request: VisualFollowUpRequest) => {
    if (!visualAnswer) return { ok: false, error: 'Visual Answer is unavailable' }
    return visualAnswer.followUp(request)
  })
  ipcMain.handle('visual-answer:cancel', () => visualAnswer?.cancel())
  ipcMain.handle('screen-recording:open-settings', async () => {
    try {
      await openScreenRecordingSettings((url) => shell.openExternal(url))
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) }
    }
  })

  ipcMain.handle('stealth:get', () => stealthActive)
  ipcMain.handle('stealth:toggle', () => {
    toggleStealth()
    return stealthActive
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
  visualAnswer?.cancel()
  visualShortcut?.dispose()
  visualVoiceFollowUpShortcut?.dispose()
  textNewTopicShortcut?.dispose()
  stealthShortcut?.dispose()
  compactShortcut?.dispose()
  visualShortcut = null
  visualVoiceFollowUpShortcut = null
  textNewTopicShortcut = null
  stealthShortcut = null
  compactShortcut = null
})

process.on('uncaughtException', (error) => {
  console.error('[EchoDeck] Uncaught error:', error.message)
})

void config
