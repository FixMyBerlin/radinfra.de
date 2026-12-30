import { ArrowPathIcon, PauseIcon, PlayIcon } from '@heroicons/react/24/solid'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createRenderer } from './scene/createRenderer'
import type { Scene } from './scene/createScene'

const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Props = { scene: Scene; paused: boolean }

export const Stage = ({ scene, paused }: Props) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useMemo(() => createRenderer(scene), [scene])
  const [time, setTime] = useState(() => (prefersStill() ? scene.duration : 0))
  const [playing, setPlaying] = useState(() => !prefersStill())
  const { width, height } = scene.layout
  const ended = time >= scene.duration
  const running = playing && !paused && !ended

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (context) renderer.draw(context, time)
  }, [renderer, time])

  useEffect(() => {
    if (!running) return
    let last: number | undefined
    let request = requestAnimationFrame(function tick(now) {
      // A tab in the background gets no frames; do not jump ahead when it comes back.
      const step = last === undefined ? 0 : Math.min(0.1, (now - last) / 1000)
      last = now
      setTime((current) => Math.min(scene.duration, current + step))
      request = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(request)
  }, [running, scene.duration])

  const toggle = () => {
    if (ended) setTime(0)
    setPlaying(ended || !playing)
  }
  const Icon = ended ? ArrowPathIcon : running ? PauseIcon : PlayIcon
  const label = ended ? 'Noch einmal abspielen' : running ? 'Pause' : 'Abspielen'
  const summary = scene.categories
    .map(({ label, share }) => `${label} ${(share * 100).toFixed(1).replace('.', ',')} %`)
    .join(', ')

  return (
    <div className="flex flex-col items-center gap-4">
      <canvas
        ref={canvas}
        width={width}
        height={height}
        role="img"
        aria-label={`${scene.title}. ${summary}`}
        className="h-auto max-h-[min(calc(100dvh-13rem),52rem)] min-h-80 max-w-full rounded-lg shadow-2xl ring-1 ring-white/10"
        style={{ aspectRatio: `${width} / ${height}` }}
      />
      <div className="flex w-full max-w-xl items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          disabled={paused}
          aria-label={label}
          title={label}
          className="flex size-11 flex-none cursor-pointer items-center justify-center rounded-full bg-white/10 text-white inset-ring inset-ring-white/10 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300 disabled:opacity-50"
        >
          <Icon className="size-5" />
        </button>
        <input
          type="range"
          min={0}
          max={scene.duration}
          step={0.01}
          value={time}
          disabled={paused}
          aria-label="Zeitpunkt"
          aria-valuetext={`${time.toFixed(0)} von ${scene.duration} Sekunden`}
          onChange={(event) => {
            setPlaying(false)
            setTime(Number(event.target.value))
          }}
          className="w-full accent-yellow-300"
        />
        <span className="w-20 flex-none text-right text-sm text-teal-200 tabular-nums">
          {time.toFixed(0)} / {scene.duration} s
        </span>
      </div>
    </div>
  )
}
