import { useLayoutEffect, useState } from 'react'
import { useEditor } from './session'

const groups = {
  cut: ['CROP', 'DELAYED_CUT', 'ERASE'],
  text: ['T', 'LABELER'],
  angle: ['ARC', 'RIGHTANGLE'],
}
type Group = keyof typeof groups

function position(trigger: HTMLElement, menu: HTMLElement) {
  const zoom = Number.parseFloat(getComputedStyle(document.body).zoom) || 1
  const button = trigger.getBoundingClientRect()
  const panel = trigger.closest('#panel-left')?.getBoundingClientRect()
  const popup = menu.getBoundingClientRect()
  const right = panel?.right || button.right
  let left = Math.max(button.right, right) + 12
  let top = button.top
  if (left + popup.width > window.innerWidth - 8) {
    left = Math.max(8, right - popup.width)
    top = Math.min(button.bottom + 12, window.innerHeight - popup.height - 8)
  }
  menu.style.left = Math.round(left / zoom) + 'px'
  menu.style.top = Math.round(Math.max(8, top) / zoom) + 'px'
}

export function useChooser(tool: string) {
  const editor = useEditor()
  const [open, setOpen] = useState<Group>()
  const [choosing, setChoosing] = useState(false)
  useLayoutEffect(() => {
    if (!editor || !open) return
    const trigger = document.getElementById('tool-' + open + '-merged')!
    const menu = document.getElementById('chooser-' + open)!
    position(trigger, menu)
    const close = () => {
      setOpen(undefined)
      setChoosing(false)
    }
    const escape = editor.registerEscapeLayer(menu, () => {
      close()
      trigger.focus()
    })
    const outside = (event: MouseEvent) => {
      if ((event.target as Element).closest('.tool-btn')) close()
    }
    document.addEventListener('click', outside)
    // 고른 도구로 캔버스에 그리는 동안에는 묶음을 열어 둔다.
    const stop = editor.state.subscribe((s) => {
      if (!groups[open].includes(s.activeTool)) close()
      else setChoosing(false)
    })
    return () => {
      escape()
      stop()
      document.removeEventListener('click', outside)
    }
  }, [open, editor])
  return {
    active: choosing ? '' : tool,
    trigger(group: Group) {
      const selected = !choosing && groups[group].includes(tool)
      return {
        className: 'tool-btn' + (selected ? ' is-active' : '') + (open === group ? ' is-open' : ''),
        'aria-expanded': open === group,
        onClick(event: React.MouseEvent) {
          event.stopPropagation()
          setOpen(open === group ? undefined : group)
          setChoosing(open !== group)
        },
      }
    },
    menu(group: Group) {
      return { hidden: open !== group, 'data-persistent': 'true', onClick: () => setChoosing(false) }
    },
  }
}
