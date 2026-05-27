import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  openXlsx: (): Promise<number[] | null> => ipcRenderer.invoke('open-xlsx'),
  readResource: (relPath: string): Promise<number[] | null> => ipcRenderer.invoke('read-resource', relPath),
  openTemp: (files: { name: string; data: number[] }[]): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('open-temp', files),
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
}
