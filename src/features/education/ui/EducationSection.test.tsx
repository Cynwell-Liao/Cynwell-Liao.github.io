import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { createEducationItem } from '../../../test/factories/portfolio'

import { EducationSection } from './EducationSection'

const headingProps = {
  headingDescription: 'A deterministic learning history.',
  headingEyebrow: 'Learning',
  headingTitle: 'Education history',
} as const

describe('EducationSection', () => {
  it('renders a labelled section with education details', () => {
    render(<EducationSection {...headingProps} education={[createEducationItem()]} />)

    const region = screen.getByRole('region', { name: 'Education history' })

    expect(region).toHaveAttribute('id', 'education')
    expect(
      screen.getByRole('heading', { level: 2, name: 'Education history' })
    ).toHaveAttribute('id', 'education-heading')
    expect(
      within(region).getByRole('heading', {
        level: 3,
        name: 'Example Institute of Technology',
      })
    ).toBeInTheDocument()
    expect(within(region).getByText('Example City')).toBeInTheDocument()
    expect(
      within(region).getByText('Master of Software Engineering')
    ).toBeInTheDocument()
    expect(within(region).getByText('Graduated with distinction')).toBeInTheDocument()
  })

  it('loads remote logos lazily as decorative media', () => {
    render(<EducationSection {...headingProps} education={[createEducationItem()]} />)
    const logo = screen.getByAltText('')

    expect(logo).toHaveAttribute('alt', '')
    expect(logo).toHaveAttribute('src', 'https://example.com/institute.png')
    expect(logo).toHaveAttribute('loading', 'lazy')
    expect(logo).toHaveAttribute('decoding', 'async')
    expect(logo).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(logo).toHaveAttribute('width', '24')
    expect(logo).toHaveAttribute('height', '24')
    expect(screen.getByRole('article')).toHaveStyle({
      '--brand-color': '#123ABC',
    })
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('removes a failed logo and its container while preserving education details', () => {
    render(<EducationSection {...headingProps} education={[createEducationItem()]} />)
    const logo = screen.getByAltText('')
    const logoContainer = logo.closest('.brand-logo-tile')

    expect(logoContainer).toBeInTheDocument()
    fireEvent.error(logo)

    expect(logoContainer).not.toBeInTheDocument()
    expect(screen.getByText('Example Institute of Technology')).toBeInTheDocument()
    expect(screen.getByText('Master of Software Engineering')).toBeInTheDocument()
    expect(screen.getByText('Graduated with distinction')).toBeInTheDocument()
    expect(screen.queryByAltText('')).not.toBeInTheDocument()
    expect(screen.getByRole('article').querySelector('svg')).not.toBeInTheDocument()
  })

  it('supports education entries without optional location or color metadata', () => {
    const item = createEducationItem({
      color: undefined,
      location: undefined,
    })
    render(<EducationSection {...headingProps} education={[item]} />)

    expect(screen.queryByText('Example City')).not.toBeInTheDocument()
    expect(screen.queryByAltText('')).toBeInTheDocument()
    expect(screen.getByText('Graduated with distinction')).toBeInTheDocument()
  })

  it('preserves education details without an empty logo container when no URL is configured', () => {
    const item = createEducationItem({ logoUrl: undefined })
    render(<EducationSection {...headingProps} education={[item]} />)

    const institutionHeading = screen.getByRole('heading', {
      level: 3,
      name: 'Example Institute of Technology',
    })

    expect(institutionHeading).toBeInTheDocument()
    expect(
      screen.getByRole('article').querySelector('.brand-logo-tile')
    ).not.toBeInTheDocument()
    expect(screen.getByText('Master of Software Engineering')).toBeInTheDocument()
    expect(screen.getByText('Graduated with distinction')).toBeInTheDocument()
    expect(screen.queryByAltText('')).not.toBeInTheDocument()
    expect(screen.getByRole('article').querySelector('svg')).not.toBeInTheDocument()
  })
})
