/**======> Reference By Comment <======
 * ===> 01 - Image Formats & Browser Processing
 */

import { type ToolId } from '@/lib/tools/tools'
import { uid } from '@/lib/utils'

//=====> Image Formats & Browser Processing <=====//

export type OutputFormat = 'png' | 'jpeg' | 'webp'

export const FORMATS: { id: OutputFormat; label: string; mime: string; ext: string }[] = [
  { id: 'png', label: 'PNG', mime: 'image/png', ext: 'png' },
  { id: 'jpeg', label: 'JPEG', mime: 'image/jpeg', ext: 'jpg' },
  { id: 'webp', label: 'WebP', mime: 'image/webp', ext: 'webp' },
]

export function formatMime(format: OutputFormat): { mime: string; ext: string } {
  const found = FORMATS.find((entry) => entry.id === format) ?? FORMATS[0]
  return { mime: found.mime, ext: found.ext }
}

export function stripExtension(name: string): string {
  return name.replace(/\.[^.]+$/, '') || 'image'
}

export interface BatchEntry {
  id: string
  name: string
  source: string
  image: HTMLImageElement
  width: number
  height: number
}

export interface BatchResult {
  error?: string
  dataUrl?: string
  extension?: string
  palette?: string[]
}

export interface ProcessSettings {
  width: number
  height: number
  format: OutputFormat
  quality: number
  tint: string
  intensity: number
}

//=====> Image Processing <=====//

const MAX_DIMENSION = 8192
const MAX_PIXELS = 32_000_000

function checkDimensions(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 ||
      width > MAX_DIMENSION || height > MAX_DIMENSION || width * height > MAX_PIXELS) {
    throw new Error('Use dimensions up to 8,192 pixels per side and 32 megapixels')
  }
}

function canvasFor(image: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
  checkDimensions(width, height)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')
  context.drawImage(image, 0, 0, width, height)
  return canvas
}

function extractPalette(image: HTMLImageElement): string[] {
  //===> Downscale For Speed <===//
  const size = 96
  const ratio = Math.min(size / image.width, size / image.height, 1)
  const canvas = canvasFor(
    image,
    Math.max(1, Math.round(image.width * ratio)),
    Math.max(1, Math.round(image.height * ratio)),
  )
  const context = canvas.getContext('2d')
  if (!context) return []

  //===> Quantize Buckets <===//
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data
  const buckets = new Map<string, number>()
  for (let index = 0; index < data.length; index += 16) {
    if (data[index + 3] < 128) continue
    const red = data[index] & 0xf0
    const green = data[index + 1] & 0xf0
    const blue = data[index + 2] & 0xf0
    const key = `#${red.toString(16).padStart(2, '0')}${green
      .toString(16)
      .padStart(2, '0')}${blue.toString(16).padStart(2, '0')}`
    buckets.set(key, (buckets.get(key) ?? 0) + 1)
  }

  return [...buckets.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 10)
    .map(([hex]) => hex)
}

export function processImage(
  image: HTMLImageElement,
  mode: ToolId,
  settings: ProcessSettings,
  target?: { width: number; height: number },
): BatchResult {
  //===> Palette Path <===//
  if (mode === 'palette') return { palette: extractPalette(image) }

  const targetWidth =
    mode === 'resize'
      ? Math.max(1, Math.round(target?.width ?? settings.width))
      : image.width
  const targetHeight =
    mode === 'resize'
      ? Math.max(1, Math.round(target?.height ?? settings.height))
      : image.height

  const canvas = canvasFor(image, targetWidth, targetHeight)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not available')

  //===> Tint Composite <===//
  if (mode === 'tint') {
    context.globalCompositeOperation = 'color'
    context.globalAlpha = settings.intensity / 100
    context.fillStyle = settings.tint
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.globalAlpha = 1
    context.globalCompositeOperation = 'source-over'
  }

  const { mime, ext } = formatMime(mode === 'convert' ? settings.format : 'png')
  const dataUrl = canvas.toDataURL(mime, settings.quality)
  if (!dataUrl.startsWith(`data:${mime};base64,`)) throw new Error('Could not encode this image in the chosen format')
  return { dataUrl, extension: ext }
}

export function loadBatchEntry(file: File): Promise<BatchEntry> {
  return new Promise((resolve, reject) => {
    if (file.size > 32 * 1024 * 1024) {
      reject(new Error('Choose an image file of up to 32 MiB'))
      return
    }
    const source = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () =>
      resolve({
        id: uid(),
        name: file.name,
        source,
        image,
        width: image.width,
        height: image.height,
      })
    image.onerror = () => {
      URL.revokeObjectURL(source)
      reject(new Error(`Could not read ${file.name}`))
    }
    image.src = source
  })
}

export function triggerDownload(name: string, href: string): void {
  const anchor = document.createElement('a')
  anchor.href = href
  anchor.download = name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
}
