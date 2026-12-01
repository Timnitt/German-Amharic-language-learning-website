import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import LanguageSwitcher from './LanguageSwitcher'
import ThemeToggle from './ThemeToggle'
import { useI18n } from '../i18n'

const navItems = [
  { to: '/flashcards', label: 'ካርዶች' },
  { to: '/review', label: 'ክለሳ' },
  { to: '/quiz', label: 'ፈተና' },
  { to: '/lessons', label: 'ትምህርቶች' },
]

function NavLinks({ onClick }: { onClick?: () => void }) {
  const { t } = useI18n()
  return (
    <>
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onClick}
          className={({ isActive }) =>
            `transition-colors hover:text-amber-800 dark:hover:text-amber-400 ${isActive ? 'text-amber-800 dark:text-amber-400 font-bold' : ''}`
          }
        >
          {t(item.label)}
        </NavLink>
      ))}
    </>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  function handleLogout() {
    logout()
    navigate('/')
  }

  // Close the mobile menu on Escape.
  useEffect(() => {
    if (!menuOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="skip-link">
        {t('ወደ ይዘቱ ዝለል')}
      </a>
      <header className="border-b-2 border-stone-200/60 bg-paper/90 dark:border-gray-800 dark:bg-night/90 sticky top-0 backdrop-blur-md z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <Link to="/" className="flex items-center space-x-3 group">
            <svg
              className="w-10 h-10 text-stone-700 dark:text-gray-300 transition-transform group-hover:rotate-6"
              viewBox="0 0 100 100"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M30 15h45v70h-45z" />
              <path d="M30 25h45M30 40h45M30 55h45M30 70h45" />
              <path d="M22 20c4 0 4 6 0 6M22 40c4 0 4 6 0 6M22 60c4 0 4 6 0 6" />
            </svg>
            <div className="flex flex-col">
              <span className="text-xl sm:text-2xl font-black tracking-tight text-stone-900 dark:text-gray-100 leading-none">
                {t('ጀ-አ ቋንቋ ማዕከል')}
              </span>
              <span className="text-xs text-amber-700 dark:text-amber-400 font-semibold tracking-widest mt-0.5">
                {t('ጀርመንኛ በነፃ')}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-4 md:gap-6">
            <nav className="hidden md:flex items-center space-x-6 text-lg font-medium text-stone-600 dark:text-gray-300">
              <NavLinks />
              {user ? (
                <>
                  <NavLink
                    to="/dashboard"
                    className={({ isActive }) =>
                      `transition-colors hover:text-amber-800 dark:hover:text-amber-400 ${isActive ? 'text-amber-800 dark:text-amber-400 font-bold' : ''}`
                    }
                  >
                    {t('ዳሽቦርድ')}
                  </NavLink>
                  <button
                    onClick={handleLogout}
                    className="bg-stone-800 text-amber-50 px-5 py-2 rounded-full text-sm font-semibold hover:bg-stone-700 transition shadow-sm dark:bg-amber-100 dark:text-stone-900 dark:hover:bg-amber-200 cursor-pointer"
                  >
                    {t('ውጣ')} ({user.name.split(' ')[0]})
                  </button>
                </>
              ) : (
                <NavLink
                  to="/login"
                  className="bg-stone-800 text-amber-50 px-5 py-2 rounded-full text-sm font-semibold hover:bg-stone-700 transition shadow-sm dark:bg-amber-100 dark:text-stone-900 dark:hover:bg-amber-200"
                >
                  {t('ግባ')}
                </NavLink>
              )}
            </nav>
  
            <LanguageSwitcher />

            <ThemeToggle />
  
            <button
              type="button"
              className="md:hidden text-stone-700 dark:text-gray-300 text-2xl cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? t('ዝርዝሩን ዝጋ') : t('ዝርዝሩን ክፈት')}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="mobile-menu" aria-label={t('ዋና ዝርዝር')} className="md:hidden border-t border-stone-200 dark:border-gray-800 px-6 py-4 flex flex-col space-y-3 text-lg font-medium text-stone-600 dark:text-gray-300 bg-paper dark:bg-night">
            <NavLinks onClick={() => setMenuOpen(false)} />
            {user ? (
              <>
                <NavLink to="/dashboard" onClick={() => setMenuOpen(false)} className="hover:text-amber-800 dark:hover:text-amber-400">
                  {t('ዳሽቦርድ')}
                </NavLink>
                <button onClick={handleLogout} className="text-left hover:text-amber-800 dark:hover:text-amber-400 cursor-pointer">
                  {t('ውጣ')}
                </button>
              </>
            ) : (
              <NavLink to="/login" onClick={() => setMenuOpen(false)} className="hover:text-amber-800 dark:hover:text-amber-400">
                {t('ግባ')}
              </NavLink>
            )}
          </nav>
        )}
      </header>

      <main id="main-content" className="flex-1">{children}</main>

      <footer className="bg-stone-900 text-stone-400 text-sm py-12 border-t border-stone-800 dark:bg-gray-950 dark:border-gray-800">
        <div className="max-w-5xl mx-auto px-6 text-center space-y-4">
          <p className="font-medium text-stone-300">
            {t('ጀ-አ ቋንቋ ማዕከል — የጀርመንኛ ትምህርት ለአማርኛ ተናጋሪዎች።')}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            &copy; 2026 {t('መብቱ በሕግ የተጠበቀ ነው።')} React · TypeScript · Vite · Express · SQLite
          </p>
        </div>
      </footer>
    </div>
  )
}
