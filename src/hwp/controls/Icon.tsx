const SVG = {
  plus: <><path d="M12 5v14M5 12h14"/></>,
  md: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15V9l2.5 3L12 9v6M16 9v6M14 13l2 2 2-2"/></>,
  grid: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/></>,
  form: <><path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h3"/></>,
  photo: <><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/></>,
  clip: <><path d="M8.6 4.6H6.6a2.1 2.1 0 0 0-2.1 2.1v12.2a2.1 2.1 0 0 0 2.1 2.1h10.8a2.1 2.1 0 0 0 2.1-2.1V6.7a2.1 2.1 0 0 0-2.1-2.1h-2"/><rect x="8.6" y="2.8" width="6.8" height="3.6" rx="1.2"/><path d="M10.4 10.4v-.3c0-.5.4-.9.9-.9h4.4c.5 0 .9.4.9.9v3.6c0 .5-.4.9-.9.9h-.4"/><rect x="7.8" y="11.4" width="6.8" height="5.6" rx=".9"/></>,
  fit: <><path d="M4 6h16M4 12h11M4 18h16"/><path d="M18 10l2 2-2 2"/></>,
  oneline: <><path d="M4 12h16"/><path d="M7 9l-3 3 3 3M17 9l3 3-3 3"/></>,
  sub: <><path d="M4 6l7 9M11 6l-7 9"/><path d="M15 15h4l-4 4h4"/></>,
  num: <><path d="M6 5h2v6M5 11h4M5 15h3.5a1.5 1.5 0 0 1 0 3H6l3.5 2"/><path d="M13 7h7M13 13h7M13 19h7"/></>,
  check: <><path d="m5 12 4 4 10-10"/></>,
  save: <><rect x="4" y="4" width="16" height="16" rx="2" strokeDasharray="3 2"/></>,
  omega: <><path d="M6 19h4v-2a6 6 0 1 1 4 0v2h4"/></>,
} as const

export type IconName = keyof typeof SVG

export function Icon({ name }: { name: IconName }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{SVG[name]}</svg>
}
