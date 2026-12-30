import { createCanvas, createRenderer } from '../scene/createRenderer'
import type { Scene } from '../scene/createScene'

const FRAMES_PER_SECOND = 30
const BITRATE = 12_000_000

export class VideoNotSupportedError extends Error {}

/** Renders every frame on its own, so a slow computer takes longer but drops nothing. */
export const exportVideo = async (
  scene: Scene,
  signal: AbortSignal,
  onProgress: (share: number) => void,
) => {
  const {
    BufferTarget,
    CanvasSource,
    getFirstEncodableVideoCodec,
    Mp4OutputFormat,
    Output,
    WebMOutputFormat,
  } = await import('mediabunny')
  const { width, height } = scene.layout
  const encoding = { width, height, bitrate: BITRATE }

  // H.264 plays everywhere. Browsers without an encoder for it (some Firefox and Linux) get WebM.
  const mp4Codec = await getFirstEncodableVideoCodec(['avc'], encoding)
  const codec = mp4Codec ?? (await getFirstEncodableVideoCodec(['vp9', 'vp8'], encoding))
  if (!codec) throw new VideoNotSupportedError()
  const format = mp4Codec ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat()

  const { canvas, context } = createCanvas(scene.layout)
  const renderer = createRenderer(scene)
  const target = new BufferTarget()
  const output = new Output({ format, target })
  const video = new CanvasSource(canvas, { codec, bitrate: BITRATE })
  output.addVideoTrack(video, { frameRate: FRAMES_PER_SECOND })
  await output.start()

  try {
    const frames = Math.round(scene.duration * FRAMES_PER_SECOND)
    for (let frame = 0; frame < frames; frame++) {
      signal.throwIfAborted()
      renderer.draw(context, frame / FRAMES_PER_SECOND)
      await video.add(frame / FRAMES_PER_SECOND, 1 / FRAMES_PER_SECOND)
      onProgress((frame + 1) / frames)
      // Let the page paint the progress and react to "Abbrechen".
      // Browsers stretch timers in hidden tabs to a second and more.
      if (frame % 5 === 0 && !document.hidden) await new Promise((resolve) => setTimeout(resolve))
    }
    signal.throwIfAborted()
    await output.finalize()
    signal.throwIfAborted()
  } catch (error) {
    if (output.state !== 'finalized') await output.cancel()
    throw error
  }
  return {
    blob: new Blob([target.buffer!], { type: format.mimeType }),
    extension: format.fileExtension,
  }
}

/** The finished chart as still image. */
export const exportImage = async (scene: Scene) => {
  const { canvas, context } = createCanvas(scene.layout)
  createRenderer(scene).draw(context, scene.duration)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('PNG export failed')
  return { blob, extension: '.png' }
}

export const download = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
