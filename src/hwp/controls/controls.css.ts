import { globalStyle } from '@vanilla-extract/css'

const workspace = '#rhwp-exam-workspace'
const marks = workspace + ' .exam-topbar .exam-marks-top'
const tabs = workspace + ' .exam-left-tools .exam-side-tabs'
globalStyle(workspace + ' .exam-mode-host', { display: 'contents' })

globalStyle(marks, {
  height: 28, padding: '0 10px', borderRadius: 7, border: '1px solid var(--exam-line,#d0d7de)',
  background: 'transparent', color: 'inherit', font: '500 12px/1 var(--font-sans,sans-serif)', cursor: 'pointer', marginLeft: 6,
})
globalStyle(marks + '[aria-pressed="true"]', {
  background: 'rgba(37,99,235,0.12)', borderColor: 'rgba(37,99,235,0.45)', color: '#1d4ed8',
})
globalStyle(tabs, {
  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4, margin: '6px 0 8px', padding: 3,
  borderRadius: 8, background: 'rgba(255,255,255,.04)', border: '1px solid var(--ds-line-strong,#30363d)',
})
globalStyle(tabs + ' button', {
  minHeight: 0, height: 26, padding: '0 8px', border: 0, borderRadius: 6, font: '500 12px/1 var(--font-sans,sans-serif)',
  cursor: 'pointer', background: 'transparent', color: '#8b949e',
})
globalStyle(tabs + ' button[aria-selected="true"]', { fontWeight: 600, background: '#1e3252', color: '#fff' })

const picturePane = workspace + ' [data-ei-panel="pic"]'
globalStyle(picturePane + ' .ei-sw + .ei-row', { marginTop: 6 })
globalStyle(picturePane + ' .ei-hint + .ei-row', { marginTop: 8 })
