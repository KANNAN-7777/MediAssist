import {
  useContext,
  useEffect,
  useState
} from 'react'

import { useNavigate } from 'react-router-dom'

import axios from 'axios'

import {
  motion,
  useReducedMotion
} from 'motion/react'

import {
  CalendarDays,
  Users,
  CircleCheck,
  Activity,
  Clock3,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Ticket,
  Stethoscope,
  UserRound,
  CalendarClock
} from 'lucide-react'

import { DoctorContext } from '../../context/DoctorContext'

import PageHeader from '../../components/DoctorUI/PageHeader'

import HealthcareIllustration from '../../components/DoctorUI/HealthcareIllustration'


// ==========================================
// CONFIGURATION
// ==========================================

const TIMEZONE = 'Asia/Kolkata'
const REFRESH_INTERVAL = 5000
const STALE_LIMIT = 20000

const CARD_STYLE =
  'min-w-0 rounded-xl border border-[#dce8eb] bg-white p-4 shadow-sm'


// ==========================================
// STATUS CONFIGURATION
// ==========================================

const STATUS = {

  scheduled: {
    label: 'Scheduled',
    color: '#64748b',
    background: '#f1f5f9',
    chart: '#94a3b8'
  },

  waiting: {
    label: 'Waiting',
    color: '#b45309',
    background: '#fff4df',
    chart: '#eab54e'
  },

  consulting: {
    label: 'Consulting',
    color: '#087f91',
    background: '#e5f4f6',
    chart: '#72cbd7'
  },

  completed: {
    label: 'Completed',
    color: '#059669',
    background: '#e6f7ef',
    chart: '#087f91'
  },

  cancelled: {
    label: 'Cancelled',
    color: '#be4454',
    background: '#fff0f1',
    chart: '#e89aa4'
  },

  no_show: {
    label: 'No Show',
    color: '#c2410c',
    background: '#fff3e8',
    chart: '#e9b59a'
  },

  unknown: {
    label: 'Unknown',
    color: '#64748b',
    background: '#f1f5f9',
    chart: '#cbd5e1'
  }

}


// ==========================================
// DATE AND TIME HELPERS
// ==========================================

const getToday = (timestamp = Date.now()) => {

  const parts = new Intl.DateTimeFormat('en-GB', {

    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'

  }).formatToParts(timestamp)

  const get = type =>
    parts.find(part => part.type === type)?.value

  return `${get('year')}-${get('month')}-${get('day')}`

}


const formatDate = timestamp => {

  return new Intl.DateTimeFormat('en-IN', {

    timeZone: TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'

  }).format(timestamp)

}


const getGreeting = timestamp => {

  const hour = Number(

    new Intl.DateTimeFormat('en-GB', {

      timeZone: TIMEZONE,
      hour: '2-digit',
      hourCycle: 'h23'

    }).format(timestamp)

  )

  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'

  return 'Good evening'

}


const getElapsedTime = (startedAt, now) => {

  if (!startedAt) return '—'

  const started = new Date(startedAt).getTime()

  if (!Number.isFinite(started)) return '—'

  const seconds = Math.max(
    0,
    Math.floor((now - started) / 1000)
  )

  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remaining = seconds % 60

  return [hours, minutes, remaining]
    .map(value => String(value).padStart(2, '0'))
    .join(':')

}


// ==========================================
// PATIENT HELPERS
// ==========================================

const getStatus = patient => {

  if (!patient) return 'unknown'

  if (patient.cancelled === true) {
    return 'cancelled'
  }

  if (patient.isCompleted === true) {
    return 'completed'
  }

  const status = patient.queueStatus || patient.status

  return Object.prototype.hasOwnProperty.call(
    STATUS,
    status
  )
    ? status
    : 'unknown'

}


const getPatientId = patient =>

  String(
    patient?.appointmentId ||
    patient?._id ||
    ''
  )


const getPatientName = patient =>

  String(
    patient?.patientName ||
    patient?.userData?.name ||
    'Patient'
  )


const getPatientImage = patient =>

  patient?.patientImage ||
  patient?.userData?.image ||
  ''


const getWindow = patient =>

  patient?.bookedWindow ||
  patient?.displayRange ||
  patient?.slotTime ||
  '—'


const getToken = patient => {

  if (patient?.token) {

    return String(patient.token)

  }

  if (

    Number.isSafeInteger(patient?.tokenNumber) &&
    patient.tokenNumber > 0

  ) {

    return `A-${String(patient.tokenNumber).padStart(3, '0')}`

  }

  return 'Pending'

}


const getSlotMinutes = patient => {

  const value = String(

    patient?.slotStartTime ||
    patient?.slotTime ||
    ''

  ).trim()

  const match = value.match(
    /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/i
  )

  if (!match) return Infinity

  let hours = Number(match[1])

  const minutes = Number(match[2] || 0)

  const period = match[3]?.toUpperCase()

  if (minutes > 59) return Infinity

  if (period) {

    if (hours < 1 || hours > 12) {
      return Infinity
    }

    hours = hours % 12

    if (period === 'PM') {
      hours += 12
    }

  } else if (hours > 23) {

    return Infinity

  }

  return hours * 60 + minutes

}


// ==========================================
// ANIMATED CARD
// ==========================================

const AnimatedCard = ({
  children,
  className = '',
  delay = 0
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.section

      initial={
        reducedMotion
          ? false
          : { opacity: 0, y: 10 }
      }

      animate={{
        opacity: 1,
        y: 0
      }}

      transition={{
        duration: reducedMotion ? 0 : 0.3,
        delay: reducedMotion ? 0 : delay
      }}

      className={`${CARD_STYLE} ${className}`}

    >

      {children}

    </motion.section>

  )

}


// ==========================================
// PATIENT AVATAR
// ==========================================

const PatientAvatar = ({ patient }) => {

  const image = getPatientImage(patient)

  const name = getPatientName(patient)

  const [failedImage, setFailedImage] = useState(null)

  return (

    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#e1f3f5] text-sm font-semibold text-[#087f91]">

      {image && failedImage !== image ? (

        <img
          src={image}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedImage(image)}
        />

      ) : (

        name.charAt(0).toUpperCase()

      )}

    </div>

  )

}


// ==========================================
// STATUS BADGE
// ==========================================

const StatusBadge = ({ status }) => {

  const config = STATUS[status] || STATUS.unknown

  return (

    <span

      className="inline-flex shrink-0 items-center rounded-md px-2 py-1 text-[10px] font-medium"

      style={{
        color: config.color,
        backgroundColor: config.background
      }}

    >

      {config.label}

    </span>

  )

}


// ==========================================
// STATISTICS CARD
// ==========================================

const StatCard = ({
  label,
  value,
  icon: Icon,
  color,
  background,
  delay = 0
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.div

      initial={
        reducedMotion
          ? false
          : { opacity: 0, y: 10 }
      }

      animate={{
        opacity: 1,
        y: 0
      }}

      whileHover={
        reducedMotion
          ? undefined
          : { y: -3 }
      }

      transition={{
        duration: reducedMotion ? 0 : 0.3,
        delay: reducedMotion ? 0 : delay
      }}

      className="flex min-w-0 items-center gap-3 rounded-xl border border-[#dce8eb] bg-white p-3 shadow-sm sm:p-4"

    >

      <div

        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"

        style={{
          color,
          backgroundColor: background
        }}

      >

        <Icon size={21} strokeWidth={1.8} />

      </div>

      <div className="min-w-0 flex-1">

        <p className="text-xs font-medium text-slate-500">

          {label}

        </p>

        <motion.p

          key={String(value)}

          initial={
            reducedMotion
              ? false
              : { opacity: 0.5 }
          }

          animate={{ opacity: 1 }}

          className="mt-1 text-2xl font-bold leading-tight tabular-nums text-[#062c3b]"

        >

          {Number.isFinite(value) ? value : '—'}

        </motion.p>

      </div>

    </motion.div>

  )

}


// ==========================================
// INTERACTIVE PATIENT CHART
// ==========================================

const PatientChart = ({ counts, ready }) => {

  const reducedMotion = useReducedMotion()

  const [selected, setSelected] = useState(null)

  const [hovered, setHovered] = useState(null)

  const radius = 62

  const circumference = 2 * Math.PI * radius

  const items = [

    'completed',
    'waiting',
    'consulting',
    'scheduled',
    'cancelled',
    'no_show',
    'unknown'

  ].filter(status =>

    counts[status] > 0 ||
    ['completed', 'waiting', 'consulting'].includes(status)

  ).map(status => ({

    id: status,
    label: STATUS[status].label,
    color: STATUS[status].chart,
    value: counts[status] || 0

  }))

  const total = items.reduce(
    (sum, item) => sum + item.value,
    0
  )

  let offset = 0

  const segments = items.map(item => {

    const length = total > 0

      ? item.value / total * circumference

      : 0

    const segment = {

      ...item,
      length,
      offset

    }

    offset += length

    return segment

  })

  const active = items.find(
    item => item.id === (hovered || selected)
  )

  useEffect(() => {

    if (!ready) {

      setSelected(null)
      setHovered(null)

    }

  }, [ready])

  const toggle = id => {

    setSelected(previous =>
      previous === id ? null : id
    )

  }

  return (

    <AnimatedCard>

      <div className="flex items-center justify-between gap-2">

        <h2 className="text-sm font-semibold text-[#062c3b]">

          Patient Summary

        </h2>

        <span className="rounded-md bg-[#edf8fa] px-2 py-1 text-[10px] font-medium text-[#087f91]">

          Today

        </span>

      </div>


      {/* FIXED CHART SIZE */}

      <div

        className="mx-auto my-4"

        style={{
          width: '170px',
          maxWidth: '100%'
        }}

      >

        <svg

          viewBox="0 0 170 170"

          width="170"

          height="170"

          style={{
            display: 'block',
            width: '100%',
            height: 'auto'
          }}

          role="img"

          aria-label={

            ready

              ? items.map(item =>
                  `${item.label}: ${item.value}`
                ).join(', ')

              : 'Patient statistics unavailable'

          }

        >

          <circle
            cx="85"
            cy="85"
            r={radius}
            fill="none"
            stroke="#edf3f5"
            strokeWidth="19"
          />

          <g transform="rotate(-90 85 85)">

            {ready && segments
              .filter(item => item.value > 0)
              .map(item => (

                <motion.circle

                  key={item.id}

                  cx="85"
                  cy="85"
                  r={radius}

                  fill="none"

                  stroke={item.color}

                  strokeWidth={19}

                  strokeDashoffset={-item.offset}

                  initial={

                    reducedMotion

                      ? false

                      : {
                          strokeDasharray:
                            `0 ${circumference}`
                        }

                  }

                  animate={{

                    strokeDasharray:
                      `${item.length} ${circumference}`,

                    strokeDashoffset:
                      -item.offset,

                    strokeWidth:

                      active?.id === item.id
                        ? 23
                        : 19,

                    opacity:

                      !active || active.id === item.id
                        ? 1
                        : 0.22

                  }}

                  transition={{
                    duration: reducedMotion ? 0 : 0.4
                  }}

                  className="cursor-pointer"

                  onMouseEnter={() => setHovered(item.id)}

                  onMouseLeave={() => setHovered(null)}

                  onClick={() => toggle(item.id)}

                />

              ))}

          </g>


          <text
            x="85"
            y="86"
            textAnchor="middle"
            fontSize="32"
            fontWeight="700"
            fill="#062c3b"
          >

            {ready ? active?.value ?? total : '—'}

          </text>

          <text
            x="85"
            y="102"
            textAnchor="middle"
            fontSize="10"
            fill="#64748b"
          >

            {ready
              ? active?.label || 'Appointments'
              : 'Unavailable'}

          </text>

        </svg>

      </div>


      {/* CLICKABLE LEGEND */}

      <div className="space-y-1">

        {items.map(item => (

          <button

            key={item.id}

            type="button"

            disabled={!ready}

            aria-pressed={selected === item.id}

            onClick={() => toggle(item.id)}

            onMouseEnter={() => {

              if (ready) setHovered(item.id)

            }}

            onMouseLeave={() => setHovered(null)}

            className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-[#edf8fa] ${

              selected === item.id
                ? 'bg-[#e1f3f5]'
                : ''

            }`}

          >

            <span

              className="h-2.5 w-2.5 shrink-0 rounded-sm"

              style={{
                backgroundColor: item.color
              }}

            />

            <span className="flex-1 text-left text-slate-600">

              {item.label}

            </span>

            <span className="font-semibold tabular-nums text-[#062c3b]">

              {ready ? item.value : '—'}

            </span>

          </button>

        ))}

      </div>

      {ready && selected && (

        <button

          type="button"

          className="mt-2 w-full rounded-md py-1.5 text-xs font-medium text-[#087f91] hover:bg-[#edf8fa]"

          onClick={() => {

            setSelected(null)
            setHovered(null)

          }}

        >

          View total

        </button>

      )}

      {ready && total === 0 && (

        <p className="mt-2 text-center text-xs text-slate-500">

          No appointments today

        </p>

      )}

    </AnimatedCard>

  )

}


// ==========================================
// ILLUSTRATED EMPTY STATE
// ==========================================

const EmptyState = ({
  title,
  description,
  illustration = 'appointments'
}) => (

  <div className="flex min-h-[110px] flex-col items-center justify-center py-3 text-center">

    <div

      className="flex items-center justify-center overflow-hidden [&>.md-illustration]:!w-full [&>.md-illustration]:!max-w-full"

      style={{
        width: '90px',
        height: '75px'
      }}

    >

      <HealthcareIllustration type={illustration} />

    </div>

    <p className="mt-1 text-xs font-medium text-slate-600">

      {title}

    </p>

    {description && (

      <p className="mt-1 max-w-[200px] text-[11px] leading-relaxed text-slate-500">

        {description}

      </p>

    )}

  </div>

)


// ==========================================
// TODAY'S SCHEDULE
// ==========================================

const TodaySchedule = ({
  appointments,
  ready,
  loading,
  onViewAll
}) => (

  <AnimatedCard delay={0.08}>

    <div className="flex flex-wrap items-center justify-between gap-2">

      <div>

        <h2 className="text-sm font-semibold text-[#062c3b]">

          Today's Schedule

        </h2>

        <p className="mt-1 text-xs text-slate-500">

          {ready
            ? `${appointments.length} appointments`
            : 'Patient schedule'}

        </p>

      </div>

      <button

        type="button"

        onClick={onViewAll}

        className="flex items-center gap-1 text-xs font-medium text-[#087f91] hover:underline"

      >

        View all

        <ArrowRight size={14} />

      </button>

    </div>

    {ready && appointments.length > 0 ? (

      <div

        className="mt-3 overflow-y-auto"

        style={{
          maxHeight: '350px',
          scrollbarWidth: 'thin'
        }}

      >

        {appointments.map(patient => {

          const status = getStatus(patient)

          return (

            <div

              key={getPatientId(patient)}

              className={`flex min-w-0 items-center gap-2 rounded-lg border-b border-[#edf3f5] px-1.5 py-3 transition-colors last:border-0 hover:bg-[#f0f8f9] ${

                status === 'consulting'
                  ? 'bg-[#edf8fa]'
                  : ''

              }`}

            >

              <PatientAvatar patient={patient} />

              <div className="min-w-0 flex-1">

                <p className="break-words text-xs font-semibold text-[#062c3b]">

                  {getPatientName(patient)}

                </p>

                <p className="mt-1 text-[11px] text-slate-500">

                  {getWindow(patient)}

                </p>

                {getToken(patient) !== 'Pending' && (

                  <p className="mt-1 text-[10px] font-medium text-[#087f91]">

                    {getToken(patient)}

                  </p>

                )}

              </div>

              <StatusBadge status={status} />

            </div>

          )

        })}

      </div>

    ) : (

      <EmptyState

        title={

          loading

            ? 'Loading schedule...'

            : ready

              ? 'No appointments today'

              : 'Schedule unavailable'

        }

        description={

          ready

            ? 'New bookings will appear here.'

            : undefined

        }

      />

    )}

  </AnimatedCard>

)


// ==========================================
// CURRENT CONSULTATION
// ==========================================

const CurrentConsultation = ({
  patient,
  now,
  ready,
  loading
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <AnimatedCard delay={0.12}>

      <div className="flex items-center gap-2">

        <Stethoscope size={18} className="text-[#087f91]" />

        <h2 className="flex-1 text-sm font-semibold text-[#062c3b]">

          Now Consulting

        </h2>

        {ready && patient && (

          <motion.span

            className="h-2 w-2 shrink-0 rounded-full bg-emerald-500"

            animate={

              reducedMotion
                ? { opacity: 1 }
                : { opacity: [1, 0.35, 1] }

            }

            transition={

              reducedMotion
                ? { duration: 0 }
                : { duration: 2, repeat: Infinity }

            }

          />

        )}

      </div>

      {ready && patient ? (

        <motion.div

          key={getPatientId(patient)}

          initial={reducedMotion ? false : { opacity: 0 }}

          animate={{ opacity: 1 }}

          className="mt-3"

        >

          <p className="text-[11px] font-medium text-slate-500">

            Current Token

          </p>

          <p className="mt-1 text-3xl font-bold tabular-nums text-[#087f91]">

            {getToken(patient)}

          </p>

          <div className="mt-3 flex items-center gap-2">

            <PatientAvatar patient={patient} />

            <div className="min-w-0 flex-1">

              <p className="break-words text-xs font-semibold text-[#062c3b]">

                {getPatientName(patient)}

              </p>

              <p className="mt-1 text-[11px] text-slate-500">

                {getWindow(patient)}

              </p>

            </div>

          </div>

          <div className="mt-3 rounded-lg border border-[#e0edef] bg-[#f2f8fa] p-3">

            <div className="flex items-center gap-2 text-[#087f91]">

              <Clock3 size={14} />

              <span className="text-[11px] font-medium">

                Elapsed time

              </span>

            </div>

            <p className="mt-1 text-2xl font-bold tabular-nums text-[#062c3b]">

              {getElapsedTime(
                patient.consultationStartedAt,
                now
              )}

            </p>

          </div>

        </motion.div>

      ) : (

        <EmptyState

          illustration="queue"

          title={

            loading

              ? 'Loading consultation...'

              : ready

                ? 'No active consultation'

                : 'Consultation unavailable'

          }

        />

      )}

    </AnimatedCard>

  )

}


// ==========================================
// NEXT PATIENT
// ==========================================

const NextPatient = ({
  patient,
  queue,
  ready,
  loading
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.section

      initial={

        reducedMotion
          ? false
          : { opacity: 0, y: 10 }

      }

      animate={{ opacity: 1, y: 0 }}

      transition={{
        duration: reducedMotion ? 0 : 0.3
      }}

      className="min-w-0 rounded-xl border border-[#cce5e9] bg-[#eaf7f8] p-4"

    >

      <div className="flex items-center gap-2">

        <Ticket size={18} className="text-[#087f91]" />

        <h2 className="text-sm font-semibold text-[#062c3b]">

          Next Patient

        </h2>

      </div>

      {ready && patient ? (

        <motion.div

          key={getPatientId(patient)}

          initial={reducedMotion ? false : { opacity: 0 }}

          animate={{ opacity: 1 }}

          className="mt-3"

        >

          <p className="text-[11px] text-slate-500">

            Next Token

          </p>

          <p className="mt-1 text-3xl font-bold text-[#087f91]">

            {getToken(patient)}

          </p>

          <div className="mt-3 flex items-center gap-2">

            <PatientAvatar patient={patient} />

            <div className="min-w-0 flex-1">

              <p className="break-words text-xs font-semibold text-[#062c3b]">

                {getPatientName(patient)}

              </p>

              <p className="mt-1 text-[11px] text-slate-600">

                {getWindow(patient)}

              </p>

            </div>

          </div>

          <div className="mt-3 border-t border-[#cce5e9] pt-3">

            {patient.requiresEarlyConsent === true ? (

              <div className="flex items-center gap-2 text-xs font-medium text-amber-700">

                <AlertCircle size={15} />

                Early consent required

              </div>

            ) : (

              <div className="flex items-center gap-2 text-xs font-medium text-[#087f91]">

                <CircleCheck size={15} />

                Next eligible patient

              </div>

            )}

          </div>

        </motion.div>

      ) : (

        <EmptyState

          illustration="appointments"

          title={

            loading

              ? 'Loading queue...'

              : !ready

                ? 'Queue unavailable'

                : queue?.doctorAvailable !== true

                  ? 'Doctor unavailable'

                  : queue?.queueStatus !== 'active'

                    ? 'Queue is not active'

                    : 'No eligible patients'

          }

        />

      )}

    </motion.section>

  )

}


// ==========================================
// MAIN DOCTOR DASHBOARD
// ==========================================

const DoctorDashboard = () => {

  const navigate = useNavigate()

  const reducedMotion = useReducedMotion()

  const {
    dToken,
    backendUrl,
    doctorData
  } = useContext(DoctorContext)

  const apiUrl = String(

    backendUrl ||
    import.meta.env.VITE_BACKEND_URL ||
    ''

  ).replace(/\/+$/, '')

  const [snapshot, setSnapshot] = useState(null)

  const [error, setError] = useState(null)

  const [loading, setLoading] = useState(true)

  const [refreshKey, setRefreshKey] = useState(0)

  const [now, setNow] = useState(Date.now())

  const today = getToday(now)

  const doctorId = doctorData?._id || ''

  const sessionKey = `${apiUrl}|${dToken}|${today}|${doctorId}`


  // ========================================
  // LIVE CONSULTATION TIMER
  // ========================================

  useEffect(() => {

    const timer = setInterval(() => {

      setNow(Date.now())

    }, 1000)

    return () => clearInterval(timer)

  }, [])


  // ========================================
  // LOAD AUTHENTICATED QUEUE
  // ========================================

  useEffect(() => {

    setSnapshot(null)
    setError(null)
    setLoading(true)

    if (!dToken || !apiUrl) {

      setLoading(false)

      return

    }

    let disposed = false

    let inFlight = false

    let controller = null

    const loadQueue = async () => {

      if (disposed || inFlight) return

      inFlight = true

      controller = new AbortController()

      try {

        const { data } = await axios.get(

          `${apiUrl}/api/queue/doctor/${encodeURIComponent(today)}`,

          {

            headers: {
              dtoken: dToken
            },

            signal: controller.signal,

            timeout: 15000

          }

        )

        if (disposed) return

        if (

          data?.success !== true ||

          data.slotDate !== today ||

          !Array.isArray(data.appointments) ||

          !data.doctorId ||

          (

            doctorId &&

            String(data.doctorId).toLowerCase() !==
            String(doctorId).toLowerCase()

          )

        ) {

          throw new Error('Invalid doctor queue response')

        }

        setSnapshot({

          key: sessionKey,

          data,

          syncedAt: Date.now()

        })

        setError(null)

      } catch (err) {

        if (disposed || axios.isCancel(err)) {
          return
        }

        if ([401, 403].includes(err.response?.status)) {

          setSnapshot(null)

        }

        setError({

          key: sessionKey,

          message: 'Unable to synchronize patient information.'

        })

      } finally {

        inFlight = false

        if (!disposed) {

          setLoading(false)

        }

      }

    }

    void loadQueue()

    const interval = setInterval(() => {

      if (!document.hidden) {

        void loadQueue()

      }

    }, REFRESH_INTERVAL)

    const handleVisibility = () => {

      if (!document.hidden) {

        void loadQueue()

      }

    }

    document.addEventListener(
      'visibilitychange',
      handleVisibility
    )

    window.addEventListener(
      'online',
      handleVisibility
    )

    return () => {

      disposed = true

      controller?.abort()

      clearInterval(interval)

      document.removeEventListener(
        'visibilitychange',
        handleVisibility
      )

      window.removeEventListener(
        'online',
        handleVisibility
      )

    }

  }, [
    apiUrl,
    dToken,
    today,
    doctorId,
    sessionKey,
    refreshKey
  ])


  // ========================================
  // VALIDATE QUEUE SNAPSHOT
  // ========================================

  const currentSnapshot =

    snapshot?.key === sessionKey
      ? snapshot
      : null

  const queue = currentSnapshot?.data

  const currentError =

    error?.key === sessionKey
      ? error.message
      : ''

  const stale =

    !currentSnapshot ||

    now - currentSnapshot.syncedAt > STALE_LIMIT

  const ready = Boolean(

    queue &&

    !stale &&

    !currentError &&

    queue.queueConsistent === true

  )

  const appointments = ready
    ? queue.appointments
    : []


  // ========================================
  // STATISTICS
  // ========================================

  const counts = {

    scheduled: 0,
    waiting: 0,
    consulting: 0,
    completed: 0,
    cancelled: 0,
    no_show: 0,
    unknown: 0

  }

  appointments.forEach(patient => {

    counts[getStatus(patient)] += 1

  })


  // ========================================
  // CURRENT PATIENT
  // ========================================

  const currentPatient = appointments.find(

    patient => getStatus(patient) === 'consulting'

  )


  // ========================================
  // NEXT ELIGIBLE PATIENT
  // ========================================

  const nextPatient =

    ready &&

    queue?.queueStatus === 'active' &&

    queue?.doctorAvailable === true &&

    queue?.nextEligibleAppointmentId

      ? appointments.find(patient =>

          getPatientId(patient) ===

            String(queue.nextEligibleAppointmentId) &&

          getStatus(patient) === 'waiting' &&

          patient.eligible === true &&

          patient.payment === true

        )

      : null


  // ========================================
  // SORT TODAY'S SCHEDULE
  // ========================================

  const schedule = [...appointments].sort((a, b) => {

    const first = getSlotMinutes(a)

    const second = getSlotMinutes(b)

    if (first !== second) {

      return first < second ? -1 : 1

    }

    return getPatientName(a).localeCompare(
      getPatientName(b)
    )

  })


  // ========================================
  // DOCTOR NAME
  // ========================================

  const doctorName = doctorData?.name

    ? /^dr\.?\s/i.test(doctorData.name)

      ? doctorData.name

      : `Dr. ${doctorData.name}`

    : 'Doctor'


  // ========================================
  // FINAL DASHBOARD UI
  // ========================================

  return (

    <motion.div

      initial={

        reducedMotion
          ? false
          : { opacity: 0, y: 8 }

      }

      animate={{
        opacity: 1,
        y: 0
      }}

      transition={{
        duration: reducedMotion ? 0 : 0.3
      }}

      className="flex w-full min-w-0 flex-col gap-3 bg-[#f4f8fa] p-3 pb-20 sm:p-4"

    >


      {/* ==================================
          TOP HEADER
      ================================== */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h2 className="text-base font-semibold text-[#062c3b]">

            Dashboard

          </h2>

          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">

            <CalendarDays size={13} />

            {formatDate(now)}

          </p>

        </div>


        <div className="flex items-center gap-3">

          <div

            role="status"

            className="flex items-center gap-2 text-xs"

          >

            <span className={`h-2 w-2 rounded-full ${

              ready
                ? 'bg-emerald-500'
                : 'bg-slate-400'

            }`} />

            <span className={

              ready
                ? 'text-emerald-700'
                : 'text-slate-500'

            }>

              {loading

                ? 'Connecting'

                : ready

                  ? 'Auto refresh'

                  : 'Unavailable'}

            </span>

          </div>

          <motion.button

            type="button"

            aria-label="Refresh dashboard"

            title="Refresh dashboard"

            whileTap={

              reducedMotion
                ? undefined
                : { scale: 0.94 }

            }

            disabled={loading || !dToken}

            onClick={() => setRefreshKey(value => value + 1)}

            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dce8eb] bg-white text-[#087f91] transition-colors hover:bg-[#edf8fa] disabled:opacity-50"

          >

            <RefreshCw

              size={16}

              className={

                loading && !reducedMotion

                  ? 'animate-spin'

                  : ''

              }

            />

          </motion.button>

        </div>

      </div>


      {/* ==================================
          WELCOME BANNER
      ================================== */}

      <PageHeader

        eyebrow="Your Clinical Workspace"

        title={`${getGreeting(now)}, ${doctorName}!`}

        description={

          ready

            ? `You have ${appointments.length} appointment${
                appointments.length === 1 ? '' : 's'
              } today.`

            : 'Your daily consultation overview.'

        }

        illustration="dashboard"

      >

        <motion.button

          type="button"

          whileHover={

            reducedMotion
              ? undefined
              : { scale: 1.025 }

          }

          whileTap={

            reducedMotion
              ? undefined
              : { scale: 0.97 }

          }

          onClick={() => navigate('/doctor-appointments')}

          className="inline-flex items-center gap-2 rounded-lg bg-[#087f91] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#066b7a]"

        >

          View Schedule

          <ArrowRight size={15} />

        </motion.button>

      </PageHeader>


      {/* ==================================
          IMPORTANT WARNINGS
      ================================== */}

      {!loading && !ready && (

        <div

          role="alert"

          className="flex items-center gap-2 rounded-lg border border-amber-100 bg-amber-50 p-3 text-xs text-amber-700"

        >

          <AlertCircle size={17} className="shrink-0" />

          {currentError ||

            (!apiUrl

              ? 'Backend URL is not configured.'

              : queue && queue.queueConsistent !== true

                ? 'Queue verification required.'

                : 'Patient information is temporarily unavailable.')}

        </div>

      )}


      {/* ==================================
          THREE STATISTIC CARDS
      ================================== */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

        <StatCard

          label="Today's Appointments"

          value={ready ? appointments.length : null}

          icon={CalendarDays}

          color="#087f91"

          background="#e1f3f5"

        />

        <StatCard

          label="Waiting"

          value={ready ? counts.waiting : null}

          icon={Users}

          color="#b45309"

          background="#fff4df"

          delay={0.06}

        />

        <StatCard

          label="Completed"

          value={ready ? counts.completed : null}

          icon={CircleCheck}

          color="#059669"

          background="#e6f7ef"

          delay={0.12}

        />

      </div>


      {/* ==================================
          RESPONSIVE THREE-COLUMN DASHBOARD
      ================================== */}

      <div className="grid min-w-0 grid-cols-1 items-start gap-3 md:grid-cols-2 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)_minmax(0,0.85fr)]">


        {/* COLUMN 1 — PATIENT SUMMARY */}

        <PatientChart

          counts={counts}

          ready={ready}

        />


        {/* COLUMN 2 — TODAY'S SCHEDULE */}

        <TodaySchedule

          appointments={schedule}

          ready={ready}

          loading={loading}

          onViewAll={() =>

            navigate('/doctor-appointments')

          }

        />


        {/* COLUMN 3 — LIVE CONSULTATIONS */}

        <div className="grid min-w-0 grid-cols-1 gap-3 md:col-span-2 md:grid-cols-2 xl:col-span-1 xl:grid-cols-1">

          <CurrentConsultation

            patient={currentPatient}

            now={now}

            ready={ready}

            loading={loading}

          />

          <NextPatient

            patient={nextPatient}

            queue={queue}

            ready={ready}

            loading={loading}

          />

        </div>

      </div>


      {/* ==================================
          LIVE QUEUE SHORTCUT
      ================================== */}

      <button

        type="button"

        onClick={() => navigate('/doctor-live-queue')}

        className="flex items-center justify-between gap-3 rounded-xl border border-[#dce8eb] bg-white p-3 text-left transition-colors hover:border-[#b7dce1] hover:bg-[#edf8fa]"

      >

        <div className="flex items-center gap-3">

          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e1f3f5] text-[#087f91]">

            <Activity size={18} />

          </div>

          <div>

            <p className="text-xs font-semibold text-[#062c3b]">

              Live Consultation Queue

            </p>

            <p className="mt-1 text-[11px] text-slate-500">

              View patient flow and consultation windows

            </p>

          </div>

        </div>

        <ArrowRight

          size={17}

          className="shrink-0 text-[#087f91]"

        />

      </button>


      {/* ==================================
          LAST SYNCHRONIZATION
      ================================== */}

      {ready && (

        <p className="text-right text-[11px] text-slate-500">

          Last updated: {

            new Intl.DateTimeFormat('en-IN', {

              timeZone: TIMEZONE,

              hour: '2-digit',

              minute: '2-digit',

              second: '2-digit'

            }).format(currentSnapshot.syncedAt)

          } IST

        </p>

      )}

    </motion.div>

  )

}

export default DoctorDashboard