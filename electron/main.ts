import { app, BrowserWindow, protocol, ipcMain, dialog, shell } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, mkdirSync } from 'fs'
import { tmpdir } from 'os'
import { is } from '@electron-toolkit/utils'

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { secure: true, standard: true, supportFetchAPI: true, corsEnabled: true } },
])

function resourceBase(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'app-resources')
    : join(__dirname, '../../resources')
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1100,
    height: 750,
    minWidth: 900,
    minHeight: 600,
    title: '경산여중 출결문서뚝딱',
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      sandbox: false,
    },
  })

  win.setMenuBarVisibility(false)

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  protocol.handle('app', (request) => {
    const relPath = decodeURIComponent(request.url.replace('app://', ''))
    const filePath = join(resourceBase(), relPath)
    try {
      const data = readFileSync(filePath)
      const ext = filePath.split('.').pop()?.toLowerCase() ?? ''
      const mime: Record<string, string> = {
        ttf: 'font/ttf',
        otf: 'font/otf',
        hwpx: 'application/zip',
      }
      return new Response(data, {
        headers: {
          'Content-Type': mime[ext] ?? 'application/octet-stream',
          'Access-Control-Allow-Origin': '*',
        },
      })
    } catch {
      return new Response('Not found', { status: 404 })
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

ipcMain.handle('read-resource', (_event, relPath: string) => {
  try {
    return Array.from(readFileSync(join(resourceBase(), relPath)))
  } catch {
    return null
  }
})

ipcMain.handle('open-xlsx', async () => {
  const result = await dialog.showOpenDialog({
    title: '학생 명단 xlsx 파일 선택',
    filters: [{ name: 'Excel', extensions: ['xlsx', 'xls'] }],
    properties: ['openFile'],
  })
  if (result.canceled || !result.filePaths[0]) return null
  return Array.from(readFileSync(result.filePaths[0]))
})

ipcMain.handle('open-temp', async (_event, files: { name: string; data: number[] }[]) => {
  const tmpDir = join(tmpdir(), `출결_${Date.now()}`)
  mkdirSync(tmpDir, { recursive: true })

  for (const f of files) {
    const p = join(tmpDir, f.name)
    writeFileSync(p, Buffer.from(f.data))
    await shell.openPath(p)
  }

  return { ok: true }
})
