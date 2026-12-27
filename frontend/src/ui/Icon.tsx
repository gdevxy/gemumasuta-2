const PATHS = {
  add: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  brush: 'M20 4c-5 2-9 6-10 9l1 1c3-1 7-5 9-10zM9 14c-3 0-3 3-5 5 3 1 7 0 7-3',
  check: 'M5 12.5l4.5 4.5L19 7',
  close: 'M6 6l12 12M18 6L6 18',
  companion: 'M12 3l2 6.5L20.5 12 14 14.5 12 21l-2-6.5L3.5 12 10 9.5z',
  down: 'M5 9l7 7 7-7',
  forward: 'M9 5l7 7-7 7',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  minus: 'M5 12h14',
  leave: 'M12 3v8M7 6.5a8 8 0 1 0 10 0',
  pen: 'M4 20l1-4L16 5l3 3L8 19l-4 1z',
  person: 'M12 4a4 4 0 1 0 .01 0M4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5',
  remove: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  scroll: 'M7 4h11v13a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3h9v3M7 4v13M11 8.5h3.5M11 12.5h3.5',
  screen: 'M4 5h16v11H4zM9 20h6',
  undo: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9',
  up: 'M5 15l7-7 7 7',
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'grip' ? 3.4 : 2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
