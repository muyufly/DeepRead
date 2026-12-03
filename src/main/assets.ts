import { randomUUID } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { protocol } from 'electron'
import { replaceFile, type Storage } from './storage'

export const articleIdPattern = /^[a-z0-9-]{1,64}$/

const imageTypes: Record<string, string> = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.avif': 'image/avif'
}

export function assetUrl(id: string, filename: string) {
  return 'deepread-asset://' + id + '/' + filename
}

export function pdfPath(store: Storage, id: string) {
  return join(store.assets, id, 'original.pdf')
}

export async function saveImage(store: Storage, id: string, originalName: string, bytes: Uint8Array) {
  const extension = extname(originalName).toLowerCase()
  if (!imageTypes[extension] || !bytes.length || bytes.length > 20 * 1024 * 1024) return
  const filename = randomUUID() + extension
  await replaceFile(join(store.assets, id, filename), bytes)
  return assetUrl(id, filename)
}

export async function readAsset(store: Storage, url: string) {
  const parsed = new URL(url)
  const name = parsed.pathname.slice(1)
  const mime = imageTypes[extname(name)]
  if (parsed.protocol !== 'deepread-asset:' || !articleIdPattern.test(parsed.hostname) ||
      !/^[a-z0-9-]+\.[a-z0-9]+$/.test(name) || !mime) throw new Error('图片资源不可用。')
  const path = join(store.assets, parsed.hostname, name)
  if ((await stat(path)).size > 20 * 1024 * 1024) throw new Error('图片文件过大。')
  return { bytes: await readFile(path), mime }
}

export function registerAssetProtocol(store: Storage) {
  protocol.handle('deepread-asset', async (request) => {
    try {
      if (request.method !== 'GET') return new Response(null, { status: 405 })
      const { bytes, mime } = await readAsset(store, request.url)
      return new Response(new Uint8Array(bytes), {
        headers: { 'Content-Type': mime, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" }
      })
    } catch {
      return new Response(null, { status: 404 })
    }
  })
}
