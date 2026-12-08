/**
 * Keep the app shell at the height the user can actually see.
 *
 * On a phone the layout viewport often does not shrink when the keyboard opens,
 * so a `100dvh` shell stays full height and the input ends up behind the
 * keyboard. `visualViewport.height` is the visible height; writing it to
 * `--app-height` lets the shell follow it.
 */
export function installViewportHeight(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}

  const viewport = window.visualViewport
  if (!viewport) return () => {}

  const root = document.documentElement
  let frame = 0

  const apply = () => {
    frame = 0
    root.style.setProperty('--app-height', `${Math.round(viewport.height)}px`)
  }

  const schedule = () => {
    if (frame) return
    frame = requestAnimationFrame(apply)
  }

  apply()
  viewport.addEventListener('resize', schedule)
  viewport.addEventListener('scroll', schedule)

  return () => {
    viewport.removeEventListener('resize', schedule)
    viewport.removeEventListener('scroll', schedule)
    if (frame) cancelAnimationFrame(frame)
    root.style.removeProperty('--app-height')
  }
}
