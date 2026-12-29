const PATHS = {
  add: 'M12 5v14M5 12h14',
  again: 'M19.5 12a7.5 7.5 0 1 1-2.5-5.6M17.5 2.5v4.3h-4.3',
  alert: 'M12 4L2.8 20h18.4zM12 10v4.5M12 17.3h.01',
  back: 'M15 5l-7 7 7 7',
  book: 'M12 6.5C10 5 7 4.5 3.5 4.5v13.5c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2V4.5C17 4.5 14 5 12 6.5zM12 6.5V20',
  books: 'M4.5 4h4v16h-4zM8.5 7h4v13h-4zM13.6 7.8l3.9-1 3.4 12.4-3.9 1z',
  bring: 'M9.5 4a4 4 0 1 0 .01 0M2 20.5c1-4 4-5.5 7.5-5.5 1.8 0 3.5.4 4.8 1.4M18.5 14v7M15 17.5h7',
  brush: 'M20 4c-5 2-9 6-10 9l1 1c3-1 7-5 9-10zM9 14c-3 0-3 3-5 5 3 1 7 0 7-3',
  calendar: 'M4 6h16v14H4zM4 10.5h16M8 3.5v4M16 3.5v4',
  check: 'M5 12.5l4.5 4.5L19 7',
  clock: 'M12 3.5a8.5 8.5 0 1 0 .01 0M12 8v4.5l3 2',
  close: 'M6 6l12 12M18 6L6 18',
  companion: 'M12 3l2 6.5L20.5 12 14 14.5 12 21l-2-6.5L3.5 12 10 9.5z',
  copy: 'M9 9h11v11H9zM5.5 15H4V4h11v1.5',
  creature: 'M4 9c0-3 1-5 2-6 1 2 2.5 2.7 6 2.7S17 5 18 3c1 1 2 3 2 6 0 7-3.5 11.5-8 11.5S4 16 4 9zM9 11.5h.01M15 11.5h.01M9.5 16c1.5 1 3.5 1 5 0',
  cup: 'M4.5 9.5h12v6a4.5 4.5 0 0 1-4.5 4.5H9a4.5 4.5 0 0 1-4.5-4.5zM16.5 11h1a2.7 2.7 0 0 1 0 5.4h-1M8.5 3v3M12.5 3v3',
  dice: 'M4.5 4.5h15v15h-15zM9 9h.01M12 12h.01M15 15h.01',
  down: 'M5 9l7 7 7-7',
  flame: 'M12.5 3c.5 4.5 5 5.5 5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.3-4 2.3-5 .3 1.6.9 2.3 1.7 2.6C11.3 9 11 6 12.5 3z',
  forward: 'M9 5l7 7-7 7',
  ghost: 'M5 20.5V11a7 7 0 0 1 14 0v9.5l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2zM9.7 10.5h.01M14.3 10.5h.01',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  heart: 'M12 20C5.5 15.5 3.5 12.5 3.5 9.3A4.3 4.3 0 0 1 12 8a4.3 4.3 0 0 1 8.5 1.3c0 3.2-2 6.2-8.5 10.7z',
  hourglass: 'M6 3h12M6 21h12M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9',
  look: 'M10.5 4a6.5 6.5 0 1 0 .01 0M15.5 15.5L20.5 20.5',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  minus: 'M5 12h14',
  key: 'M8 11.5a4.2 4.2 0 1 0 .01 0M11 12.5L20 3.5M16 7.5l3.5 3.5',
  leave: 'M12 3v8M7 6.5a8 8 0 1 0 10 0',
  lock: 'M5 11h14v9.5H5zM8 11V8a4 4 0 0 1 8 0v3',
  music: 'M9 17.5V5.5l11-2.5v12M9 17.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 15a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM9 9.5L20 7',
  next: 'M6 5l9 7-9 7zM18.5 5v14',
  outside: 'M13 4h7v7M20 4l-9 9M9 5H4v15h15v-5',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  pages: 'M12 5v15M4 5h16v15H4z',
  pause: 'M8.5 5v14M15.5 5v14',
  pen: 'M4 20l1-4L16 5l3 3L8 19l-4 1z',
  person: 'M12 4a4 4 0 1 0 .01 0M4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5',
  people: 'M9 4.5a3.6 3.6 0 1 0 .01 0M2.5 19.5c.7-3.7 3.2-5 6.5-5s5.8 1.3 6.5 5M16 4.8a3.6 3.6 0 0 1 0 6.9M18 14.8c1.9.6 3.1 2.1 3.5 4.7',
  picture: 'M4 5h16v14H4zM8.5 9h.01M4 17l5-4 3.5 2.5L16 11l4 4',
  pin: 'M8 3.5h8M9.5 3.5v6L6 14h12l-3.5-4.5v-6M12 14v7',
  place: 'M12 21c-4.5-5-6.5-8-6.5-11a6.5 6.5 0 0 1 13 0c0 3-2 6-6.5 11zM12 9.8h.01',
  play: 'M8 5l11 7-11 7z',
  plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  question: 'M12 3.5a8.5 8.5 0 1 0 .01 0M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.1.9-1.1 1.6M12 16.7h.01',
  remove: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  scroll: 'M7 4h11v13a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3h9v3M7 4v13M11 8.5h3.5M11 12.5h3.5',
  screen: 'M4 5h16v11H4zM9 20h6',
  stop: 'M6.5 6.5h11v11h-11z',
  swords: 'M4 4l12 12M20 4L8 16M13.5 18.5l5-5M10.5 18.5l-5-5M17 17l3 3M7 17l-3 3',
  tabular: 'M4 5h16v14H4zM4 10h16M10 10v9',
  talk: 'M4 5h16v11h-8.5L7 20v-4H4z',
  undo: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9',
  unsaid: 'M4 5h16v11h-8.5L7 20v-4H4zM9.5 8.3l5 4.5M14.5 8.3l-5 4.5',
  unseen: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM5 19.5L19 4.5',
  up: 'M5 15l7-7 7 7',
  upload: 'M12 15V4M7.5 8.5L12 4l4.5 4.5M4 15v5h16v-5',
  voice: 'M4 10v4h3.5l5 4V6l-5 4zM16 9.5a4 4 0 0 1 0 5M18.5 6.5a8 8 0 0 1 0 11',
  world: 'M12 3.5a8.5 8.5 0 1 0 .01 0M3.5 12h17M12 3.5c-4.5 5-4.5 12 0 17M12 3.5c4.5 5 4.5 12 0 17',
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
      strokeWidth={name === 'grip' || name === 'more' ? 3.4 : 2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
