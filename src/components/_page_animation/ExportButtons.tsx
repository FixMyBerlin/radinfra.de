import { slugify } from '@components/utils/slugify'
import { ArrowDownTrayIcon, PhotoIcon } from '@heroicons/react/24/outline'
import { useEffect, useRef, useState } from 'react'
import { download, exportImage, exportVideo, VideoNotSupportedError } from './export/exportVideo'
import type { Scene } from './scene/createScene'
import { primaryButton, progressStyles, secondaryButton } from './ui'

// Firefox for Android has no video encoder. The page renders in the browser only, so this is safe here.
const canCreateVideo = typeof VideoEncoder !== 'undefined'
const noVideoText = /android/i.test(navigator.userAgent)
  ? 'Dieser Browser kann keine Videos erzeugen. In Chrome für Android geht es.'
  : 'Dieser Browser kann keine Videos erzeugen. Das geht in einem aktuellen Chrome, Edge, Firefox oder Safari.'

type Props = {
  scene: Scene | undefined
  exporting: boolean
  setExporting: (exporting: boolean) => void
}

export const ExportButtons = ({ scene, exporting, setExporting }: Props) => {
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState<{ scene: Scene; text: string }>()
  const abort = useRef<AbortController>(null)
  useEffect(() => () => abort.current?.abort(), [])

  const save = async (create: () => Promise<{ blob: Blob; extension: string }>) => {
    if (!scene) return
    setMessage(undefined)
    try {
      const { blob, extension } = await create()
      download(blob, `${slugify(scene.title) || 'radinfra'}${extension}`)
      const size = (blob.size / 1_000_000).toFixed(1).replace('.', ',')
      setMessage({ scene, text: `Gespeichert (${size} MB).` })
    } catch (error) {
      if (abort.current?.signal.aborted) return
      console.error('ERROR exporting animation', error)
      const text =
        error instanceof VideoNotSupportedError
          ? noVideoText
          : 'Der Export ist fehlgeschlagen. Bitte versuche es noch einmal.'
      setMessage({ scene, text })
    }
  }

  const saveVideo = async () => {
    const controller = new AbortController()
    abort.current = controller
    setProgress(0)
    setExporting(true)
    await save(() => exportVideo(scene!, controller.signal, setProgress))
    setExporting(false)
  }

  return (
    <div className="space-y-3">
      {exporting && (
        <label className="block text-sm text-teal-100">
          Video wird erstellt: {Math.round(progress * 100)} %
          <progress value={progress} className={`${progressStyles} mt-2 block w-full`} />
        </label>
      )}
      <div className="flex gap-2">
        {canCreateVideo && (
          // One button for both, so the keyboard focus stays.
          <button
            type="button"
            className={`${exporting ? secondaryButton : primaryButton} flex-1`}
            disabled={!scene}
            onClick={(event) => {
              // The second click of a double click must not cancel.
              if (event.detail > 1) return
              if (exporting) abort.current?.abort()
              else saveVideo()
            }}
          >
            {exporting ? (
              'Abbrechen'
            ) : (
              <>
                <ArrowDownTrayIcon aria-hidden className="size-5" /> Video speichern
              </>
            )}
          </button>
        )}
        {!exporting && (
          <button
            type="button"
            className={canCreateVideo ? secondaryButton : `${primaryButton} flex-1`}
            disabled={!scene}
            onClick={() => {
              abort.current = null
              save(() => exportImage(scene!))
            }}
          >
            <PhotoIcon aria-hidden className="size-5" />{' '}
            {canCreateVideo ? 'Bild' : 'Bild speichern'}
          </button>
        )}
      </div>
      {!canCreateVideo && <p className="text-sm text-teal-100">{noVideoText}</p>}
      <p role="status" className="text-sm text-teal-200 empty:hidden">
        {message?.scene === scene ? message?.text : undefined}
      </p>
    </div>
  )
}
