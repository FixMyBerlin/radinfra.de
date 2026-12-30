import type { ReactNode } from 'react'
import { twJoin } from 'tailwind-merge'

export const inputStyles =
  'block w-full min-w-0 rounded-md border-0 bg-white/5 px-3 py-2 text-base text-white outline-1 -outline-offset-1 outline-white/15 placeholder:text-teal-200/50 focus:ring-0 focus:outline-2 focus:-outline-offset-2 focus:outline-yellow-300'

const button =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-4 py-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-300 disabled:cursor-default disabled:opacity-50'

export const primaryButton = twJoin(
  button,
  'bg-yellow-300 text-teal-950 hover:bg-yellow-200 disabled:hover:bg-yellow-300',
)
export const secondaryButton = twJoin(
  button,
  'bg-white/10 text-white inset-ring inset-ring-white/10 hover:bg-white/20 disabled:hover:bg-white/10',
)

export const progressStyles =
  'h-1.5 overflow-clip rounded-full accent-yellow-300 [&::-webkit-progress-bar]:bg-white/10 [&::-webkit-progress-value]:bg-yellow-300'

type ChoiceProps<T extends string | number> = {
  legend: string
  name: string
  value: T
  options: { value: T; label: string; hint?: string; icon?: ReactNode }[]
  onChange: (value: T) => void
}

export const Choice = <T extends string | number>(props: ChoiceProps<T>) => {
  const { legend, name, value, options, onChange } = props
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-semibold text-white">{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md bg-white/5 px-1.5 py-2 text-center text-sm leading-tight text-teal-100 outline-1 -outline-offset-1 outline-white/10 hover:bg-white/10 hover:text-white has-checked:bg-yellow-300/10 has-checked:text-white has-checked:outline-2 has-checked:-outline-offset-2 has-checked:outline-yellow-300 has-focus-visible:ring-2 has-focus-visible:ring-white"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.icon && (
              <span aria-hidden className="flex h-8 items-center">
                {option.icon}
              </span>
            )}
            <span className="font-semibold">{option.label}</span>
            {option.hint && <span className="text-teal-200">{option.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** The outline of the video, true to its proportions. */
export const FormatIcon = ({ width, height }: { width: number; height: number }) => (
  <span
    className="block rounded-xs border-2 border-current"
    style={{
      width: (width / Math.max(width, height)) * 30,
      height: (height / Math.max(width, height)) * 30,
    }}
  />
)

const iconColors = '#818cf8 0 23%, #2dd4bf 0 39%, #e949ac 0'

export const ChartIcon = ({ type }: { type: 'balken' | 'ring' }) =>
  type === 'balken' ? (
    <span
      className="block h-3.5 w-12"
      style={{ background: `linear-gradient(90deg, ${iconColors})` }}
    />
  ) : (
    <span
      className="block size-8 rounded-full"
      style={{
        background: `conic-gradient(${iconColors})`,
        maskImage: 'radial-gradient(closest-side, transparent 58%, black 60%)',
      }}
    />
  )
