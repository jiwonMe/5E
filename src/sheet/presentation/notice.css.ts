import { globalStyle, keyframes, style } from '@vanilla-extract/css'

const appear = keyframes({
  from: { opacity: 0, translate: '0 8px' },
  to: { opacity: 1, translate: '0 0' },
})

export const notice = style({
  position: 'fixed', right: 16, bottom: 40, zIndex: 60, pointerEvents: 'none',
  display: 'grid', gridTemplateColumns: 'auto 1fr', alignItems: 'start',
  gap: 8, width: 300, padding: '12px 10px 12px 14px', borderRadius: 8,
  background: 'var(--ds-raise)', color: 'var(--ds-ink)',
  boxShadow: 'var(--ds-shadow-float,0 8px 28px rgba(0,0,0,.45)),0 0 0 1px var(--ds-line)',
  fontSize: 13, lineHeight: 1.45,
  selectors: {
    '&[hidden]': { display: 'none' },
    '&.in': {
      animation: `${appear} 220ms cubic-bezier(.2,.9,.25,1.06)`,
      '@media': { '(prefers-reduced-motion: reduce)': { animation: 'none' } },
    },
  },
})

globalStyle(`.${notice} i`, {
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
  width: 18, height: 18, marginTop: 1, borderRadius: '50%', fontStyle: 'normal',
  fontSize: 11, fontWeight: 700, background: 'color-mix(in srgb,var(--ds-success) 20%,transparent)',
  color: 'var(--ds-success)',
})
globalStyle(`.${notice}[data-error=true] i`, {
  background: 'color-mix(in srgb,var(--ds-danger) 20%,transparent)', color: 'var(--ds-danger)',
})
globalStyle(`.${notice} p`, { margin: 0, minWidth: 0, overflowWrap: 'anywhere' })
