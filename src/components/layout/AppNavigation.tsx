import { NavLink, useLocation } from 'react-router';
import { TABS } from '../../app/navigation';

/** Tab desktop. Periode (?tahun=&bulan=) ikut terbawa saat pindah halaman. */
export function DesktopTabs({ transactionCount }: { transactionCount: number }) {
  const { search } = useLocation();
  return (
    <div className="container desktop-tab-bar" style={{ marginTop: '1.5rem', marginBottom: '1.5rem' }}>
      <nav aria-label="Halaman" style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '0.75rem', overflowX: 'auto' }}>
        {TABS.map(({ id, path, label, Icon }) => (
          <NavLink
            key={id}
            to={{ pathname: path, search }}
            end
            className={({ isActive }) => `btn ${isActive ? 'btn-primary' : 'btn-secondary'}`}
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', textDecoration: 'none', whiteSpace: 'nowrap' }}
          >
            <Icon size={16} />
            {id === 'TRANSACTIONS' ? `${label} (${transactionCount})` : label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Bar navigasi bawah (ponsel). */
export function MobileNav() {
  const { search } = useLocation();
  return (
    <nav className="mobile-bottom-nav" aria-label="Halaman">
      {TABS.map(({ id, path, mobileLabel, Icon }) => (
        <NavLink
          key={id}
          to={{ pathname: path, search }}
          end
          className={({ isActive }) => `mobile-nav-item ${isActive ? 'active' : ''}`}
          style={{ textDecoration: 'none' }}
        >
          <Icon size={19} />
          <span>{mobileLabel}</span>
        </NavLink>
      ))}
    </nav>
  );
}
