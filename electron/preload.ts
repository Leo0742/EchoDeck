import { contextBridge, ipcRenderer } from 'electron'
import type { AnswerEvent, AskRequest, EchoDeckApi, SafeConfig, SettingValue, SttEvent, TextContextEvent, VisualAnswerEvent, VisualAnswerRequest, VisualFollowUpRequest } from '../src/types'
import { VISUAL_ASK_CHANNEL, VISUAL_EVENT_CHANNEL, VISUAL_SHORTCUT_CHANNEL } from '../src/visualIpc'
import { COMPACT_SHORTCUT_CHANNEL } from './compactShortcut'

const api: EchoDeckApi = {
  getConfig: () => ipcRenderer.invoke('app:get-config') as Promise<SafeConfig>,
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (values: Record<string, SettingValue>) => ipcRenderer.invoke('settings:save', values),
  revealSettingSecret: (key: string) => ipcRenderer.invoke('settings:reveal-secret', key),
  copySettingSecret: (key: string) => ipcRenderer.invoke('settings:copy-secret', key),
  requestMicrophone: () => ipcRenderer.invoke('permissions:microphone') as Promise<boolean>,
  startTranscription: () => ipcRenderer.invoke('stt:start'),
  stopTranscription: () => ipcRenderer.invoke('stt:stop'),
  sendAudio: (pcm) => ipcRenderer.send('stt:audio', pcm),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  setCompactMode: (active) => ipcRenderer.invoke('compact-mode:set', active),
  onCompactModeShortcut: (callback) => {
    const listener = () => callback()
    ipcRenderer.on(COMPACT_SHORTCUT_CHANNEL, listener)
    return () => ipcRenderer.removeListener(COMPACT_SHORTCUT_CHANNEL, listener)
  },
  ask: (request: AskRequest) => ipcRenderer.invoke('answers:ask', request),
  getTextContext: () => ipcRenderer.invoke('text-context:get'),
  newTextTopic: () => ipcRenderer.invoke('text-context:new-topic'),
  askScreen: (request: VisualAnswerRequest) => ipcRenderer.invoke(VISUAL_ASK_CHANNEL, request),
  followUpVisual: (request: VisualFollowUpRequest) => ipcRenderer.invoke('visual-answer:follow-up', request),
  cancelVisualAnswer: () => ipcRenderer.invoke('visual-answer:cancel'),
  openScreenRecordingSettings: () => ipcRenderer.invoke('screen-recording:open-settings'),
  getStealth: () => ipcRenderer.invoke('stealth:get') as Promise<boolean>,
  toggleStealth: () => ipcRenderer.invoke('stealth:toggle') as Promise<boolean>,
  onStealthToggle: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, active: boolean) => callback(active)
    ipcRenderer.on('stealth:toggle', listener)
    return () => ipcRenderer.removeListener('stealth:toggle', listener)
  },
  onVisualAskScreenShortcut: (callback) => {
    const listener = () => callback()
    ipcRenderer.on(VISUAL_SHORTCUT_CHANNEL, listener)
    return () => ipcRenderer.removeListener(VISUAL_SHORTCUT_CHANNEL, listener)
  },
  onVisualVoiceFollowUpShortcut: (callback) => {
    const listener = () => callback()
    ipcRenderer.on('visual:voice-follow-up-shortcut', listener)
    return () => ipcRenderer.removeListener('visual:voice-follow-up-shortcut', listener)
  },
  onSttEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: SttEvent) => callback(payload)
    ipcRenderer.on('stt:event', listener)
    return () => ipcRenderer.removeListener('stt:event', listener)
  },
  onAnswerEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: AnswerEvent) => callback(payload)
    ipcRenderer.on('answer:event', listener)
    return () => ipcRenderer.removeListener('answer:event', listener)
  },
  onTextContextEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: TextContextEvent) => callback(payload)
    ipcRenderer.on('text-context:event', listener)
    return () => ipcRenderer.removeListener('text-context:event', listener)
  },
  onVisualAnswerEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: VisualAnswerEvent) => callback(payload)
    ipcRenderer.on(VISUAL_EVENT_CHANNEL, listener)
    return () => ipcRenderer.removeListener(VISUAL_EVENT_CHANNEL, listener)
  }
}

contextBridge.exposeInMainWorld('echodeck', api)
