import { globalStyle } from '@vanilla-extract/css'

globalStyle('#rhwp-exam-workspace .exam-fig-batch', {
  display: 'flex',
  gap: '4px',
  flexWrap: 'wrap',
  margin: '0 0 8px',
  alignItems: 'center',
})

globalStyle('#rhwp-exam-workspace .exam-fig-batch button', {
  minHeight: '0',
  height: '24px',
  padding: '0 8px',
  borderRadius: '6px',
  border: '1px solid var(--ds-line-strong,#30363d)',
  background: '#161b22',
  color: '#d6dde6',
  font: 'inherit',
  fontSize: '11px',
  lineHeight: '1',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
})

globalStyle('#rhwp-exam-workspace .exam-fig-batch button.pri', {
  background: 'linear-gradient(#2a4673,#203659)',
  borderColor: '#4469a3',
  color: '#fff',
  fontWeight: '600',
})

globalStyle('#rhwp-exam-workspace .exam-fig-batch button:disabled', {
  opacity: '.45',
  cursor: 'default',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-figure-cell', {
  flexDirection: 'column',
  borderRadius: '8px',
  overflow: 'hidden',
  background: 'var(--ds-raise,#161b22)',
  boxShadow: '0 0 0 1px var(--ds-line-strong,#30363d)',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-figure-cell>.exam-figure', {
  width: '100%',
  flex: 'none',
  borderRadius: '0',
  boxShadow: 'none',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-figure-cell .exam-figure-text', {
  padding: '5px 8px 4px',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-fig-krow', {
  display: 'flex',
  alignItems: 'center',
  gap: '4px',
  padding: '4px 5px 5px',
  borderTop: '1px solid rgba(255,255,255,.06)',
  background: '#11161d',
  minWidth: '0',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-fig-kseg', {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  flex: '1',
  minWidth: '0',
  background: '#0b0f14',
  border: '1px solid #30363d',
  borderRadius: '5px',
  padding: '1px',
  gap: '1px',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-fig-kseg button', {
  minHeight: '0',
  minWidth: '0',
  height: '20px',
  lineHeight: '1',
  margin: '0',
  padding: '0 2px',
  border: '0',
  background: 'transparent',
  color: '#8b949e',
  font: 'inherit',
  fontSize: '10.5px',
  borderRadius: '4px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-fig-kseg button[aria-pressed="true"]', {
  background: '#1e3252',
  color: '#fff',
  fontWeight: '600',
})

globalStyle('#rhwp-exam-workspace #exam-figures .exam-fig-krow .exam-figure-convert', {
  position: 'static',
  minHeight: '0',
  height: '22px',
  lineHeight: '1',
  margin: '0',
  padding: '0 6px',
  flexShrink: '0',
  whiteSpace: 'nowrap',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '10.5px',
})
