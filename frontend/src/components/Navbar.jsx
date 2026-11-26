import React, { useContext, useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import { assets } from '../assets/assets'
import {
  Bars3Icon,
  XMarkIcon,
  UserCircleIcon,
  CalendarDaysIcon,
  ArrowRightOnRectangleIcon,
  ChevronDownIcon,
  ShieldCheckIcon,
  ArrowRightIcon
} from '@heroicons/react/24/outline'

const Navbar = () => {
  const navigate = useNavigate()
  const location = useLocation()

  const {
    token,
    setToken,
    userData
  } = useContext(AppContext)

  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    setShowProfileMenu(false)
    setShowMobileMenu(false)
  }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = showMobileMenu ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [showMobileMenu])

  const logout = () => {
    setToken('')
    localStorage.removeItem('token')
    setShowProfileMenu(false)
    setShowMobileMenu(false)
    navigate('/login')
  }

  const navItems = [
    { name: 'Home', path: '/' },
    { name: 'All Doctors', path: '/doctors' },
    { name: 'About', path: '/about' },
    { name: 'Contact', path: '/contact' }
  ]

  return (
    <>
      {/* Navbar Height Spacer */}
      <div className="h-20 sm:h-24" />

      {/* Main Sticky Header */}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          isScrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-[#e2eaed] shadow-[0_2px_12px_rgba(8,35,48,0.06)] py-3'
            : 'bg-[#f8fafb]/90 backdrop-blur-sm border-b border-[#e2eaed]/60 py-4'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">

          {/* Logo & Clinical Brand */}
          <button
            type="button"
            onClick={() => {
              navigate('/')
              window.scrollTo(0, 0)
            }}
            className="flex items-center gap-2.5 text-left group focus:outline-none"
          >
            <img
              src={assets.logo}
              alt="Medi Assist"
              className="w-32 sm:w-36 h-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 bg-white/80 p-1.5 rounded-full border border-[#e2eaed] shadow-[0_1px_4px_rgba(8,35,48,0.03)]">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all duration-200 ${
                    isActive
                      ? 'bg-[#0d8a9d] text-white shadow-sm'
                      : 'text-[#58717d] hover:text-[#061822] hover:bg-[#f0f4f6]'
                  }`
                }
              >
                {item.name}
              </NavLink>
            ))}
          </nav>

          {/* Right Action: User Menu / Login */}
          <div className="flex items-center gap-3">
            {token ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowProfileMenu(prev => !prev)}
                  className="flex items-center gap-2.5 p-1.5 pr-3 rounded-full bg-white border border-[#e2eaed] hover:border-[#cbd8de] shadow-sm transition-all focus:outline-none"
                  aria-expanded={showProfileMenu}
                  aria-label="User profile menu"
                >
                  <img
                    src={userData?.image || assets.profile_pic}
                    alt="Profile"
                    className="w-8 h-8 rounded-full object-cover border border-[#e2eaed]"
                  />
                  <span className="hidden sm:inline-block text-xs font-semibold text-[#061822] max-w-[100px] truncate">
                    {userData?.name || 'Account'}
                  </span>
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 text-[#58717d] transition-transform duration-200 ${
                      showProfileMenu ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {/* Dropdown Menu */}
                {showProfileMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setShowProfileMenu(false)}
                    />
                    <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white border border-[#e2eaed] shadow-[0_16px_40px_rgba(8,35,48,0.12)] z-50 p-2 animate-in fade-in duration-150">
                      <div className="px-3.5 py-3 border-b border-[#edf3f5]">
                        <p className="text-xs font-semibold text-[#061822] truncate">
                          {userData?.name || 'Patient'}
                        </p>
                        <p className="text-[11px] text-[#58717d] truncate mt-0.5">
                          {userData?.email || 'patient@mediassist.com'}
                        </p>
                      </div>

                      <div className="py-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false)
                            navigate('/my-profile')
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#061822] hover:bg-[#eefafc] hover:text-[#0d8a9d] rounded-xl transition-colors"
                        >
                          <UserCircleIcon className="w-4 h-4 text-[#58717d]" />
                          <span>My Profile</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowProfileMenu(false)
                            navigate('/my-appointments')
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#061822] hover:bg-[#eefafc] hover:text-[#0d8a9d] rounded-xl transition-colors"
                        >
                          <CalendarDaysIcon className="w-4 h-4 text-[#58717d]" />
                          <span>Appointments & Live Queue</span>
                        </button>
                      </div>

                      <div className="pt-1 border-t border-[#edf3f5]">
                        <button
                          type="button"
                          onClick={logout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#e11d48] hover:bg-[#fff1f2] rounded-xl transition-colors"
                        >
                          <ArrowRightOnRectangleIcon className="w-4 h-4 text-[#e11d48]" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0d8a9d] text-white text-xs font-semibold shadow-[0_2px_8px_rgba(13,138,157,0.25)] hover:bg-[#096d7c] hover:shadow-[0_4px_16px_rgba(13,138,157,0.35)] transition-all duration-200 active:scale-[0.98]"
              >
                <span>Create Account</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Mobile Menu Hamburger */}
            <button
              type="button"
              onClick={() => setShowMobileMenu(prev => !prev)}
              className="md:hidden p-2 rounded-xl text-[#061822] hover:bg-white border border-transparent hover:border-[#e2eaed] transition-colors focus:outline-none"
              aria-label="Toggle mobile menu"
            >
              {showMobileMenu ? (
                <XMarkIcon className="w-6 h-6" />
              ) : (
                <Bars3Icon className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {showMobileMenu && (
        <div className="fixed inset-0 z-40 md:hidden animate-in fade-in duration-200">
          <div
            className="fixed inset-0 bg-[#061822]/40 backdrop-blur-sm"
            onClick={() => setShowMobileMenu(false)}
          />

          <div className="fixed top-0 right-0 bottom-0 w-72 bg-white border-l border-[#e2eaed] shadow-2xl p-6 flex flex-col justify-between z-50">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#edf3f5]">
                <img src={assets.logo} alt="Medi Assist" className="w-28 h-auto" />
                <button
                  type="button"
                  onClick={() => setShowMobileMenu(false)}
                  className="p-1.5 rounded-lg text-[#58717d] hover:bg-[#f0f4f6]"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-6 flex flex-col gap-1.5">
                {navItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setShowMobileMenu(false)}
                    className={({ isActive }) =>
                      `px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                        isActive
                          ? 'bg-[#eefafc] text-[#0d8a9d]'
                          : 'text-[#061822] hover:bg-[#f0f4f6]'
                      }`
                    }
                  >
                    {item.name}
                  </NavLink>
                ))}
              </div>
            </div>

            <div className="pt-6 border-t border-[#edf3f5]">
              {token ? (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowMobileMenu(false)
                      navigate('/my-appointments')
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#eefafc] text-[#0d8a9d]"
                  >
                    <CalendarDaysIcon className="w-4 h-4" />
                    <span>My Appointments</span>
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#e11d48] hover:bg-[#fff1f2]"
                  >
                    <ArrowRightOnRectangleIcon className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileMenu(false)
                    navigate('/login')
                  }}
                  className="w-full py-3 rounded-xl bg-[#0d8a9d] text-white text-xs font-bold shadow-md text-center"
                >
                  Sign In / Register
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default Navbar
