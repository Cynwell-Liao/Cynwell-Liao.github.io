import { m, useScroll } from 'framer-motion'
import { useEffect, useState } from 'react'
import { FiMoon, FiSun } from 'react-icons/fi'

import { cn } from '@shared/lib/cn'
import { SECTION_ID } from '@shared/lib/navigation'
import { usePointerFeedback } from '@shared/lib/pointer/usePointerFeedback'
import type { ThemeMode } from '@shared/types/common'

import { SectionNavigation } from './SectionNavigation'

import type { NavLink } from '../model/nav.types'
import type { Ref } from 'react'

interface NavbarProps {
  brandName: string
  links: readonly NavLink[]
  theme: ThemeMode
  onToggleTheme: () => void
  ref?: Ref<HTMLElement>
}

export function Navbar({ brandName, links, theme, onToggleTheme, ref }: NavbarProps) {
  const { scrollY } = useScroll()
  const { pointerActive, pointerFeedbackHandlers } = usePointerFeedback()
  const [isScrolled, setIsScrolled] = useState(() => scrollY.get() > 50)
  const logoUrl = `${import.meta.env.BASE_URL}favicon.ico`

  useEffect(() => {
    return scrollY.on('change', (latest) => {
      setIsScrolled(latest > 50)
    })
  }, [scrollY])

  return (
    <m.header
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-6"
      initial={{ y: -100 }}
      ref={ref}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div
        className={cn(
          'pointer-events-auto grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-full border px-5 py-3 transition-[max-width,background-color,border-color,box-shadow] duration-500 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:px-6',
          isScrolled
            ? 'max-w-4xl border-slate-200 bg-white/80 shadow-soft backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/40 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.3)]'
            : 'max-w-6xl border-transparent bg-transparent'
        )}
      >
        <a
          aria-label={`${brandName} home`}
          className="flex min-w-0 items-center gap-4 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 dark:focus-visible:ring-accent-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-slate-950 md:max-lg:gap-2"
          href={`#${SECTION_ID.home}`}
        >
          <img alt="" className="h-9 w-9 shrink-0 rounded-sm" src={logoUrl} />
          <span
            aria-hidden="true"
            className="hidden h-4 w-px shrink-0 bg-slate-300 dark:bg-white/20 sm:block md:max-lg:hidden"
          />
          <span
            className="min-w-0 truncate text-sm font-bold tracking-widest text-slate-900 dark:text-white md:max-lg:text-xs md:max-lg:tracking-normal"
            data-testid="navbar-brand"
          >
            {brandName}
          </span>
        </a>

        <SectionNavigation links={links} theme={theme} />

        <div className="flex items-center justify-self-end gap-3 md:col-start-3 md:gap-4">
          <button
            aria-label={
              theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
            }
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-500 transition-[color,background-color,border-color] data-[pointer-hover=true]:border-slate-300 data-[pointer-hover=true]:bg-slate-200 data-[pointer-hover=true]:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 dark:focus-visible:ring-accent-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:data-[pointer-hover=true]:border-white/20 dark:data-[pointer-hover=true]:bg-white/10 dark:data-[pointer-hover=true]:text-white dark:focus-visible:ring-offset-slate-950"
            data-pointer-hover={pointerActive}
            onClick={onToggleTheme}
            {...pointerFeedbackHandlers}
            type="button"
          >
            {theme === 'dark' ? (
              <FiSun aria-hidden="true" className="h-4 w-4" />
            ) : (
              <FiMoon aria-hidden="true" className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </m.header>
  )
}
