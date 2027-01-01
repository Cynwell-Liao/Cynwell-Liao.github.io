import { domAnimation, LazyMotion, MotionConfig } from 'framer-motion'
import { useCallback, useRef, useState } from 'react'

import { education, navLinks, profile, projects, skillCategories } from '@content'
import { AboutSection } from '@features/about'
import { DesktopDock } from '@features/dock'
import { EducationSection } from '@features/education'
import { Footer } from '@features/footer'
import { HeroSection } from '@features/hero'
import { Navbar } from '@features/navbar'
import { ProjectsSection } from '@features/projects'
import { TechStackSection } from '@features/tech-stack'
import { useTheme } from '@shared/lib/theme/useTheme'

import { TerminalHost } from './TerminalHost'

function App() {
  const { theme, toggleTheme, followSystemTheme, setPreferredTheme } = useTheme()
  const dockRef = useRef<HTMLDivElement>(null)
  const getWorkspaceHeight = useCallback(
    () => dockRef.current?.offsetTop || window.innerHeight,
    []
  )
  const [terminalOpener, setTerminalOpener] = useState<HTMLElement | null>(null)
  const [terminalMinimized, setTerminalMinimized] = useState(false)
  const [terminalExpanded, setTerminalExpanded] = useState(false)
  const [terminalActivation, setTerminalActivation] = useState(0)
  const activateTerminal = useCallback(() => {
    setTerminalMinimized(false)
    setTerminalActivation((current) => current + 1)
  }, [])
  const openTerminal = useCallback(
    (opener: HTMLButtonElement) => {
      // A running Terminal keeps the launcher that opened it for focus return.
      setTerminalOpener((current) => current ?? opener)
      activateTerminal()
    },
    [activateTerminal]
  )
  const closeTerminal = useCallback(() => {
    setTerminalOpener(null)
    setTerminalMinimized(false)
    setTerminalExpanded(false)
  }, [])

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="relative overflow-x-clip pb-20" inert={terminalExpanded}>
          <a
            className="fixed top-3 left-3 z-[100] -translate-y-20 rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white shadow-lg transition-transform focus:translate-y-0 focus:outline-hidden focus:ring-2 focus:ring-accent-400 focus:ring-offset-2 dark:bg-white dark:text-slate-950"
            href="#main-content"
          >
            Skip to main content
          </a>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-[-8rem] -z-10 flex justify-between px-6"
          >
            <div className="ambient-glow relative h-72 w-72 text-accent-500/20" />
            <div className="ambient-glow relative h-72 w-72 text-secondary-500/10" />
          </div>
          <Navbar
            brandName={profile.brandName}
            links={navLinks}
            onToggleTheme={toggleTheme}
            theme={theme}
          />
          <main id="main-content" tabIndex={-1}>
            <HeroSection
              deployVersion={import.meta.env.VITE_APP_VERSION}
              profile={profile}
            />
            <AboutSection
              headingAccent={profile.aboutHeadingAccent}
              headingLead={profile.aboutHeadingLead}
              intro={profile.aboutIntro}
              paragraphs={profile.about}
            />
            <TechStackSection
              categories={skillCategories}
              headingDescription={profile.techStackSectionDescription}
              headingEyebrow={profile.techStackSectionEyebrow}
              headingTitle={profile.techStackSectionTitle}
            />
            <ProjectsSection
              headingDescription={profile.projectsSectionDescription}
              headingEyebrow={profile.projectsSectionEyebrow}
              headingTitle={profile.projectsSectionTitle}
              liveLabel={profile.projectLiveLabel}
              projects={projects}
              sourceLabel={profile.projectSourceLabel}
            />
            <EducationSection
              education={education}
              headingDescription={profile.educationSectionDescription}
              headingEyebrow={profile.educationSectionEyebrow}
              headingTitle={profile.educationSectionTitle}
            />
          </main>
          <Footer name={profile.name} repositoryUrl={profile.repositoryUrl} />
        </div>
        <DesktopDock
          ref={dockRef}
          autoHide={terminalExpanded}
          githubUrl={profile.githubUrl}
          linkedinUrl={profile.linkedinUrl}
          terminalMinimized={terminalMinimized}
          terminalOpen={terminalOpener !== null}
          onOpenTerminal={openTerminal}
          onRestoreTerminal={activateTerminal}
          onQuitTerminal={closeTerminal}
        />
        {terminalOpener ? (
          <TerminalHost
            getWorkspaceHeight={getWorkspaceHeight}
            activationRequest={terminalActivation}
            education={education}
            opener={terminalOpener}
            onClose={closeTerminal}
            onFollowSystemTheme={followSystemTheme}
            onSetTheme={setPreferredTheme}
            onMinimizedChange={setTerminalMinimized}
            onExpandedChange={setTerminalExpanded}
            onToggleTheme={toggleTheme}
            profile={profile}
            projects={projects}
            skillCategories={skillCategories}
            theme={theme}
            version={import.meta.env.VITE_APP_VERSION}
          />
        ) : null}
      </MotionConfig>
    </LazyMotion>
  )
}

export default App
