import { afterEach, describe, expect, it, vi } from 'vitest'
import { installViewportHeight } from './viewport'

afterEach(() => {
  vi.unstubAllGlobals()
})

function setup(height = 844) {
  let resize: (() => void) | undefined
  let frame: FrameRequestCallback | null = null
  const style = new Map<string, string>()

  const viewport = {
    height,
    addEventListener: (type: string, listener: () => void) => {
      if (type === 'resize') resize = listener
    },
    removeEventListener: () => {},
  }

  vi.stubGlobal('window', { visualViewport: viewport })
  vi.stubGlobal('document', {
    documentElement: {
      style: {
        setProperty: (name: string, value: string) => style.set(name, value),
        removeProperty: (name: string) => style.delete(name),
      },
    },
  })
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    frame = null
  })

  return {
    style,
    setHeight(next: number) {
      viewport.height = next
      resize?.()
      frame?.(0)
    },
  }
}

describe('installViewportHeight', () => {
  it('writes the visual viewport height and follows changes', () => {
    const env = setup(844)
    const remove = installViewportHeight()

    expect(env.style.get('--app-height')).toBe('844px')

    env.setHeight(612)
    expect(env.style.get('--app-height')).toBe('612px')

    remove()
    expect(env.style.has('--app-height')).toBe(false)
  })

  it('does nothing when the API is absent', () => {
    vi.stubGlobal('window', {})
    vi.stubGlobal('document', { documentElement: { style: {} } })

    const remove = installViewportHeight()

    expect(typeof remove).toBe('function')
    remove()
  })
})
