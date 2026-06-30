import { contextBridge, ipcRenderer } from 'electron'
import type { AnswerEvent, AskRequest, EchoDeckApi, SafeConfig, SttEvent } from '../src/types'

const api: EchoDeckApi = {
  getConfig: () => ipcRenderer.invoke('app:get-config') as Promise<SafeConfig>,
  requestMicrophone: () => ipcRenderer.invoke('permissions:microphone') as Promise<boolean>,
  startTranscription: () => ipcRenderer.invoke('stt:start'),
  stopTranscription: () => ipcRenderer.invoke('stt:stop'),
  sendAudio: (pcm) => ipcRenderer.send('stt:audio', pcm),
  ask: (request: AskRequest) => ipcRenderer.invoke('answers:ask', request),
  onSttEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: SttEvent) => callback(payload)
    ipcRenderer.on('stt:event', listener)
    return () => ipcRenderer.removeListener('stt:event', listener)
  },
  onAnswerEvent: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: AnswerEvent) => callback(payload)
    ipcRenderer.on('answer:event', listener)
    return () => ipcRenderer.removeListener('answer:event', listener)
  }
}

contextBridge.exposeInMainWorld('echodeck', api)
