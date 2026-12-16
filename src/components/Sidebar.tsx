import { useState, type ReactNode } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import {
  BookOpen,
  Calculator,
  CalendarDays,
  CircleHelp,
  FileCheck2,
  Layers,
  Menu as MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { Button } from './ui/button'
import { Hint } from './ui/hint'
import { Menu, MenuItem, Modal } from './ui/surfaces'

const groups = [
  {
    title: 'Workspace',
    pages: [
      { to: '/grade-calculator', label: 'Gradebook', icon: BookOpen },
      { to: '/semesters', label: 'Semesters', icon: Layers },
      { to: '/calendar', label: 'Calendar', icon: CalendarDays },
    ],
  },
  {
    title: 'Calculators',
    pages: [
      { to: '/gpa-calculator', label: 'GPA Calculator', icon: Calculator },
      { to: '/final-exam', label: 'Final Exam', icon: FileCheck2 },
    ],
  },
] as const

export function Sidebar({ account }: { account?: ReactNode }) {
  const path = useLocation().pathname.replace(/\/$/, '') || '/grade-calculator'
  const [help, setHelp] = useState(false)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebarCollapsed') === '1')
  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar'
  const sections = groups.map(({ title, pages }) => ({
    title,
    links: pages.map(({ to, label, icon: Icon }) => ({
      label,
      link: (
        <Link
          to={to}
          key={to}
          className="nav-link"
          aria-label={label}
          aria-current={path === to ? 'page' : undefined}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
        </Link>
      ),
    })),
  }))

  return (
    <header className="sidebar" data-collapsed={collapsed}>
      <div className="sidebar-heading">
        <div className="mobile-nav">
          <Menu
            label="Navigation"
            trigger={
              <Button variant="ghost" size="icon" aria-label="Open navigation">
                <MenuIcon className="size-4" />
              </Button>
            }
          >
            {sections.flatMap(({ links }) =>
              links.map(({ link }) => (
                <MenuItem key={link.key} asChild>
                  {link}
                </MenuItem>
              )),
            )}
          </Menu>
        </div>
        <Link to="/" aria-label="Grade Tracker" className="brand">
          <img src="/logo192.png" alt="" />
          <span className="wordmark">
            Grade<span>Tracker</span>
          </span>
        </Link>
        <Button
          className="sidebar-toggle"
          size="icon-sm"
          variant="ghost"
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-expanded={!collapsed}
          aria-controls="main-navigation"
          onClick={() => {
            localStorage.setItem('sidebarCollapsed', collapsed ? '0' : '1')
            setCollapsed(!collapsed)
          }}
        >
          {collapsed && <img src="/logo192.png" alt="" />}
          <span>{collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}</span>
        </Button>
      </div>
      <nav aria-label="Main navigation" id="main-navigation">
        {sections.map(({ title, links }) => (
          <div key={title} className="nav-section">
            <div className="nav-heading">{title}</div>
            {links.map(({ label, link }) =>
              collapsed ? (
                <Hint key={link.key} side="right" label={label}>
                  {link}
                </Hint>
              ) : (
                link
              ),
            )}
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <Hint label="Help" side="right">
          <button
            type="button"
            className="nav-link"
            aria-label="Help"
            onClick={() => setHelp(true)}
          >
            <CircleHelp aria-hidden="true" />
            <span>Help</span>
          </button>
        </Hint>
        {account}
      </div>
      {help && (
        <Modal title="Using Grade Tracker" onClose={() => setHelp(false)}>
          <div className="stack text-ink">
            <p>
              <b>Enter grades.</b> Select a course and edit any assignment in place. Enter a
              percent, a fraction like 17/20, or a letter like A-. Leave ungraded work blank.
            </p>
            <p>
              <b>Set weights.</b> Each weight is a percentage of the final grade. The average
              includes only graded work with a positive weight.
            </p>
            <p>
              <b>Plan ahead.</b> Change your target to see the average you need on the remaining
              work. The two calculators let you test scenarios without changing your courses.
            </p>
            <p>
              <b>Save your work.</b> Guest courses stay in this browser. Signed-in courses are
              stored separately and sync across devices.
            </p>
          </div>
        </Modal>
      )}
    </header>
  )
}
