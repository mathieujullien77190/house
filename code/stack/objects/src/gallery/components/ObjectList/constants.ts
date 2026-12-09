const ITEM = 'min-h-10 w-full rounded-md px-3 py-1.5 text-left text-sm'

export const CLASSES = {
  list: 'max-h-48 shrink-0 overflow-y-auto rounded-lg border border-line bg-card p-2 lg:max-h-none lg:w-64',
  category: 'flex min-h-10 w-full items-center justify-between rounded-md px-3 py-1.5 text-left text-xs font-semibold uppercase text-muted',
  item: `${ITEM} text-fg`,
  selected: `${ITEM} bg-accent text-white`,
}
