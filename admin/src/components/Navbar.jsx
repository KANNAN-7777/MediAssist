import { useContext } from 'react'

import { useNavigate } from 'react-router-dom'

import { motion, useReducedMotion } from 'motion/react'

import {
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  ShieldCheck,
  Stethoscope
} from 'lucide-react'

import { AdminContext } from '../context/AdminContext'
import { DoctorContext } from '../context/DoctorContext'
import { assets } from '../assets/assets'


const Navbar = ({
  role,
  collapsed = false,
  onToggleSidebar,
  onOpenMobile,
  mobileOpen = false
}) => {

  const { aToken, setAToken } = useContext(AdminContext)

  const { setDToken, doctorData } = useContext(DoctorContext)

  const navigate = useNavigate()

  const reducedMotion = useReducedMotion()

  const isAdmin = role
    ? role === 'admin'
    : Boolean(aToken)

  const availabilityKnown =
    typeof doctorData?.available === 'boolean'

  const available = doctorData?.available === true


  // ========================================
  // LOGOUT
  // ========================================

  const logout = () => {

    localStorage.removeItem('aToken')
    localStorage.removeItem('dToken')

    setAToken('')
    setDToken('')

    navigate('/', { replace: true })

  }


  return (

    <header className="sticky top-0 z-50 h-[60px] w-full shrink-0 border-b border-[#dce8eb] bg-white">

      <div className="flex h-full items-center justify-between gap-3 px-3 sm:px-5">


        {/* LEFT SIDE */}

        <div className="flex min-w-0 items-center gap-3">


          {/* MOBILE MENU */}

          <button

            type="button"

            onClick={onOpenMobile}

            aria-label="Open navigation"

            aria-expanded={mobileOpen}

            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dce8eb] text-[#087f91] hover:bg-[#edf8fa] lg:hidden"

          >

            <Menu size={19} />

          </button>


          {/* DESKTOP COLLAPSE BUTTON */}

          <motion.button

            type="button"

            whileTap={
              reducedMotion
                ? undefined
                : { scale: 0.92 }
            }

            onClick={onToggleSidebar}

            aria-label={
              collapsed
                ? 'Expand sidebar'
                : 'Collapse sidebar'
            }

            aria-expanded={!collapsed}

            title={
              collapsed
                ? 'Expand sidebar'
                : 'Collapse sidebar'
            }

            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#dce8eb] text-[#087f91] transition-colors hover:bg-[#edf8fa] lg:flex"

          >

            {collapsed ? (

              <PanelLeftOpen size={19} />

            ) : (

              <PanelLeftClose size={19} />

            )}

          </motion.button>


          {/* MEDIASSIST BRAND */}

          <motion.button

            type="button"

            onClick={() => navigate(
              isAdmin
                ? '/admin-dashboard'
                : '/doctor-dashboard'
            )}

            whileHover={
              reducedMotion
                ? undefined
                : { scale: 1.025 }
            }

            aria-label="MediAssist Dashboard"

            className="flex shrink-0 items-center"

          >

            <img
              src={assets.admin_logo}
              alt="Medi Assist Panel"
              className="h-10 w-auto object-contain sm:w-[170px]"
            />

          </motion.button>


          <div className="hidden h-7 w-px bg-[#dce8eb] md:block" />


          {/* WORKSPACE NAME */}

          <div className="hidden items-center gap-2 md:flex">

            {isAdmin ? (

              <ShieldCheck
                size={16}
                className="text-[#087f91]"
              />

            ) : (

              <Stethoscope
                size={16}
                className="text-[#087f91]"
              />

            )}

            <span className="whitespace-nowrap text-xs font-medium text-slate-500">

              {isAdmin
                ? 'Admin Workspace'
                : 'Doctor Workspace'}

            </span>

          </div>

        </div>


        {/* RIGHT SIDE */}

        <div className="flex shrink-0 items-center gap-3">


          {/* ACTUAL DOCTOR AVAILABILITY */}

          {!isAdmin && availabilityKnown && (

            <div className={`hidden items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium sm:flex ${

              available
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-500'

            }`}>

              <motion.span

                className={`h-2 w-2 rounded-full ${

                  available
                    ? 'bg-emerald-500'
                    : 'bg-slate-400'

                }`}

                animate={
                  available && !reducedMotion
                    ? { opacity: [1, 0.4, 1] }
                    : { opacity: 1 }
                }

                transition={
                  available && !reducedMotion
                    ? { duration: 2, repeat: Infinity }
                    : { duration: 0 }
                }

              />

              {available
                ? 'Available'
                : 'Unavailable'}

            </div>

          )}


          {/* ADMIN LABEL */}

          {isAdmin && (

            <span className="hidden rounded-full bg-[#edf8fa] px-3 py-1.5 text-xs font-medium text-[#087f91] sm:inline-flex">

              Admin Panel

            </span>

          )}


          <div className="hidden h-6 w-px bg-[#dce8eb] sm:block" />


          {/* LOGOUT */}

          <motion.button

            type="button"

            onClick={logout}

            aria-label="Logout"

            title="Logout"

            whileTap={
              reducedMotion
                ? undefined
                : { scale: 0.95 }
            }

            className="flex h-9 items-center justify-center gap-2 rounded-lg border border-[#dce8eb] bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"

          >

            <LogOut size={16} />

            <span className="hidden sm:inline">

              Logout

            </span>

          </motion.button>

        </div>

      </div>

    </header>

  )

}

export default Navbar