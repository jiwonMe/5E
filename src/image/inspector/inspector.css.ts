import { globalStyle } from '@vanilla-extract/css'

globalStyle('#inspector [data-ai-label-review-draft-notice]', {
  fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)', padding: 8,
  border: '1px solid var(--border)', borderRadius: 6,
})
globalStyle('#inspector .insp-group-action', { padding: '6px 8px' })
globalStyle('#inspector .insp-group-action > button, #inspector .insp-science-action', {
  padding: '4px 10px', fontSize: 11, cursor: 'pointer', border: '1px solid var(--border)',
  borderRadius: 6, background: 'var(--bg-input)', color: 'var(--text-primary)', width: '100%',
})
globalStyle('#inspector .insp-image-locks', {
  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 10px', alignItems: 'center',
})
globalStyle('#inspector .insp-image-locks > label', {
  display: 'flex', alignItems: 'center', gap: 6, margin: 0, cursor: 'pointer',
})

const fontField = {
  border: '1px solid var(--border)', borderRadius: 6, padding: '2px 4px',
  background: 'var(--bg-input)', color: 'var(--text-primary)',
}
globalStyle('#inspector .insp-font-family', { ...fontField, flex: 1, minWidth: 0, fontSize: 12 })
globalStyle('#inspector .insp-font-size', { ...fontField, width: 56, fontSize: 11, textAlign: 'center' })
globalStyle('#inspector .insp-science-action', { marginTop: 6 })
