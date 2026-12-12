import { globalStyle } from '@vanilla-extract/css'

globalStyle('.eqc-overlay', {
  position: 'fixed',
  inset: '0',
  zIndex: '10060',
  background: 'rgba(1,4,9,.55)',
  display: 'grid',
  placeItems: 'center',
  font: '13px "IBM Plex Sans KR",-apple-system,sans-serif',
  color: 'var(--ds-ink,#e6edf3)',
})

globalStyle('.eqc-box', {
  background: 'var(--ds-panel-2,#161b22)',
  border: '1px solid var(--ds-line-strong,#30363d)',
  borderRadius: '12px',
  boxShadow: '0 24px 60px #000c',
  display: 'flex',
  flexDirection: 'column',
  maxHeight: '92vh',
  maxWidth: '96vw',
})

globalStyle('.eqc-hd', {
  padding: '16px 18px 12px',
  fontSize: '16px',
  fontWeight: '700',
})

globalStyle('.eqc-cards', {
  display: 'grid',
  gap: '12px',
  padding: '0 18px',
  overflow: 'auto',
})

globalStyle('.eqc-card', {
  border: '1px solid var(--ds-line-strong,#2b313b)',
  borderRadius: '10px',
  background: '#11161d',
  overflow: 'hidden',
})

globalStyle('.eqc-card.need', {
  boxShadow: '0 0 0 1px #8a6d2f',
})

globalStyle('.eqc-card.off', {
  opacity: '.45',
})

globalStyle('.eqc-im', {
  position: 'relative',
  background: '#fff',
})

globalStyle('.eqc-im img', {
  width: '100%',
  height: '100%',
  objectFit: 'contain',
  display: 'block',
})

globalStyle('.eqc-im input', {
  position: 'absolute',
  left: '8px',
  top: '8px',
  width: '16px',
  height: '16px',
  accentColor: '#3d6ab0',
})

globalStyle('.eqc-nm', {
  position: 'absolute',
  right: '8px',
  top: '8px',
  background: '#0d1117cc',
  color: '#fff',
  fontSize: '12px',
  fontWeight: '600',
  padding: '2px 8px',
  borderRadius: '9px',
})

globalStyle('.eqc-ctl', {
  padding: '9px 10px 10px',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
})

globalStyle('.eqc-row', {
  display: 'flex',
  gap: '8px',
  flexWrap: 'wrap',
  alignItems: 'center',
})

globalStyle('.eqc-bx', {
  display: 'inline-flex',
  padding: '3px',
  gap: '2px',
  border: '1px solid var(--ds-line-strong,#30363d)',
  borderRadius: '8px',
  background: '#0d1117',
  height: '30px',
  boxSizing: 'border-box',
})

globalStyle('.eqc-bx.need', {
  borderColor: '#8a6d2f',
})

globalStyle('.eqc-bx button', {
  height: '100%',
  minHeight: '0',
  padding: '0 14px',
  border: '0',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--ds-ink-3,#8b949e)',
  font: 'inherit',
  fontSize: '13px',
  cursor: 'pointer',
})

globalStyle('.eqc-bx button[aria-pressed="true"]', {
  background: 'var(--ds-hover,#21262d)',
  color: 'var(--ds-ink,#e6edf3)',
  fontWeight: '600',
})

globalStyle('.eqc-req', {
  height: '30px',
  border: '1px solid var(--ds-line-strong,#30363d)',
  borderRadius: '6px',
  background: '#0d1117',
  color: 'var(--ds-ink,#e6edf3)',
  padding: '0 9px',
  font: 'inherit',
  fontSize: '12.5px',
  width: '100%',
  boxSizing: 'border-box',
})

globalStyle('.eqc-note', {
  margin: '10px 18px 0',
  fontSize: '12px',
  color: '#c9a55a',
  minHeight: '16px',
})

globalStyle('.eqc-ft', {
  display: 'flex',
  gap: '8px',
  alignItems: 'center',
  padding: '14px 18px',
  borderTop: '1px solid var(--ds-line-strong,#262c36)',
  marginTop: '12px',
  background: '#11161d',
  borderRadius: '0 0 12px 12px',
})

globalStyle('.eqc-bt', {
  height: '34px',
  padding: '0 14px',
  borderRadius: '7px',
  border: '1px solid var(--ds-line-strong,#30363d)',
  background: '#0f1319',
  color: 'var(--ds-ink-2,#d6dde6)',
  font: 'inherit',
  fontSize: '13px',
  cursor: 'pointer',
})

globalStyle('.eqc-bt:disabled', {
  opacity: '.45',
  cursor: 'default',
})

globalStyle('.eqc-bt.pri', {
  background: 'linear-gradient(#26395a,#1f2f4a)',
  borderColor: '#3d5578',
  color: '#fff',
  fontWeight: '600',
})
