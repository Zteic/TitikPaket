import { TABS } from '../lib/constants'
import Icon from './Icon'

const ICONS = {
  map: 'pin',
  packages: 'package',
  recipients: 'users',
  dashboard: 'dashboard',
}

export default function BottomNav({ tab, onChange, activeCount }) {
  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      {TABS.map((item) => {
        const active = tab === item.key
        return (
          <button
            key={item.key}
            type="button"
            className={`nav-item ${active ? 'is-active' : ''}`}
            onClick={() => onChange(item.key)}
            aria-current={active ? 'page' : undefined}
          >
            <span className="nav-icon">
              <Icon name={ICONS[item.key]} size={22} strokeWidth={active ? 2.2 : 1.8} />
              {item.key === 'packages' && activeCount > 0 ? (
                <span className="nav-badge">{activeCount > 99 ? '99+' : activeCount}</span>
              ) : null}
            </span>
            <span>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
