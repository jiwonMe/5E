import { globalStyle } from '@vanilla-extract/css'

globalStyle('textarea.exam-inline-inplace', {
  position: 'fixed',
  transform: 'translate(-50%,-50%)',
  zIndex: 2000,
  minWidth: '3em',
  lineHeight: '1.2',
  padding: '1px 4px',
  border: '1.5px solid #6ba4f8',
  borderRadius: '4px',
  background: 'rgba(255,255,255,.96)',
  color: '#111',
  resize: 'none',
  outline: 'none',
  fontFamily: 'inherit',
  textAlign: 'center',
})
