import {
  useContext,
  useEffect,
  useState,
  useRef
} from 'react'

import {
  NavLink,
  useLocation
} from 'react-router-dom'

import {
  motion,
  AnimatePresence,
  useReducedMotion
} from 'motion/react'

import {
  LayoutDashboard,
  CalendarDays,
  Activity,
  History,
  Wallet,
  UserRound,
  Users,
  UserRoundPlus,
  RotateCcw,
  ShieldCheck,
  ChevronRight,
  Lock,
  X,
  RefreshCw
} from 'lucide-react'

import { AdminContext } from '../context/AdminContext'

import { DoctorContext } from '../context/DoctorContext'


// ==========================================
// ADMIN NAVIGATION
// ==========================================

const adminLinks = [

  {
    to: '/admin-dashboard',
    icon: LayoutDashboard,
    label: 'Dashboard'
  },

  {
    to: '/all-appointments',
    icon: CalendarDays,
    label: 'Appointments'
  },

  {
    to: '/live-queue',
    icon: Activity,
    label: 'Live Queue'
  },

  {
    to: '/refund-requests',
    icon: RotateCcw,
    label: 'Refund Requests'
  },

  {
    to: '/add-doctor',
    icon: UserRoundPlus,
    label: 'Add Doctor'
  },

  {
    to: '/doctor-list',
    icon: Users,
    label: 'Doctor List'
  }

]


// ==========================================
// DOCTOR NAVIGATION
// ==========================================

const doctorLinks = [

  {
    to: '/doctor-dashboard',
    icon: LayoutDashboard,
    label: 'Dashboard'
  },

  {
    to: '/doctor-appointments',
    icon: CalendarDays,
    label: 'Appointments'
  },

  {
    to: '/doctor-live-queue',
    icon: Activity,
    label: 'Live Queue'
  },

  {
    to: '/patient-history',
    icon: History,
    label: 'Patient History'
  },

  {
    to: '/doctor-collections',
    icon: Wallet,
    label: 'Daily Collections',
    disabled: true
  },

  {
    to: '/doctor-profile',
    icon: UserRound,
    label: 'My Profile'
  }

]


// ==========================================
// DOCTOR PROFILE PHOTO
// ==========================================

const DoctorPhoto = ({
  doctorData,
  collapsed,
  availabilityKnown,
  available
}) => {

  const reducedMotion = useReducedMotion()

  const [failedImage, setFailedImage] = useState(null)

  const image = doctorData?.image

  return (

    <motion.div

      whileHover={
        reducedMotion
          ? undefined
          : { scale: 1.05 }
      }

      className={`relative mx-auto shrink-0 ${

        collapsed
  ? 'h-11 w-11'
  : 'h-[110px] w-[110px]'

      }`}

    >

      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-[3px] border-white bg-[#e1f3f5] shadow-[0_0_0_1px_#cce5e9]">

        {image && failedImage !== image ? (

          <img

            src={image}

            alt="Doctor profile"

            onError={() => setFailedImage(image)}

            className="h-full w-full object-cover"

          />

        ) : (

          <UserRound

size={collapsed ? 22 : 45}
            className="text-[#087f91]"

            strokeWidth={1.6}

          />

        )}

      </div>


      {/* ACTUAL AVAILABILITY INDICATOR */}

      {availabilityKnown && (

        <span className={`absolute bottom-0 right-0 rounded-full border-2 border-white ${

          collapsed
  ? 'h-3 w-3'
  : 'h-5 w-5'

        } ${

          available
            ? 'bg-emerald-500'
            : 'bg-slate-400'

        }`} />

      )}

    </motion.div>

  )

}


// ==========================================
// SIDEBAR NAVIGATION ITEM
// ==========================================

const NavigationItem = ({
  item,
  collapsed,
  onNavigate,
  index
}) => {

  const reducedMotion = useReducedMotion()

  const Icon = item.icon

  const baseClass = `relative flex min-h-[40px] w-full min-w-0 items-center overflow-hidden rounded-lg transition-colors duration-200 ${

    collapsed
      ? 'justify-center px-2'
      : 'gap-3 px-3'

  }`


  if (item.disabled) {

    return (

      <button

        type="button"

        disabled

        title={`${item.label} — Coming soon`}

        aria-label={`${item.label} — Coming soon`}

        className={`${baseClass} cursor-not-allowed text-slate-400`}

      >

        <Icon

          size={18}

          strokeWidth={1.7}

          className="shrink-0"

        />

        {!collapsed && (

          <>

            <span className="min-w-0 flex-1 whitespace-nowrap text-left text-xs font-medium">

              {item.label}

            </span>

            <Lock size={12} className="shrink-0" />

          </>

        )}

      </button>

    )

  }


  return (

    <motion.div

      initial={
        reducedMotion
          ? false
          : { opacity: 0, x: -6 }
      }

      animate={{
        opacity: 1,
        x: 0
      }}

      transition={{
        duration: reducedMotion ? 0 : 0.25,
        delay: reducedMotion ? 0 : index * 0.035
      }}

    >

      <NavLink

        to={item.to}

        end

        title={item.label}

        aria-label={item.label}

        onClick={onNavigate}

        className={({ isActive }) => `${baseClass} ${

          isActive

            ? 'bg-[#ddf3f6] font-semibold text-[#087f91]'

            : 'font-medium text-[#526c76] hover:bg-[#edf8fa] hover:text-[#087f91]'

        }`}

      >

        {({ isActive }) => (

          <>

            {/* ACTIVE PAGE INDICATOR */}

            {isActive && (

              <motion.span

                initial={
                  reducedMotion
                    ? false
                    : { opacity: 0, scaleY: 0.5 }
                }

                animate={{
                  opacity: 1,
                  scaleY: 1
                }}

                transition={{
                  duration: reducedMotion ? 0 : 0.2
                }}

                className="absolute bottom-2 left-0 top-2 w-[3px] rounded-full bg-[#087f91]"

              />

            )}


            <Icon

              size={18}

              strokeWidth={1.8}

              className="shrink-0"

            />


            {!collapsed && (

              <>

                <span className="min-w-0 flex-1 whitespace-nowrap text-xs">

                  {item.label}

                </span>

                {isActive && (

                  <ChevronRight

                    size={13}

                    className="shrink-0"

                  />

                )}

              </>

            )}

          </>

        )}

      </NavLink>

    </motion.div>

  )

}


// ==========================================
// AVAILABILITY CARD
// ==========================================

const AvailabilityCard = ({
  collapsed,
  known,
  available,
  busy,
  error,
  onToggle,
  onRetry
}) => {

  const reducedMotion = useReducedMotion()

  const status = !known

    ? 'Status unavailable'

    : available

      ? 'Available'

      : 'Unavailable'


  return (

    <div className={`rounded-xl border border-[#dce8eb] bg-[#f3f9fa] ${

      collapsed
        ? 'p-2'
        : 'p-3'

    }`}>

      {!collapsed && (

        <h3 className="text-xs font-semibold text-[#062c3b]">

          Availability

        </h3>

      )}


      <div className={`flex items-center ${

        collapsed

          ? 'justify-center'

          : 'mt-2 justify-between gap-2'

      }`}>

        {!collapsed && (

          <span

            role="status"

            className={`text-[11px] font-medium ${

              known && available

                ? 'text-emerald-700'

                : 'text-slate-500'

            }`}

          >

            {busy ? 'Updating...' : status}

          </span>

        )}


        {known ? (

          <motion.button

            type="button"

            role="switch"

            aria-label="Doctor availability"

            aria-checked={available}

            title={status}

            disabled={busy}

            onClick={onToggle}

            whileTap={
              reducedMotion
                ? undefined
                : { scale: 0.95 }
            }

            className={`flex h-6 w-11 shrink-0 items-center rounded-full p-1 transition-colors duration-300 disabled:opacity-60 ${

              available

                ? 'bg-emerald-500'

                : 'bg-slate-300'

            }`}

          >

            <motion.span

              initial={false}

              animate={{
                x: available ? 20 : 0
              }}

              transition={

                reducedMotion

                  ? { duration: 0 }

                  : {
                      type: 'spring',
                      stiffness: 400,
                      damping: 28
                    }

              }

              className="block h-4 w-4 shrink-0 rounded-full bg-white shadow-sm"

            />

          </motion.button>

        ) : (

          <button

            type="button"

            title="Reload doctor profile"

            aria-label="Reload doctor profile"

            onClick={onRetry}

            disabled={busy}

            className="rounded-md p-1.5 text-[#087f91] hover:bg-[#e1f3f5] disabled:opacity-50"

          >

            <RefreshCw size={16} />

          </button>

        )}

      </div>


      {!collapsed && (

        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">

          {!known

            ? 'Refresh to retrieve your status.'

            : available

              ? 'Accepting new appointments'

              : 'New bookings disabled'}

        </p>

      )}


      {error && (

        <p

          role="alert"

          title={error}

          className={`mt-2 break-words text-[10px] text-red-600 ${

            collapsed ? 'sr-only' : ''

          }`}

        >

          {error}

        </p>

      )}

    </div>

  )

}


// ==========================================
// MAIN SIDEBAR
// ==========================================

const Sidebar = ({
  role,
  collapsed = false,
  mobileOpen = false,
  onCloseMobile
}) => {

  const { aToken } = useContext(AdminContext)

  const {

    dToken,

    doctorData,

    getDoctorProfile,

    changeAvailability

  } = useContext(DoctorContext)

  const location = useLocation()

  const reducedMotion = useReducedMotion()

  const availabilityLock = useRef(false)

  const closeButtonRef = useRef(null)

  const [busy, setBusy] = useState(false)

  const [error, setError] = useState('')

  const isAdmin = role

    ? role === 'admin'

    : Boolean(aToken)

  const isDoctor = !isAdmin && Boolean(dToken)

  const available = doctorData?.available === true

  const availabilityKnown =
    typeof doctorData?.available === 'boolean'


  const doctorName = doctorData?.name

    ? /^dr\.?\s/i.test(doctorData.name)

      ? doctorData.name

      : `Dr. ${doctorData.name}`

    : 'Doctor'


  const links = isAdmin

    ? adminLinks

    : isDoctor

      ? doctorLinks

      : []


  // ========================================
  // CLOSE MOBILE NAVIGATION ON ROUTE CHANGE
  // ========================================

  useEffect(() => {

    onCloseMobile?.()

  }, [location.pathname, onCloseMobile])


  // ========================================
  // MOBILE DRAWER KEYBOARD SUPPORT
  // ========================================

  useEffect(() => {

    if (!mobileOpen) return

    const previousFocus = document.activeElement

    closeButtonRef.current?.focus()

    const handleKeyDown = event => {

      if (event.key === 'Escape') {

        onCloseMobile?.()

      }

    }

    const mediaQuery =
      window.matchMedia('(min-width: 1024px)')

    const handleResize = event => {

      if (event.matches) {

        onCloseMobile?.()

      }

    }

    window.addEventListener(
      'keydown',
      handleKeyDown
    )

    mediaQuery.addEventListener(
      'change',
      handleResize
    )

    return () => {

      window.removeEventListener(
        'keydown',
        handleKeyDown
      )

      mediaQuery.removeEventListener(
        'change',
        handleResize
      )

      if (previousFocus?.isConnected) {

        previousFocus.focus()

      }

    }

  }, [mobileOpen, onCloseMobile])


  // ========================================
  // RETRY DOCTOR PROFILE
  // ========================================

  const retryProfile = async () => {

    if (

      !isDoctor ||

      availabilityLock.current ||

      typeof getDoctorProfile !== 'function'

    ) return

    availabilityLock.current = true

    setBusy(true)

    setError('')

    try {

      const result = await getDoctorProfile()

      if (result?.success !== true) {

        setError(
          result?.message ||
          'Unable to load doctor profile.'
        )

      }

    } catch {

      setError('Unable to load doctor profile.')

    } finally {

      availabilityLock.current = false

      setBusy(false)

    }

  }


  // ========================================
  // BACKEND-CONNECTED AVAILABILITY
  // ========================================

  const toggleAvailability = async () => {

    if (

      !isDoctor ||

      !availabilityKnown ||

      availabilityLock.current ||

      typeof changeAvailability !== 'function'

    ) return

    availabilityLock.current = true

    setBusy(true)

    setError('')

    try {

      const result = await changeAvailability()

      if (result?.success !== true) {

        setError(
          result?.message ||
          'Unable to update availability.'
        )

        return

      }


      // Reconcile with the actual backend profile.

      if (typeof getDoctorProfile === 'function') {

        const profile = await getDoctorProfile()

        if (profile?.success !== true) {

          setError(
            'Availability updated, but profile refresh failed.'
          )

        }

      }

    } catch {

      setError(
        'Unable to confirm availability. Refresh your profile.'
      )

    } finally {

      availabilityLock.current = false

      setBusy(false)

    }

  }


  // ========================================
  // REUSABLE SIDEBAR CONTENT
  // ========================================

  const renderContent = (
    compact = false,
    mobile = false
  ) => (

    <div className="flex h-full min-h-0 flex-col">


      {/* MOBILE CLOSE BUTTON */}

      {mobile && (

        <div className="flex items-center justify-between border-b border-[#edf3f5] px-3 py-2">

          <span className="text-xs font-semibold text-[#062c3b]">

            Navigation

          </span>

          <button

            ref={closeButtonRef}

            type="button"

            aria-label="Close navigation"

            onClick={onCloseMobile}

            className="rounded-lg p-2 text-slate-500 hover:bg-[#edf8fa]"

          >

            <X size={19} />

          </button>

        </div>

      )}


      {/* PROFILE SECTION */}

      <div className={`shrink-0 border-b border-[#edf3f5] text-center ${

        compact

          ? 'px-2 py-4'

          : 'px-3 py-4'

      }`}>

        {isDoctor ? (

          <>

          <NavLink
  to="/doctor-profile"
  onClick={onCloseMobile}
  title="View My Profile"
  aria-label="View doctor profile"
  className="group relative mx-auto block w-fit cursor-pointer rounded-full"
>

  <DoctorPhoto
    doctorData={doctorData}
    collapsed={compact}
    availabilityKnown={availabilityKnown}
    available={available}
  />

  {/* Hover overlay */}

  <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black/40 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">

    <UserRound size={compact ? 18 : 28} className="text-white" />

  </div>

</NavLink>


            {!compact && (

              <div className="mt-3">

                {doctorData ? (

                  <>

                    <h2 className="break-words text-sm font-bold text-[#062c3b]">

                      {doctorName}

                    </h2>

                    <p className="mt-1 text-xs text-slate-500">

                      {doctorData.speciality ||
                        'Doctor Workspace'}

                    </p>

                  </>

                ) : (

                  <div className="space-y-2">

                    <div className="mx-auto h-3 w-24 rounded bg-slate-100 motion-safe:animate-pulse" />

                    <p className="text-[10px] text-slate-500">

                      Doctor profile unavailable

                    </p>

                  </div>

                )}

              </div>

            )}

          </>

        ) : (

          <>

            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#e1f3f5] text-[#087f91]">

              <ShieldCheck size={24} />

            </div>

            {!compact && (

              <>

                <h2 className="mt-3 text-sm font-bold text-[#062c3b]">

                  Administration

                </h2>

                <p className="mt-1 text-xs text-slate-500">

                  Admin Workspace

                </p>

              </>

            )}

          </>

        )}

      </div>


      {/* SCROLLABLE NAVIGATION */}

      <div

        className={`min-h-0 flex-1 overflow-y-auto py-3 ${

          compact ? 'px-2' : 'px-3'

        }`}

        style={{ scrollbarWidth: 'thin' }}

      >

        {!compact && (

          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">

            Workspace

          </p>

        )}


        <nav

          aria-label={
            isAdmin
              ? 'Admin navigation'
              : 'Doctor navigation'
          }

          className="space-y-1"

        >

          {links.map((item, index) => (

            <NavigationItem

              key={item.to}

              item={item}

              collapsed={compact}

              index={index}

              onNavigate={onCloseMobile}

            />

          ))}

        </nav>

      </div>


      {/* FIXED BOTTOM SECTION */}

      <div className={`shrink-0 border-t border-[#edf3f5] ${

        compact ? 'p-2' : 'p-3'

      }`}>

        {isDoctor && (

          <AvailabilityCard

            collapsed={compact}

            known={availabilityKnown}

            available={available}

            busy={busy}

            error={error}

            onToggle={toggleAvailability}

            onRetry={retryProfile}

          />

        )}


        {!compact && (

          <div className="pt-3 text-center">

            <p className="text-[10px] font-semibold text-slate-400">

              MediAssist

            </p>

            <p className="mt-1 text-[9px] text-slate-400">

              Smart Healthcare, Simplified

            </p>

          </div>

        )}

      </div>

    </div>

  )


  if (!links.length) return null


  // ========================================
  // FINAL RESPONSIVE SIDEBAR
  // ========================================

  return (

    <>


      {/* DESKTOP SIDEBAR */}

      <motion.aside

        initial={false}

        animate={{
          width: collapsed ? 72 : 220
        }}

        transition={

          reducedMotion

            ? { duration: 0 }

            : {
                duration: 0.3,
                ease: [0.22, 1, 0.36, 1]
              }

        }

        className="sticky top-[60px] z-30 hidden h-[calc(100dvh-60px)] shrink-0 overflow-hidden border-r border-[#dce8eb] bg-white lg:block"

      >

        {renderContent(collapsed)}

      </motion.aside>


      {/* MOBILE SIDEBAR */}

      <AnimatePresence>

        {mobileOpen && (

          <motion.div

            key="mobile-navigation"

            initial={{ opacity: 0 }}

            animate={{ opacity: 1 }}

            exit={{ opacity: 0 }}

            transition={{
              duration: reducedMotion ? 0 : 0.2
            }}

            className="fixed inset-0 z-[60] lg:hidden"

          >


            {/* BACKDROP */}

            <button

              type="button"

              aria-label="Close navigation overlay"

              onClick={onCloseMobile}

              className="absolute inset-0 bg-[#062c3b]/35 backdrop-blur-[2px]"

            />


            {/* SLIDE-OUT DRAWER */}

            <motion.aside

              initial={

                reducedMotion

                  ? false

                  : { x: '-100%' }

              }

              animate={{ x: 0 }}

              exit={

                reducedMotion

                  ? { x: 0 }

                  : { x: '-100%' }

              }

              transition={{

                duration: reducedMotion ? 0 : 0.3,

                ease: [0.22, 1, 0.36, 1]

              }}

              aria-label="Mobile navigation"

              className="absolute left-0 top-0 h-[100dvh] w-[250px] max-w-[85vw] overflow-hidden bg-white shadow-xl"

            >

              {renderContent(false, true)}

            </motion.aside>

          </motion.div>

        )}

      </AnimatePresence>

    </>

  )

}

export default Sidebar