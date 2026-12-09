const BUTTON = 'min-h-10 rounded-md border px-3 py-2 text-sm font-medium'

export const SPEED = { min: 0.1, max: 3, step: 0.1 }

export const CLASSES = {
  panel: 'flex shrink-0 flex-col gap-3 rounded-lg border border-line bg-card p-3 lg:w-72 lg:overflow-y-auto',
  label: 'flex flex-col gap-1 text-sm',
  caption: 'flex justify-between gap-2 text-muted',
  range: 'h-8 w-full',
  color: 'h-10 w-full cursor-pointer rounded-md border border-line bg-card',
  toggle: 'size-6 accent-accent',
  select: 'min-h-10 w-full rounded-md border border-line bg-card px-2 text-fg',
  button: `${BUTTON} border-line text-fg`,
  download: `${BUTTON} border-accent bg-accent text-white disabled:opacity-60`,
  error: 'text-sm text-danger',
}
