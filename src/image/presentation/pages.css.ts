import { globalStyle } from '@vanilla-extract/css'

globalStyle('.page-tab-bar', {
  flex: '0 0 auto',
  display: 'flex',
  alignItems: 'flex-end',
  gap: '2px',
  padding: '0 8px',
  minHeight: '32px',
  borderTop: '1px solid var(--border)',
  background: 'var(--bg-panel)',
})
globalStyle('.page-tabs', {
  display: 'flex',
  alignItems: 'flex-end',
  gap: '2px',
  flex: '0 1 auto',
  minWidth: '0',
  overflowX: 'auto',
  overflowY: 'hidden',
  scrollbarWidth: 'thin',
})
globalStyle('.page-tab', {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  position: 'relative',
  flex: '0 0 90px',
  width: '90px',
  minWidth: '0',
  boxSizing: 'border-box',
  padding: '6px 12px',
  marginTop: '4px',
  border: '1px solid transparent',
  borderBottom: 'none',
  borderRadius: '6px 6px 0 0',
  background: 'transparent',
  color: 'var(--text-secondary)',
  fontSize: '12px',
  lineHeight: '1.4',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  userSelect: 'none',
})
globalStyle('.page-tab:hover', {
  background: 'var(--btn-tool-hover)',
  color: 'var(--text-primary)',
})
globalStyle('.page-tab.is-active', {
  background: 'var(--control-selected-bg)',
  color: 'var(--control-selected-text)',
  borderColor: 'var(--accent)',
})
globalStyle('.page-tab-name', {
  textAlign: 'center',
  flex: '1',
  minWidth: '0',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
})
globalStyle('.page-tab-close', {
  position: 'absolute',
  right: '3px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '18px',
  height: '18px',
  marginLeft: '5px',
  padding: '0',
  border: '0',
  borderRadius: '4px',
  color: 'inherit',
  background: 'transparent',
  font: '600 14px/1 system-ui',
  cursor: 'pointer',
  opacity: '0',
})
globalStyle('.page-tab:is(:hover,.is-active) .page-tab-close', {
  opacity: '.78',
})
globalStyle('.page-tab-close:hover:not(:disabled)', {
  opacity: '1',
  background: 'color-mix(in srgb,currentColor 18%,transparent)',
})
globalStyle('.page-tab-close:focus-visible', {
  opacity: '1',
  outline: '2px solid currentColor',
  outlineOffset: '1px',
})
globalStyle('.page-tab-close:disabled', {
  visibility: 'hidden',
})
globalStyle('.page-add-btn', {
  flex: 'none',
  width: '26px',
  height: '26px',
  marginBottom: '3px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  background: 'var(--btn-tool-bg)',
  color: 'var(--text-secondary)',
  fontSize: '15px',
  lineHeight: '1',
  cursor: 'pointer',
})
globalStyle('.page-add-btn:hover', {
  background: 'var(--btn-tool-hover)',
  color: 'var(--text-primary)',
})
globalStyle('.page-ctx-menu', {
  minWidth: '150px',
  maxWidth: 'calc(100vw - 16px)',
  borderColor: 'var(--border)',
  overflowY: 'auto',
})
globalStyle('.page-ctx-sep', {
  height: '1px',
  margin: '4px 6px',
  background: 'var(--border)',
})
