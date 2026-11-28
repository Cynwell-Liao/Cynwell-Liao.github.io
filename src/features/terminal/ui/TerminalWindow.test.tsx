import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  terminalTestProfile,
  terminalTestProjects,
} from '../model/terminal.test-fixtures'

import { TerminalWindow } from './TerminalWindow'

const renderTerminalWindow = (overrides?: {
  onClose?: () => void
  onToggleTheme?: () => void
  theme?: 'light' | 'dark'
}) =>
  render(
    <TerminalWindow
      onClose={overrides?.onClose ?? vi.fn()}
      onToggleTheme={overrides?.onToggleTheme ?? vi.fn()}
      profile={terminalTestProfile}
      projects={terminalTestProjects}
      theme={overrides?.theme ?? 'light'}
    />
  )

const getTerminalInput = () =>
  screen.getByLabelText<HTMLInputElement>('Terminal command input')

const submitCommand = (command: string) => {
  fireEvent.input(getTerminalInput(), { target: { value: command } })

  const form = getTerminalInput().closest('form')

  if (!form) {
    throw new Error('Terminal input is missing its form')
  }

  fireEvent.submit(form)
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('TerminalWindow', () => {
  it('renders modeless initial content and focuses the command input', () => {
    renderTerminalWindow()

    const dialog = screen.getByRole('dialog', { name: 'Terminal' })
    const output = screen.getByRole('log', { name: 'Terminal output' })
    const input = getTerminalInput()

    expect(dialog).toHaveAttribute('data-theme', 'light')
    expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
    expect(dialog).not.toHaveAttribute('aria-modal')
    expect(
      screen.getByText(`${terminalTestProfile.githubUsername} — Portfolio Shell`)
    ).toBeInTheDocument()
    expect(
      screen.getByText("Type 'help' for commands or 'ls' to explore.")
    ).toBeInTheDocument()
    expect(output).not.toContainElement(input)
    expect(input.closest('.terminal-screen')).toContainElement(output)
    expect(input).not.toHaveAttribute('placeholder')
    expect(input).toHaveFocus()
  })

  it('renders the dark terminal profile when the site is dark', () => {
    renderTerminalWindow({ theme: 'dark' })

    expect(screen.getByRole('dialog', { name: 'Terminal' })).toHaveAttribute(
      'data-theme',
      'dark'
    )
  })

  it('deactivates when keyboard focus leaves the window and reactivates on return', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    render(<button type="button">Next page control</button>)
    const dialog = screen.getByRole('dialog', { name: 'Terminal' })

    await user.tab()
    expect(screen.getByRole('button', { name: 'Resize terminal' })).toHaveFocus()
    expect(dialog).toHaveAttribute('data-active', 'true')
    await user.tab()
    expect(screen.getByRole('button', { name: 'Next page control' })).toHaveFocus()
    expect(dialog).toHaveAttribute('data-active', 'false')

    await user.tab({ shift: true })
    await user.tab({ shift: true })
    expect(getTerminalInput()).toHaveFocus()
    expect(dialog).toHaveAttribute('data-active', 'true')
  })

  it('restores active chrome after browser focus returns only when focus remains inside', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    render(<button type="button">Outside terminal</button>)
    const dialog = screen.getByRole('dialog', { name: 'Terminal' })

    fireEvent(window, new Event('blur'))
    expect(dialog).toHaveAttribute('data-active', 'false')
    fireEvent(window, new Event('focus'))
    expect(dialog).toHaveAttribute('data-active', 'true')
    expect(getTerminalInput()).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Outside terminal' }))
    fireEvent(window, new Event('blur'))
    fireEvent(window, new Event('focus'))
    expect(dialog).toHaveAttribute('data-active', 'false')
    expect(screen.getByRole('button', { name: 'Outside terminal' })).toHaveFocus()
  })

  it.each([
    { shift: false, step: 16 },
    { shift: true, step: 48 },
  ])('resizes with keyboard arrows in $step-pixel steps', async ({ shift, step }) => {
    vi.stubGlobal('innerWidth', 1200)
    vi.stubGlobal('innerHeight', 800)
    const user = userEvent.setup()
    renderTerminalWindow()
    const dialog = screen.getByRole('dialog', { name: 'Terminal' })
    const width = parseFloat(dialog.style.width)
    const height = parseFloat(dialog.style.height)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Resize terminal' })).toHaveFocus()

    const resize = async (key: string) => {
      await user.keyboard(shift ? `{Shift>}{${key}}{/Shift}` : `{${key}}`)
    }
    await resize('ArrowRight')
    expect(dialog).toHaveStyle({ width: `${String(width + step)}px` })
    expect(dialog).toHaveStyle({ height: `${String(height)}px` })
    await resize('ArrowDown')
    expect(dialog).toHaveStyle({ height: `${String(height + step)}px` })
    await resize('ArrowLeft')
    expect(dialog).toHaveStyle({ width: `${String(width)}px` })
    await resize('ArrowUp')
    expect(dialog).toHaveStyle({ height: `${String(height)}px` })

    await user.keyboard('{Enter}')
    expect(dialog).toHaveStyle({
      width: `${String(width)}px`,
      height: `${String(height)}px`,
    })
    expect(screen.getByRole('button', { name: 'Resize terminal' })).toHaveFocus()
  })

  it('runs commands through form submission and records command history', async () => {
    renderTerminalWindow()

    submitCommand('help')

    const user = userEvent.setup()
    fireEvent.input(getTerminalInput(), { target: { value: 'history' } })
    getTerminalInput().focus()
    await user.keyboard('{Enter}')

    expect(screen.getByText('Available commands:')).toBeInTheDocument()
    expect(screen.getByText(/1\s+help/u)).toBeInTheDocument()
    expect(screen.getByText(/2\s+history/u)).toBeInTheDocument()
    expect(getTerminalInput()).toHaveValue('')
  })

  it('clears terminal output', () => {
    renderTerminalWindow()

    submitCommand('clear')

    expect(
      screen.queryByText("Type 'help' for commands or 'ls' to explore.")
    ).not.toBeInTheDocument()
    expect(getTerminalInput()).toBeInTheDocument()
  })

  it('runs the theme toggle command', () => {
    const onToggleTheme = vi.fn()
    renderTerminalWindow({ onToggleTheme, theme: 'dark' })

    submitCommand('theme toggle')

    expect(onToggleTheme).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Theme toggled to light.')).toBeInTheDocument()
  })

  it('opens project links safely from the open command', async () => {
    const openMock = vi.spyOn(window, 'open').mockImplementation(() => null)
    const project = terminalTestProjects[0]
    if (!project) throw new Error('Expected a terminal project fixture')
    renderTerminalWindow()

    submitCommand('open 1')

    await waitFor(() => {
      expect(openMock).toHaveBeenCalledWith(
        project.liveUrl,
        '_blank',
        'noopener,noreferrer'
      )
    })
    expect(screen.getByText(`Opening ${project.title}...`)).toBeInTheDocument()
  })

  it('requests dismissal from the close control', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    renderTerminalWindow({ onClose })

    const closeButton = screen.getByRole('button', { name: 'Close terminal' })
    await user.click(closeButton)

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('restores the current session and input draft after minimizing', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    renderTerminalWindow({ onClose })

    submitCommand('pwd')
    await user.type(getTerminalInput(), 'unfinished command')
    await user.click(screen.getByRole('button', { name: 'Minimize terminal' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    const restore = screen.getByRole('button', { name: 'Restore terminal' })
    expect(restore).toHaveFocus()
    await user.click(restore)

    expect(screen.getByRole('log')).toHaveTextContent('~ % pwd')
    expect(getTerminalInput()).toHaveValue('unfinished command')
    expect(getTerminalInput()).toHaveFocus()
  })

  it('minimizes with Command-M and restores the draft and editing position', async () => {
    const onClose = vi.fn()
    const user = userEvent.setup()
    renderTerminalWindow({ onClose })
    await user.type(getTerminalInput(), 'unfinished command')
    getTerminalInput().setSelectionRange(3, 3)
    fireEvent.select(getTerminalInput())

    await user.keyboard('{Meta>}m{/Meta}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Restore terminal' })).toHaveFocus()
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Restore terminal' }))

    expect(getTerminalInput()).toHaveValue('unfinished command')
    expect(getTerminalInput()).toHaveFocus()
    expect(getTerminalInput().selectionStart).toBe(3)
    expect(getTerminalInput().selectionEnd).toBe(3)
  })

  it.each([
    { start: 2, end: 2, direction: 'none', expected: 'abXcdef' },
    { start: 2, end: 4, direction: 'forward', expected: 'abXef' },
    { start: 2, end: 4, direction: 'backward', expected: 'abXef' },
  ] as const)(
    'preserves input selection $start–$end ($direction) across minimize and restore',
    async ({ start, end, direction, expected }) => {
      const user = userEvent.setup()
      renderTerminalWindow()
      const input = getTerminalInput()
      await user.type(input, 'abcdef')
      input.setSelectionRange(start, end, direction)
      fireEvent.select(input)

      await user.click(screen.getByRole('button', { name: 'Minimize terminal' }))
      await user.click(screen.getByRole('button', { name: 'Restore terminal' }))

      const restoredInput = getTerminalInput()
      expect(restoredInput).toHaveFocus()
      expect(restoredInput.selectionStart).toBe(start)
      expect(restoredInput.selectionEnd).toBe(end)
      expect(restoredInput.selectionDirection).toBe(direction)
      await user.keyboard('X')
      expect(restoredInput).toHaveValue(expected)
    }
  )

  it('keeps a new caret position when deferred restoration settles', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    const input = getTerminalInput()
    await user.type(input, 'abcdef')
    input.setSelectionRange(2, 2)
    await user.click(screen.getByRole('button', { name: 'Minimize terminal' }))

    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback)
      return frames.length
    })
    await user.click(screen.getByRole('button', { name: 'Restore terminal' }))

    const restoredInput = getTerminalInput()
    expect(restoredInput.selectionStart).toBe(2)
    restoredInput.setSelectionRange(4, 4)
    act(() => {
      for (const frame of frames) frame(0)
    })
    expect(restoredInput.selectionStart).toBe(4)
  })

  it('preserves horizontal input scrolling across minimize and restore', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    const input = getTerminalInput()
    fireEvent.input(input, { target: { value: 'long command '.repeat(20) } })
    input.setSelectionRange(120, 120)
    input.scrollLeft = 500
    fireEvent.select(input)
    fireEvent.scroll(input)

    await user.click(screen.getByRole('button', { name: 'Minimize terminal' }))
    await user.click(screen.getByRole('button', { name: 'Restore terminal' }))

    expect(getTerminalInput().selectionStart).toBe(120)
    expect(getTerminalInput().scrollLeft).toBe(500)
  })

  it('toggles full screen from the green control without losing the draft', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    const dialog = screen.getByRole('dialog', { name: 'Terminal' })
    await user.type(getTerminalInput(), 'draft')

    await user.click(screen.getByRole('button', { name: 'Enter full screen' }))
    expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
    expect(getTerminalInput()).toHaveValue('draft')

    await user.click(screen.getByRole('button', { name: 'Exit full screen' }))
    expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
  })

  it('zooms on title-bar double-click and returns to zoom after leaving full screen', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    const dialog = screen.getByRole('dialog', { name: 'Terminal' })
    const titlebar = screen.getByTestId('terminal-titlebar')

    fireEvent.doubleClick(titlebar)
    expect(dialog).toHaveAttribute('data-window-mode', 'zoomed')
    await user.click(screen.getByRole('button', { name: 'Enter full screen' }))
    expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
    fireEvent.doubleClick(titlebar)
    expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
    await user.keyboard('{Escape}')
    expect(dialog).toHaveAttribute('data-window-mode', 'zoomed')
    fireEvent.doubleClick(titlebar)
    expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
  })

  it('restores the original window after Escape from zoomed mode', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    const dialog = screen.getByRole('dialog', { name: 'Terminal' })

    fireEvent.doubleClick(screen.getByTestId('terminal-titlebar'))
    await user.keyboard('{Escape}')

    expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
  })

  it('uses the green control only for full screen and preserves the draft', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    const dialog = screen.getByRole('dialog', { name: 'Terminal' })
    await user.type(getTerminalInput(), 'draft')
    const green = screen.getByRole('button', { name: 'Enter full screen' })

    await user.hover(green)
    await user.keyboard('{ArrowDown}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await user.click(green)
    expect(dialog).toHaveAttribute('data-window-mode', 'fullscreen')
    expect(getTerminalInput()).toHaveValue('draft')
    await user.click(screen.getByRole('button', { name: 'Exit full screen' }))
    expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
  })

  it('navigates command history and restores the draft after the newest command', () => {
    renderTerminalWindow()
    submitCommand('pwd')
    submitCommand('help')
    const input = getTerminalInput()
    fireEvent.input(input, { target: { value: 'unfinished' } })

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveValue('help')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveValue('pwd')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveValue('pwd')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveValue('help')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveValue('unfinished')
  })

  it('cancels a draft with Control-C without running it or recording it in history', () => {
    renderTerminalWindow()
    submitCommand('pwd')
    const input = getTerminalInput()
    fireEvent.input(input, { target: { value: 'help' } })
    fireEvent.keyDown(input, { key: 'c', ctrlKey: true })

    expect(input).toHaveValue('')
    expect(screen.getByRole('log')).toHaveTextContent('help^C')
    expect(screen.queryByText('Available commands:')).not.toBeInTheDocument()
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveValue('pwd')
  })

  it.each([
    { shortcut: 'Control-L', key: 'l', ctrlKey: true },
    { shortcut: 'Command-K', key: 'k', metaKey: true },
  ])('clears the display with $shortcut and preserves the draft and history', (key) => {
    renderTerminalWindow()
    submitCommand('pwd')
    const input = getTerminalInput()
    fireEvent.input(input, { target: { value: 'draft' } })
    fireEvent.keyDown(input, key)

    expect(screen.getByRole('log')).toBeEmptyDOMElement()
    expect(input).toHaveValue('draft')
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).toHaveValue('pwd')
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveValue('draft')
  })

  it('clears the input with Control-U while retaining the transcript', () => {
    renderTerminalWindow()
    submitCommand('pwd')
    const input = getTerminalInput()
    fireEvent.input(input, { target: { value: 'draft' } })
    fireEvent.keyDown(input, { key: 'u', ctrlKey: true })

    expect(input).toHaveValue('')
    expect(screen.getByRole('log')).toHaveTextContent('~ % pwd')
  })

  it('does not consume shell shortcuts while composing text', () => {
    renderTerminalWindow()
    submitCommand('pwd')
    const input = getTerminalInput()
    fireEvent.input(input, { target: { value: 'draft' } })

    fireEvent.keyDown(input, { key: 'u', ctrlKey: true, isComposing: true })
    fireEvent.keyDown(input, { key: 'ArrowUp', isComposing: true })

    expect(input).toHaveValue('draft')
  })

  it('preserves selected transcript text for Control-C instead of cancelling input', () => {
    renderTerminalWindow()
    const input = getTerminalInput()
    fireEvent.input(input, { target: { value: 'draft' } })
    const transcript = screen.getByRole('log')
    const originalText = transcript.textContent
    fireEvent.blur(input)
    const range = document.createRange()
    range.selectNodeContents(transcript)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    fireEvent.keyDown(input, { key: 'c', ctrlKey: true })

    expect(input).toHaveValue('draft')
    expect(transcript.textContent).toBe(originalText)
    selection?.removeAllRanges()
  })

  it('focuses the prompt when the terminal screen is clicked', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    screen.getByRole('button', { name: 'Resize terminal' }).focus()
    const terminalScreen = getTerminalInput().closest('.terminal-screen')
    if (!terminalScreen) throw new Error('Terminal screen is unavailable')

    await user.click(terminalScreen)

    expect(getTerminalInput()).toHaveFocus()
  })

  it('focuses the prompt without scrolling the page after a mouse click', async () => {
    const user = userEvent.setup()
    renderTerminalWindow()
    screen.getByRole('button', { name: 'Resize terminal' }).focus()
    const focus = vi.spyOn(getTerminalInput(), 'focus')

    await user.click(screen.getByRole('log'))

    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  describe('touch layout', () => {
    const renderMobileTerminal = () => {
      const media = window.matchMedia('(pointer: coarse)')
      vi.spyOn(window, 'matchMedia').mockReturnValue(
        Object.assign(media, { matches: true })
      )
      return renderTerminalWindow()
    }

    it('opens in a fixed-size window without forcing the keyboard, but lets users tap to type', async () => {
      const user = userEvent.setup()
      renderMobileTerminal()
      const dialog = screen.getByRole('dialog', { name: 'Terminal' })
      const input = getTerminalInput()

      expect(dialog).toHaveFocus()
      expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
      expect(input).not.toHaveFocus()
      expect(input).toHaveAttribute('enterkeyhint', 'enter')
      expect(screen.queryByRole('button', { name: 'Resize terminal' })).toBeNull()

      await user.pointer({ keys: '[TouchA]', target: input })
      expect(input).toHaveFocus()
      expect(screen.getByRole('button', { name: 'Window size locked' })).toBeDisabled()
    })

    it('does not refocus the prompt when touching the transcript', async () => {
      const user = userEvent.setup()
      renderMobileTerminal()
      const input = getTerminalInput()
      const focus = vi.spyOn(input, 'focus')

      await user.pointer({ keys: '[TouchA]', target: screen.getByRole('log') })

      expect(focus).not.toHaveBeenCalled()
      expect(input).not.toHaveFocus()
    })

    it('preserves the mobile transcript position and draft without reopening the keyboard', async () => {
      const user = userEvent.setup()
      renderMobileTerminal()
      submitCommand('help')
      await user.type(getTerminalInput(), 'unfinished command')
      const output = screen.getByRole('log')
      output.scrollTop = 120

      await user.click(screen.getByRole('button', { name: 'Minimize terminal' }))
      await user.click(screen.getByRole('button', { name: 'Restore terminal' }))

      expect(screen.getByRole('log').scrollTop).toBe(120)
      expect(getTerminalInput()).toHaveValue('unfinished command')
      expect(getTerminalInput()).not.toHaveFocus()
      expect(screen.getByRole('dialog', { name: 'Terminal' })).toHaveFocus()
    })

    it('keeps the window in place when the mobile title bar is double tapped', async () => {
      const user = userEvent.setup()
      renderMobileTerminal()
      const dialog = screen.getByRole('dialog', { name: 'Terminal' })
      const initialStyle = dialog.getAttribute('style')

      await user.dblClick(screen.getByTestId('terminal-titlebar'))

      expect(dialog).toHaveAttribute('data-window-mode', 'windowed')
      expect(dialog).toHaveAttribute('style', initialStyle)
      expect(getTerminalInput()).not.toHaveFocus()
    })
  })
})
