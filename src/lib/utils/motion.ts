import { animate } from 'motion'

type MotionControls = ReturnType<typeof animate>

export type SidebarPanelMode = 'column' | 'dialog' | 'sheet'

export interface SidebarPanelParams {
  open: boolean
  mode: SidebarPanelMode
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1]
const EASE_DRAWER: [number, number, number, number] = [0.32, 0.72, 0, 1]

function reduceMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

interface PanelTarget {
  opacity: number
  transform: string
  pointerEvents: 'auto' | 'none'
}

function panelTarget(open: boolean, mode: SidebarPanelMode): PanelTarget {
  if (mode === 'dialog') {
    return {
      opacity: 1,
      transform: open ? 'translateX(0px)' : 'translateX(360px)',
      pointerEvents: open ? 'auto' : 'none',
    }
  }

  if (mode === 'sheet') {
    return {
      opacity: 1,
      transform: open ? 'translateY(0px)' : 'translateY(100%)',
      pointerEvents: open ? 'auto' : 'none',
    }
  }

  return {
    opacity: open ? 1 : 0,
    transform: open ? 'translateX(0px)' : 'translateX(10px)',
    pointerEvents: open ? 'auto' : 'none',
  }
}

function setPanelTarget(node: HTMLElement, target: PanelTarget): void {
  node.style.opacity = String(target.opacity)
  node.style.transform = target.transform
  node.style.pointerEvents = target.pointerEvents
}

export function animateSidebarPanel(node: HTMLElement, params: SidebarPanelParams) {
  let controls: MotionControls | undefined
  let previous = { ...params }

  setPanelTarget(node, panelTarget(params.open, params.mode))

  return {
    update(next: SidebarPanelParams) {
      if (next.open === previous.open && next.mode === previous.mode) return

      controls?.stop()

      const target = panelTarget(next.open, next.mode)
      const modeChanged = next.mode !== previous.mode
      previous = { ...next }

      node.style.pointerEvents = target.pointerEvents

      if (modeChanged || reduceMotion()) {
        setPanelTarget(node, target)
        return
      }

      if (next.mode === 'dialog' || next.mode === 'sheet') {
        node.style.opacity = '1'
        controls = animate(
          node,
          { transform: target.transform },
          { type: 'tween', duration: next.open ? 0.3 : 0.2, ease: EASE_DRAWER },
        )
        return
      }

      const currentOpacity = Number.parseFloat(getComputedStyle(node).opacity) || 0
      controls = animate(
        node,
        {
          opacity: [currentOpacity, target.opacity],
          transform: target.transform,
        },
        { type: 'tween', duration: next.open ? 0.22 : 0.16, ease: EASE_OUT },
      )
    },
    destroy() {
      controls?.stop()
    },
  }
}

function setRailTarget(node: HTMLElement, open: boolean): void {
  node.style.opacity = open ? '0' : '1'
  node.style.transform = open ? 'translateX(-4px)' : 'translateX(0px)'
  node.style.pointerEvents = open ? 'none' : 'auto'
}

export function animateSidebarRail(node: HTMLElement, open: boolean) {
  let controls: MotionControls | undefined
  let previous = open

  setRailTarget(node, open)

  return {
    update(next: boolean) {
      if (next === previous) return

      controls?.stop()
      previous = next
      node.style.pointerEvents = next ? 'none' : 'auto'

      if (reduceMotion()) {
        setRailTarget(node, next)
        return
      }

      controls = animate(
        node,
        {
          opacity: next ? 0 : 1,
          transform: next ? 'translateX(-4px)' : 'translateX(0px)',
        },
        { duration: next ? 0.12 : 0.16, ease: EASE_OUT },
      )
    },
    destroy() {
      controls?.stop()
    },
  }
}

export function animateScrim(node: HTMLElement, open: boolean) {
  let controls: MotionControls | undefined
  let previous = open

  node.style.opacity = open ? '1' : '0'
  node.style.pointerEvents = open ? 'auto' : 'none'

  return {
    update(next: boolean) {
      if (next === previous) return

      controls?.stop()
      previous = next
      node.style.pointerEvents = next ? 'auto' : 'none'

      if (reduceMotion()) {
        node.style.opacity = next ? '1' : '0'
        return
      }

      controls = animate(
        node,
        { opacity: next ? 1 : 0 },
        { duration: next ? 0.2 : 0.14, ease: EASE_OUT },
      )
    },
    destroy() {
      controls?.stop()
    },
  }
}

export function animateTranslationText(node: HTMLElement, mode: string) {
  let animation: Animation | undefined
  let previous = mode

  return {
    update(next: string) {
      if (next === previous) return

      previous = next
      animation?.cancel()

      if (reduceMotion()) {
        node.style.opacity = '1'
        node.style.transform = 'translateY(0px)'
        return
      }

      animation = node.animate(
        [
          { opacity: 0, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(0px)' },
        ],
        { duration: 180, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      )
    },
    destroy() {
      animation?.cancel()
    },
  }
}
