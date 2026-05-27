/// <reference types="vite/client" />

interface Window {
  api: {
    openXlsx: () => Promise<number[] | null>
    savePdfs: (files: { name: string; data: number[] }[]) => Promise<string | null>
    savePdf: (name: string, data: number[]) => Promise<string | null>
  }
}
