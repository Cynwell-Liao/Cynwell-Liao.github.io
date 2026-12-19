import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { createNavLink } from '../../../test/factories/portfolio'

import { Navbar } from './Navbar'

const links = [
  createNavLink(),
  createNavLink({ href: '#projects', label: 'Projects' }),
] as const

const renderNavbar = (overrides: Partial<Parameters<typeof Navbar>[0]> = {}) =>
  render(
    <Navbar
      brandName="Example Engineer"
      links={links}
      onToggleTheme={() => undefined}
      theme="light"
      {...overrides}
    />
  )

describe('Navbar', () => {
  it('renders a clearly named home link with a decorative brand image', () => {
    renderNavbar()

    const homeLink = screen.getByRole('link', { name: 'Example Engineer home' })
    const logo = within(homeLink).getByAltText('')

    expect(homeLink).toHaveAttribute('href', '#home')
    expect(homeLink).toHaveTextContent('Example Engineer')
    expect(logo).toHaveAttribute('alt', '')
    expect(logo).toHaveAttribute('src', expect.stringContaining('favicon.ico'))
  })

  it('renders every configured destination inside labelled primary navigation', () => {
    renderNavbar()

    const navigation = screen.getByRole('navigation', {
      name: 'Primary navigation',
    })

    expect(within(navigation).getByRole('link', { name: 'About' })).toHaveAttribute(
      'href',
      '#about'
    )
    expect(within(navigation).getByRole('link', { name: 'Projects' })).toHaveAttribute(
      'href',
      '#projects'
    )
  })

  it('calls the theme handler from its named control', async () => {
    const onToggleTheme = vi.fn()
    const user = userEvent.setup()
    renderNavbar({ onToggleTheme })

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))

    expect(onToggleTheme).toHaveBeenCalledTimes(1)
  })

  it('updates the theme control name when the current theme changes', () => {
    const { rerender } = renderNavbar()

    expect(
      screen.getByRole('button', { name: 'Switch to dark mode' })
    ).toBeInTheDocument()

    rerender(
      <Navbar
        brandName="Example Engineer"
        links={links}
        onToggleTheme={() => undefined}
        theme="dark"
      />
    )

    expect(
      screen.getByRole('button', { name: 'Switch to light mode' })
    ).toBeInTheDocument()
  })
})
