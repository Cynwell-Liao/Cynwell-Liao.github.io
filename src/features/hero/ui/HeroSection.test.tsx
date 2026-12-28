import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { heroProfile as profile } from '../model/profile.fixture'

import { HeroSection } from './HeroSection'

const renderHero = () =>
  render(<HeroSection deployVersion="v9.9.9" profile={profile} />)

describe('HeroSection', () => {
  it('exposes the profile name as its heading with the role, version, and certifications', () => {
    renderHero()

    expect(screen.getByRole('region', { name: profile.name })).toHaveAttribute(
      'id',
      'home'
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(profile.name)
    expect(screen.getByText(profile.title)).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: profile.title })
    ).not.toBeInTheDocument()
    expect(screen.getByText('v9.9.9')).toBeVisible()
    expect(
      screen.getByRole('region', { name: profile.heroCertificationsHeading })
    ).toBeInTheDocument()
  })
})
