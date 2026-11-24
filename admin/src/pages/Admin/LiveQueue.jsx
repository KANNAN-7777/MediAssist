import {
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback
} from 'react'

import axios from 'axios'
import { io } from 'socket.io-client'
import { toast } from 'react-toastify'

import { AdminContext } from '../../context/AdminContext'


// ============================================
// CONFIGURATION
// ============================================

const TIMEZONE = 'Asia/Kolkata'

const FALLBACK_REFRESH_INTERVAL = 5000

const STALE_LIMIT = 20000

const HISTORY_STATUSES = [
  'completed',
  'cancelled',
  'no_show'
]


// ============================================
// DATE AND TIME HELPERS
// ============================================

const getToday = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())

  const get = type =>
    parts.find(item => item.type === type)?.value

  return `${get('year')}-${get('month')}-${get('day')}`
}


const formatTime = value => {
  if (!value) return '—'

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return '—'
  }

  return date.toLocaleTimeString('en-IN', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
}


const formatAmount = amount => {
  if (!Number.isFinite(amount)) {
    return '—'
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(amount)
}


const formatDuration = duration => {
  if (
    !Number.isFinite(duration) ||
    duration < 0
  ) {
    return '—'
  }

  const seconds = Math.round(duration * 60)

  const minutes = Math.floor(seconds / 60)

  const remaining = seconds % 60

  return `${minutes} min ${remaining} sec`
}


const getElapsedTime = (startedAt, now) => {
  if (!startedAt) return '—'

  const timestamp =
    new Date(startedAt).getTime()

  if (!Number.isFinite(timestamp)) {
    return '—'
  }

  const seconds = Math.max(
    0,
    Math.floor((now - timestamp) / 1000)
  )

  return `${String(
    Math.floor(seconds / 60)
  ).padStart(2, '0')}:${String(
    seconds % 60
  ).padStart(2, '0')}`
}


// ============================================
// ICON COMPONENT
// ============================================

const Icon = ({
  name,
  className = 'h-5 w-5'
}) => {
  const paths = {
    activity:
      'M2 12h5l3-8 4 16 3-8h5',

    users:
      'M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M16 3a4 4 0 010 8M22 21v-2a4 4 0 00-3-4',

    calendar:
      'M3 6h18v15H3zM7 3v6M17 3v6M3 11h18',

    clock:
      'M12 8v4l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0',

    check:
      'M5 12l4 4L19 6',

    play:
      'M8 5l12 7-12 7V5z',

    pause:
      'M9 5v14M15 5v14',

    refresh:
      'M20 11a8 8 0 10-2 6M20 4v7h-7',

    ticket:
      'M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4V5zM13 5v14',

    wallet:
      'M3 5h18v14H3zM17 10h4v4h-4z',

    alert:
      'M12 3L2 21h20L12 3zM12 9v5M12 17v1',

    search:
      'M21 21l-5-5M18 11a7 7 0 11-14 0 7 7 0 0114 0',

    close:
      'M6 6l12 12M18 6L6 18',

    history:
      'M3 12a9 9 0 109-9M3 4v8h8M12 7v5l3 2',

    wifi:
      'M3 8a15 15 0 0118 0M6 12a10 10 0 0112 0M9 16a5 5 0 016 0M12 20h.01'
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path
        d={paths[name] || paths.activity}
      />

      {name === 'users' && (
        <circle
          cx="9"
          cy="7"
          r="4"
        />
      )}
    </svg>
  )
}


// ============================================
// BUTTON STYLES
// ============================================

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#087f91] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#066b7a] disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#dceff2] bg-white px-3 py-2 text-xs font-semibold text-[#087f91] transition hover:bg-[#edf9fb] disabled:cursor-not-allowed disabled:opacity-50'

const cashButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50'


// ============================================
// STATUS BADGE
// ============================================

const Status = ({ status }) => {
  const styles = {
    scheduled:
      'bg-slate-100 text-slate-600',

    waiting:
      'bg-amber-50 text-amber-700',

    consulting:
      'bg-cyan-50 text-[#087f91]',

    completed:
      'bg-emerald-50 text-emerald-700',

    cancelled:
      'bg-red-50 text-red-600',

    no_show:
      'bg-orange-50 text-orange-700',

    active:
      'bg-emerald-50 text-emerald-700',

    paused:
      'bg-amber-50 text-amber-700'
  }

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
        styles[status] || styles.scheduled
      }`}
    >
      {String(
        status || 'scheduled'
      ).replaceAll('_', ' ')}
    </span>
  )
}


// ============================================
// TRAFFIC INDICATOR
// ============================================

const TrafficBadge = ({ traffic }) => {
  const configuration = {
    low: {
      label: 'Low Traffic',
      style: 'bg-emerald-50 text-emerald-700',
      dot: 'bg-emerald-500'
    },

    moderate: {
      label: 'Moderate Traffic',
      style: 'bg-amber-50 text-amber-700',
      dot: 'bg-amber-500'
    },

    high: {
      label: 'High Traffic',
      style: 'bg-red-50 text-red-600',
      dot: 'bg-red-500'
    },

    unknown: {
      label: 'Unavailable',
      style: 'bg-slate-100 text-slate-600',
      dot: 'bg-slate-400'
    }
  }

  const config =
    configuration[traffic] ||
    configuration.unknown

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${config.style}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${config.dot}`}
      />

      {config.label}
    </span>
  )
}


// ============================================
// STATISTICS CARD
// ============================================
const StatCard = ({ label, value, icon }) => (
  <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#dce8eb] bg-white p-3 transition hover:border-[#9bcfd6]">

    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#eaf6f8] text-[#087f91]">
      <Icon name={icon} className="h-5 w-5" />
    </div>

    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-600">
        {label}
      </p>

      <p className="mt-0.5 text-xl font-bold leading-tight text-[#062c3b]">
        {value ?? '—'}
      </p>
    </div>

  </div>
)


// ============================================
// HOURLY SLOT CARD
// ============================================
const HourlySlotCard = ({
  slot,
  selected,
  onSelect
}) => {

  const count = slot.patientCount

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex min-h-[76px] w-full flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2.5 text-center transition-all duration-200 focus-visible:outline-2 focus-visible:outline-[#087f91] ${
        selected
          ? 'border-[#087f91] bg-[#ddf3f6] ring-1 ring-[#087f91]/20'
          : 'border-[#dce8eb] bg-[#f8fbfc] hover:border-[#19b7c8] hover:bg-[#edf8fa]'
      }`}
    >

      <span className="text-xs font-semibold leading-tight text-[#062c3b]">
        {slot.displayRange}
      </span>

      <span className="text-xl font-bold leading-none text-[#087f91]">
        {Number.isSafeInteger(count) && count >= 0
          ? count
          : '—'}
      </span>

      <span className="text-[11px] text-slate-600">
        Patients
      </span>

    </button>
  )
}


// ============================================
// REUSABLE CONFIRMATION MODAL
// ============================================

const Modal = ({
  title,
  children,
  onClose,
  busy
}) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#062c3b]/60 p-4 backdrop-blur-sm">

    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="queue-modal-title"
      className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-[#dceff2] bg-white p-6 shadow-2xl"
    >

      <div className="flex items-center justify-between gap-4">

        <h2
          id="queue-modal-title"
          className="text-xl font-bold text-[#082b3a]"
        >
          {title}
        </h2>

        <button
          type="button"
          aria-label="Close dialog"
          disabled={busy}
          onClick={onClose}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
        >
          <Icon name="close" />
        </button>

      </div>

      {children}

    </div>

  </div>
)


// ============================================
// MAIN ADMIN LIVE QUEUE COMPONENT
// ============================================

const LiveQueue = () => {

  const {
    aToken,
    backendUrl,
    doctors,
    getAllDoctors
  } = useContext(AdminContext)


  // ==========================================
  // STATE MANAGEMENT
  // ==========================================

  const [docId, setDocId] = useState('')

  const [slotDate, setSlotDate] =
    useState(getToday)

  const [queue, setQueue] = useState(null)

  const [loading, setLoading] =
    useState(false)

  const [error, setError] = useState('')

  const [busy, setBusy] = useState('')

  const [socketConnected, setSocketConnected] =
    useState(false)

  const [lastSynced, setLastSynced] =
    useState(null)

  const [now, setNow] =
    useState(Date.now())

  const [search, setSearch] =
    useState('')

  const [filter, setFilter] =
    useState('all')

  const [selectedSlot, setSelectedSlot] =
    useState('all')

  const [activeTab, setActiveTab] =
    useState('current')

  const [delay, setDelay] =
    useState('')

  // Cash payment modal.

  const [cashPatient, setCashPatient] =
    useState(null)

  const [cashAmount, setCashAmount] =
    useState('')

  const [cashConfirmed, setCashConfirmed] =
    useState(false)

  // Consultation confirmation modal.

  const [
    consultationPatient,
    setConsultationPatient
  ] = useState(null)

  const [patientConsent, setPatientConsent] =
    useState(false)

  const [doctorReady, setDoctorReady] =
    useState(false)


  // ==========================================
  // REQUEST AND SOCKET MANAGEMENT
  // ==========================================

  const socketRef = useRef(null)

  const requestRef = useRef(null)

  const requestVersion = useRef(0)

  const actionLock = useRef(false)

  const pendingRefresh = useRef(false)

  const refreshTimer = useRef(null)

  const mounted = useRef(false)

  const activeSession = useRef('')

  const sessionKey =
    `${backendUrl}|${aToken}|${docId}|${slotDate}`

  activeSession.current = sessionKey


  // ==========================================
  // COMPONENT LIFECYCLE
  // ==========================================

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false

      requestVersion.current++

      requestRef.current?.controller.abort()

      clearTimeout(refreshTimer.current)
    }
  }, [])


  // ==========================================
  // LOAD DOCTOR INFORMATION
  // ==========================================

  useEffect(() => {
    if (aToken) {
      getAllDoctors()
    }
  }, [aToken])


  useEffect(() => {
    if (!doctors?.length) return

    const selectedExists = doctors.some(
      doctor => doctor._id === docId
    )

    if (!selectedExists) {
      setDocId(doctors[0]._id)
    }

  }, [doctors, docId])


  // ==========================================
  // FETCH LATEST QUEUE FROM BACKEND
  // ==========================================

  const fetchQueue = useCallback(
    async (
      silent = true,
      force = false
    ) => {

      if (
        !docId ||
        !slotDate ||
        !aToken ||
        !backendUrl ||
        !mounted.current ||
        activeSession.current !== sessionKey
      ) {
        return
      }

      // Avoid overlapping requests.
      //
      // If a socket notification arrives during
      // an API request, schedule another refresh.

      if (requestRef.current && !force) {
        pendingRefresh.current = true
        return
      }

      if (force && requestRef.current) {
        requestRef.current.controller.abort()
      }

      const controller =
        new AbortController()

      const version =
        ++requestVersion.current

      requestRef.current = {
        version,
        controller
      }

      pendingRefresh.current = false

      if (!silent) {
        setLoading(true)
      }

      try {
        const { data } = await axios.get(
          `${backendUrl}/api/queue/admin/${docId}/${slotDate}`,
          {
            headers: {
              atoken: aToken
            },

            signal: controller.signal,

            timeout: 15000
          }
        )

        // Ignore outdated responses.

        if (
          !mounted.current ||

          controller.signal.aborted ||

          version !== requestVersion.current ||

          activeSession.current !== sessionKey
        ) {
          return
        }

        if (!data.success) {
          throw new Error(
            data.message ||
            'Unable to load consultation queue'
          )
        }

        setQueue(data)

        setLastSynced(Date.now())

        setError('')

        if (!silent) {
          setDelay(
            String(data.delayMinutes ?? 0)
          )
        }

      } catch (err) {

        if (
          axios.isCancel(err) ||
          controller.signal.aborted
        ) {
          return
        }

        if (
          mounted.current &&

          version === requestVersion.current &&

          activeSession.current === sessionKey
        ) {
          setError(
            err.response?.data?.message ||

            err.message ||

            'Unable to synchronize live queue'
          )
        }

      } finally {

        if (
          requestRef.current?.version ===
            version
        ) {
          requestRef.current = null

          if (
            mounted.current &&
            activeSession.current === sessionKey
          ) {
            setLoading(false)

            // Never lose a notification received
            // during an existing fetch.

            if (
              pendingRefresh.current &&
              !actionLock.current
            ) {
              pendingRefresh.current = false

              clearTimeout(
                refreshTimer.current
              )

              refreshTimer.current =
                setTimeout(() => {
                  void fetchQueue(true)
                }, 100)
            }
          }
        }
      }

    },

    [
      docId,
      slotDate,
      aToken,
      backendUrl,
      sessionKey
    ]
  )


  // ==========================================
  // REAL-TIME SOCKET.IO SYNCHRONIZATION
  // ==========================================

  useEffect(() => {

    setQueue(null)

    setError('')

    setLastSynced(null)

    setSocketConnected(false)

    setSelectedSlot('all')

    setActiveTab('current')

    setFilter('all')

    setSearch('')

    setDelay('')

    setCashPatient(null)

    setConsultationPatient(null)

    if (
      !docId ||
      !slotDate ||
      !aToken ||
      !backendUrl
    ) {
      setLoading(false)
      return
    }

    let disposed = false

    // Load initial queue.

    void fetchQueue(false, true)


    // ========================================
    // SOCKET CONNECTION
    // ========================================

    const socket = io(backendUrl, {

      transports: [
        'websocket',
        'polling'
      ],

      reconnection: true,

      reconnectionAttempts: Infinity,

      reconnectionDelay: 1000,

      reconnectionDelayMax: 10000,

      timeout: 10000,

      autoConnect: false
    })

    socketRef.current = socket

    const roomDetails = {
      docId,
      slotDate
    }


    // ========================================
    // SCHEDULE AUTOMATIC REFRESH
    // ========================================

    const scheduleRefresh = () => {

      if (disposed) return

      pendingRefresh.current = true

      if (actionLock.current) return

      // Combine multiple closely spaced
      // notifications into a single API request.

      clearTimeout(
        refreshTimer.current
      )

      refreshTimer.current =
        setTimeout(() => {

          if (
            disposed ||
            actionLock.current
          ) {
            return
          }

          void fetchQueue(true)

        }, 100)
    }


    // ========================================
    // SUBSCRIBE TO SELECTED DOCTOR AND DATE
    // ========================================

    const handleConnect = () => {

      socket.timeout(5000).emit(

        'queue:subscribe',

        roomDetails,

        (err, response) => {

          if (disposed) return

          if (
            err ||
            !response?.success
          ) {
            setSocketConnected(false)

            // REST polling remains available.

            return
          }

          setSocketConnected(true)

          // Refresh after subscribing.
          //
          // Recovers updates missed while
          // the connection was interrupted.

          scheduleRefresh()
        }
      )
    }


    // ========================================
    // RECEIVE LIVE DATABASE CHANGE EVENT
    // ========================================

    const handleQueueUpdate = event => {

      if (
        disposed ||
        !event
      ) {
        return
      }

      if (
        String(event.docId) !==
          String(docId) ||

        event.slotDate !== slotDate
      ) {
        return
      }

      // Do not trust locally incremented counts.
      // Always fetch current MongoDB information.

      scheduleRefresh()
    }


    const handleDisconnect = () => {
      if (!disposed) {
        setSocketConnected(false)
      }
    }


    socket.on(
      'connect',
      handleConnect
    )

    socket.on(
      'queue:updated',
      handleQueueUpdate
    )

    socket.on(
      'disconnect',
      handleDisconnect
    )

    socket.on(
      'connect_error',
      handleDisconnect
    )

    socket.connect()


    // ========================================
    // REST FALLBACK SYNCHRONIZATION
    // ========================================

    // Polling also recovers changes from older
    // controllers that do not emit socket events.

    const interval = setInterval(() => {

      if (
        !document.hidden &&
        !actionLock.current
      ) {
        void fetchQueue(true)
      }

    }, FALLBACK_REFRESH_INTERVAL)


    const handleVisibility = () => {

      if (
        !document.hidden &&
        !actionLock.current
      ) {
        void fetchQueue(true)
      }
    }

    document.addEventListener(
      'visibilitychange',
      handleVisibility
    )


    // ========================================
    // CLEAN UP PREVIOUS DOCTOR/DATE CONNECTION
    // ========================================

    return () => {

      disposed = true

      clearInterval(interval)

      clearTimeout(
        refreshTimer.current
      )

      pendingRefresh.current = false

      requestVersion.current++

      requestRef.current?.controller.abort()

      requestRef.current = null

      document.removeEventListener(
        'visibilitychange',
        handleVisibility
      )

      if (socket.connected) {
        socket.emit(
          'queue:unsubscribe',
          roomDetails
        )
      }

      socket.off(
        'connect',
        handleConnect
      )

      socket.off(
        'queue:updated',
        handleQueueUpdate
      )

      socket.off(
        'disconnect',
        handleDisconnect
      )

      socket.off(
        'connect_error',
        handleDisconnect
      )

      socket.disconnect()

      if (
        socketRef.current === socket
      ) {
        socketRef.current = null
      }
    }

  }, [
    docId,
    slotDate,
    aToken,
    backendUrl,
    fetchQueue
  ])


  // ==========================================
  // ACTUAL CONSULTATION TIMER
  // ==========================================

  // Admin-only actual elapsed consultation time.
  // This is not a predicted waiting time.

  useEffect(() => {

    const interval = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(interval)

  }, [])


  // ==========================================
  // DERIVED QUEUE INFORMATION
  // ==========================================

  const isToday =
    slotDate === getToday()

  const queueStatus =
    queue?.queueStatus || 'scheduled'

  const isActive =
    queueStatus === 'active'

  const doctorAvailable =
    queue?.doctorAvailable === true

  const isConsistent =
    queue?.queueConsistent === true

  const isStale =
    lastSynced === null ||
    now - lastSynced > STALE_LIMIT

  const appointments =
    Array.isArray(queue?.appointments)

      ? queue.appointments

      : []

  const hourlySlots =
    Array.isArray(queue?.hourlySlots)

      ? queue.hourlySlots

      : []

  const selectedDoctor =
    doctors?.find(
      doctor => doctor._id === docId
    )


  // ==========================================
  // CURRENT APPOINTMENTS AND HISTORY
  // ==========================================

  const currentAppointments =
    appointments.filter(
      item =>
        !HISTORY_STATUSES.includes(
          item.status
        )
    )

  const historyAppointments =
    appointments.filter(
      item =>
        HISTORY_STATUSES.includes(
          item.status
        )
    )

  const currentPatient =
    currentAppointments.find(
      item => item.status === 'consulting'
    )

  const isEligible = item => {
    return (
      isToday &&
      item.status === 'waiting' &&
      item.eligible === true &&
      item.payment === true
    )
  }

  const compareArrival = (a, b) => {

    return (
      new Date(a.checkedInAt).getTime() -

      new Date(b.checkedInAt).getTime() ||

      (a.tokenNumber ?? Number.MAX_SAFE_INTEGER) -

      (b.tokenNumber ?? Number.MAX_SAFE_INTEGER) ||

      String(a.appointmentId).localeCompare(
        String(b.appointmentId)
      )
    )
  }

  const eligiblePatients =
    currentAppointments
      .filter(isEligible)
      .sort(compareArrival)

  const nextPatient =
    eligiblePatients.find(
      item =>

        String(item.appointmentId) ===

        String(
          queue?.nextEligibleAppointmentId
        )
    ) || null

  const eligibleIds = new Set(
    eligiblePatients.map(
      item => String(item.appointmentId)
    )
  )


  // ==========================================
  // FCFS TABLE ORDER
  // ==========================================

  const getPriority = item => {

    if (item.status === 'consulting') {
      return 0
    }

    if (
      eligibleIds.has(
        String(item.appointmentId)
      )
    ) {
      return 1
    }

    if (item.status === 'waiting') {
      return 2
    }

    if (item.status === 'scheduled') {
      return 3
    }

    return 4
  }


  const sortedCurrentAppointments = [
    ...currentAppointments
  ].sort((a, b) => {

    const priority =
      getPriority(a) - getPriority(b)

    if (priority !== 0) {
      return priority
    }

    if (
      eligibleIds.has(
        String(a.appointmentId)
      ) &&

      eligibleIds.has(
        String(b.appointmentId)
      )
    ) {
      return compareArrival(a, b)
    }

    return (
      String(
        a.slotStartTime || a.slotTime
      ).localeCompare(
        String(
          b.slotStartTime || b.slotTime
        )
      ) ||

      String(a.appointmentId).localeCompare(
        String(b.appointmentId)
      )
    )
  })


  // ==========================================
  // SLOT, SEARCH AND STATUS FILTERS
  // ==========================================

  const displayedAppointments =
    activeTab === 'current'

      ? sortedCurrentAppointments

      : historyAppointments

  const visibleAppointments =
    displayedAppointments.filter(item => {

      const matchesStatus =
        filter === 'all' ||
        item.status === filter

      const matchesSlot =
        selectedSlot === 'all' ||

        item.slotStartTime === selectedSlot

      const text = [
        item.patientName,
        item.token,
        item.slotTime,
        item.bookedWindow
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      const matchesSearch =
        text.includes(
          search.trim().toLowerCase()
        )

      return (
        matchesStatus &&
        matchesSlot &&
        matchesSearch
      )
    })


  // ==========================================
  // PAYMENT STATISTICS
  // ==========================================

  const pendingPayments =
    currentAppointments.filter(
      item => item.payment !== true
    )

  const outstandingPayments =
    historyAppointments.filter(
      item =>
        item.status === 'completed' &&
        item.payment !== true
    )


  // ==========================================
  // OPERATION SAFETY
  // ==========================================

  const actionDisabled =
    Boolean(busy) ||

    Boolean(error) ||

    !queue ||

    isStale ||

    !isConsistent


  // ==========================================
  // EXECUTE ADMIN API ACTION
  // ==========================================

  const performAction = async (
    endpoint,
    payload = {},
    confirmation = ''
  ) => {

    if (
      actionDisabled ||
      actionLock.current ||
      !aToken ||
      !docId ||

      lastSynced === null ||

      Date.now() - lastSynced > STALE_LIMIT
    ) {
      return false
    }

    if (
      confirmation &&
      !window.confirm(confirmation)
    ) {
      return false
    }

    const currentSession =
      sessionKey

    actionLock.current = true

    setBusy(endpoint)

    // Cancel any existing polling request.

    requestVersion.current++

    requestRef.current?.controller.abort()

    requestRef.current = null

    try {

      const { data } = await axios.post(

        `${backendUrl}/api/queue/admin/${endpoint}`,

        {
          docId,
          slotDate,
          ...payload
        },

        {
          headers: {
            atoken: aToken
          },

          timeout: 20000
        }
      )

      if (!data.success) {
        throw new Error(
          data.message ||
          'Queue operation failed'
        )
      }

      if (
        mounted.current &&
        activeSession.current === currentSession
      ) {
        toast.success(data.message)

        // Always refresh from the backend
        // after the transaction commits.

        await fetchQueue(true, true)
      }

      return true

    } catch (err) {

      if (
        mounted.current &&
        activeSession.current === currentSession
      ) {
        toast.error(

          err.response?.data?.message ||

          err.message ||

          'Unable to perform queue operation'
        )

        // Reconcile with database after
        // failed or uncertain requests.

        await fetchQueue(true, true)
      }

      return false

    } finally {

      actionLock.current = false

      if (mounted.current) {
        setBusy('')

        if (
          pendingRefresh.current &&
          activeSession.current === currentSession
        ) {
          pendingRefresh.current = false

          void fetchQueue(true)
        }
      }
    }
  }


  // ==========================================
  // TOKEN ASSIGNMENT
  // ==========================================

  const assignToken = item => {

    void performAction(
      'assign-token',
      {
        appointmentId:
          item.appointmentId
      }
    )
  }


  // ==========================================
  // PATIENT CHECK-IN
  // ==========================================

  const checkIn = item => {

    void performAction(

      'check-in',

      {
        appointmentId:
          item.appointmentId
      },

      `Confirm that ${item.patientName} is physically present at the hospital?`
    )
  }


  // ==========================================
  // LATE CHECK-IN RESTORATION
  // ==========================================

  const lateCheckIn = async item => {

    const success =
      await performAction(

        'check-in',

        {
          appointmentId:
            item.appointmentId
        },

        `Confirm that ${item.patientName} has arrived? The patient will rejoin the FCFS queue based on the new check-in time.`
      )

    if (
      success &&
      mounted.current &&
      activeSession.current === sessionKey
    ) {
      setActiveTab('current')

      setFilter('all')
    }
  }


  // ==========================================
  // NO SHOW VALIDATION
  // ==========================================

  // Use server-provided eligibility.
  //
  // Do not calculate the old 15-minute
  // appointment-start rule in the frontend.

  const canMarkNoShow = item => {

    return (
      isToday &&

      isActive &&

      item.status === 'scheduled' &&

      !item.checkedInAt &&

      item.noShowEligible === true
    )
  }


  const markNoShow = item => {

    void performAction(

      'no-show',

      {
        appointmentId:
          item.appointmentId
      },

      `Confirm that ${item.patientName} has not arrived after the appointment window and grace period?`
    )
  }


  // ==========================================
  // CASH PAYMENT MANAGEMENT
  // ==========================================

  const canConfirmCash = item => {

    return Boolean(

      item &&

      item.paymentMethod === 'Cash' &&

      item.payment !== true &&

      [
        'scheduled',
        'waiting',
        'completed'
      ].includes(item.status) &&

      Number.isFinite(item.amount) &&

      item.amount >= 0
    )
  }


  const openCashModal = item => {

    if (
      actionDisabled ||
      !canConfirmCash(item)
    ) {
      return
    }

    setCashPatient(item)

    setCashAmount(
      String(item.amount)
    )

    setCashConfirmed(false)
  }


  const closeCashModal = () => {

    if (actionLock.current) return

    setCashPatient(null)

    setCashAmount('')

    setCashConfirmed(false)
  }


  const selectedCashAppointment =
    cashPatient

      ? appointments.find(
          item =>
            String(item.appointmentId) ===
            String(cashPatient.appointmentId)
        )

      : null


  const cashAmountValid =

    cashAmount.trim() !== '' &&

    Number.isFinite(Number(cashAmount)) &&

    Number(cashAmount) >= 0 &&

    Number(cashAmount) ===
      selectedCashAppointment?.amount


  const confirmCashPayment = async () => {

    if (
      actionDisabled ||

      !selectedCashAppointment ||

      !canConfirmCash(
        selectedCashAppointment
      ) ||

      !cashConfirmed ||

      !cashAmountValid
    ) {
      return
    }

    const success =
      await performAction(
        'confirm-cash-payment',
        {
          appointmentId:
            selectedCashAppointment.appointmentId,

          amountReceived:
            Number(cashAmount)
        }
      )

    if (
      success &&
      mounted.current
    ) {
      closeCashModal()
    }
  }


  // ==========================================
  // CONSULTATION CONFIRMATION
  // ==========================================

  const openConsultationModal = item => {

    if (
      !item ||

      actionDisabled ||

      !isToday ||

      !isActive ||

      !doctorAvailable ||

      currentPatient ||

      !isEligible(item) ||

      String(nextPatient?.appointmentId) !==

      String(item.appointmentId)
    ) {
      return
    }

    setConsultationPatient(item)

    setPatientConsent(false)

    setDoctorReady(false)
  }


  const closeConsultationModal = () => {

    if (actionLock.current) return

    setConsultationPatient(null)

    setPatientConsent(false)

    setDoctorReady(false)
  }


  const selectedConsultation =
    consultationPatient

      ? appointments.find(

          item =>

            String(item.appointmentId) ===

            String(
              consultationPatient.appointmentId
            )
        )

      : null


  const consultationStillEligible =
    Boolean(

      selectedConsultation &&

      isToday &&

      isActive &&

      doctorAvailable &&

      !currentPatient &&

      isEligible(selectedConsultation) &&

      String(nextPatient?.appointmentId) ===

      String(
        selectedConsultation.appointmentId
      )
    )


  const startConsultation = async () => {

    if (
      actionDisabled ||

      !consultationStillEligible ||

      !patientConsent ||

      !doctorReady
    ) {
      return
    }

    const success =
      await performAction(
        'start-consultation',
        {
          appointmentId:
            selectedConsultation.appointmentId,

          earlyConsent:
            patientConsent === true
        }
      )

    if (
      success &&
      mounted.current
    ) {
      closeConsultationModal()
    }
  }


  // ==========================================
  // COMPLETE CONSULTATION
  // ==========================================

  const completeConsultation = item => {

    void performAction(

      'complete-consultation',

      {
        appointmentId:
          item.appointmentId,

        callNext: false
      },

      `Confirm that ${item.patientName} has completed the consultation?`
    )
  }


  // ==========================================
  // TAB MANAGEMENT
  // ==========================================

  const changeTab = tab => {

    setActiveTab(tab)

    setFilter('all')

    setSearch('')
  }


  // ==========================================
  // CLINIC DELAY VALIDATION
  // ==========================================

  const validDelay =

    delay.trim() !== '' &&

    Number.isInteger(Number(delay)) &&

    Number(delay) >= 0 &&

    Number(delay) <= 720


  // ==========================================
  // MAIN USER INTERFACE
  // ==========================================
return (

  <section className="w-full min-w-0 space-y-4 bg-[#f5f9fa] p-3 sm:p-5">

    {/* PAGE HEADER */}

    <div className="flex flex-wrap items-center justify-between gap-3">

      <div className="flex items-center gap-3">

        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ddf3f6] text-[#087f91]">
          <Icon name="activity" className="h-6 w-6" />
        </div>

        <div>
          <h1 className="text-xl font-bold text-[#062c3b]">
            Live Queue
          </h1>

          <p className="text-xs text-slate-600">
            Manage consultations and patient flow
          </p>
        </div>

      </div>

      <div className="flex items-center gap-3">

        <span className={`flex items-center gap-1.5 text-xs font-medium ${
          error || isStale
            ? 'text-red-600'
            : socketConnected
              ? 'text-emerald-700'
              : 'text-[#087f91]'
        }`}>

          <span className={`h-2 w-2 rounded-full ${
            error || isStale
              ? 'bg-red-500'
              : socketConnected
                ? 'animate-pulse bg-emerald-500'
                : 'bg-[#087f91]'
          }`} />

          {loading
            ? 'Connecting'
            : error || isStale
              ? 'Sync unavailable'
              : socketConnected
                ? 'Live'
                : 'Auto refresh'}

        </span>

        <button
          type="button"
          disabled={loading || Boolean(busy) || !docId}
          onClick={() => fetchQueue(false, true)}
          className={secondaryButton}
          aria-label="Refresh queue"
        >
          <Icon
            name="refresh"
            className={`h-4 w-4 ${
              loading ? 'animate-spin' : ''
            }`}
          />
          Refresh
        </button>

      </div>

    </div>


    {/* DOCTOR AND DATE SELECTION */}

    <div className="grid gap-3 rounded-xl border border-[#dce8eb] bg-white p-3 sm:grid-cols-[1fr_220px]">

      <div className="flex min-w-0 items-center gap-3">

        {selectedDoctor?.image ? (

          <img
            src={selectedDoctor.image}
            alt={selectedDoctor.name}
            className="h-12 w-12 shrink-0 rounded-lg bg-[#edf8fa] object-cover object-top"
          />

        ) : (

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#edf8fa] text-[#087f91]">
            <Icon name="users" />
          </div>

        )}

        <div className="min-w-0 flex-1">

          <label
            htmlFor="queue-doctor"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Select Doctor
          </label>

          <select
            id="queue-doctor"
            value={docId}
            disabled={Boolean(busy)}
            onChange={e => {

              requestVersion.current++
              requestRef.current?.controller.abort()

              setQueue(null)
              setLastSynced(null)
              setDocId(e.target.value)

            }}
            className="w-full rounded-lg border border-[#dce8eb] bg-[#f8fbfc] px-3 py-2 text-sm text-[#062c3b] outline-none focus:border-[#087f91]"
          >

            <option value="">
              Select a doctor
            </option>

            {doctors?.map(doctor => (

              <option
                key={doctor._id}
                value={doctor._id}
              >
                {doctor.name} — {doctor.speciality}
              </option>

            ))}

          </select>

        </div>

      </div>


      <div>

        <label
          htmlFor="queue-date"
          className="mb-1 block text-xs font-medium text-slate-600"
        >
          Consultation Date
        </label>

        <input
          id="queue-date"
          type="date"
          value={slotDate}
          disabled={Boolean(busy)}
          onChange={e => {

            if (!e.target.value) return

            requestVersion.current++
            requestRef.current?.controller.abort()

            setQueue(null)
            setLastSynced(null)
            setSlotDate(e.target.value)

          }}
          className="w-full rounded-lg border border-[#dce8eb] bg-[#f8fbfc] px-3 py-2 text-sm text-[#062c3b] outline-none focus:border-[#087f91]"
        />

      </div>

    </div>


    {/* IMPORTANT WARNINGS */}

    {error && (

      <p
        role="alert"
        className="rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-700"
      >
        {error}. Administrative actions are disabled until synchronization is restored.
      </p>

    )}

    {queue && isStale && !error && (

      <p
        role="alert"
        className="rounded-lg bg-amber-50 p-3 text-xs text-amber-700"
      >
        Queue information is outdated. Please refresh.
      </p>

    )}

    {queue && !isConsistent && (

      <p
        role="alert"
        className="rounded-lg bg-red-50 p-3 text-xs text-red-700"
      >
        Queue verification required. Administrative actions are disabled.
      </p>

    )}


    {/* LOADING */}

    {loading && !queue && (

      <div className="rounded-xl border border-[#dce8eb] bg-white py-8 text-center">

        <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[#dce8eb] border-t-[#087f91]" />

        <p className="mt-3 text-xs text-slate-600">
          Loading queue...
        </p>

      </div>

    )}


    {!docId && !loading && (

      <p className="rounded-xl border border-[#dce8eb] bg-white p-5 text-center text-sm text-slate-600">
        Select a doctor to view the queue.
      </p>

    )}


    {queue && (

      <>

        {/* DAILY STATISTICS */}

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 2xl:grid-cols-6">

          <StatCard
            label="Outstanding"
            value={currentAppointments.length}
            icon="users"
          />

          <StatCard
            label="Eligible Waiting"
            value={eligiblePatients.length}
            icon="ticket"
          />

          <StatCard
            label="Consulting"
            value={currentPatient ? 1 : 0}
            icon="activity"
          />

          <StatCard
            label="Completed"
            value={queue.completedPatients}
            icon="check"
          />

          <StatCard
            label="Pending Payments"
            value={pendingPayments.length}
            icon="wallet"
          />

          <StatCard
            label="Outstanding Fees"
            value={outstandingPayments.length}
            icon="alert"
          />

        </div>


        {/* COMPACT CONSULTATION WINDOWS */}

        <div className="rounded-xl border border-[#dce8eb] bg-white p-3">

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">

            <div className="flex items-center gap-2">

              <Icon
                name="calendar"
                className="h-4 w-4 text-[#087f91]"
              />

              <h2 className="text-sm font-bold text-[#062c3b]">
                Consultation Windows
              </h2>

            </div>

            <button
              type="button"
              onClick={() => setSelectedSlot('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                selectedSlot === 'all'
                  ? 'bg-[#ddf3f6] text-[#087f91]'
                  : 'text-[#087f91] hover:bg-[#edf8fa]'
              }`}
            >
              All Windows
            </button>

          </div>

          {hourlySlots.length > 0 ? (

            <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">

              {hourlySlots.map(slot => (

                <HourlySlotCard
                  key={slot.slotTime}
                  slot={slot}
                  selected={selectedSlot === slot.slotTime}
                  onSelect={() => {

                    setSelectedSlot(
                      selectedSlot === slot.slotTime
                        ? 'all'
                        : slot.slotTime
                    )

                  }}
                />

              ))}

            </div>

          ) : (

            <p className="py-4 text-center text-xs text-slate-600">
              Hourly statistics unavailable.
            </p>

          )}

          <p className="mt-2 text-[11px] text-slate-600">
            Outstanding patients per window. Select a window to filter the patient list.
          </p>

        </div>


        {/* CURRENT AND NEXT PATIENT */}

        <div className="grid gap-3 lg:grid-cols-2">

          {/* CURRENT CONSULTATION */}

          <div className="rounded-xl border border-[#dce8eb] bg-white p-3">

            <div className="flex items-center justify-between gap-2">

              <div className="flex items-center gap-2">

                <Icon
                  name="activity"
                  className="h-4 w-4 text-[#087f91]"
                />

                <h3 className="text-sm font-semibold text-[#062c3b]">
                  Now Consulting
                </h3>

              </div>

              {currentPatient && (
                <Status status="consulting" />
              )}

            </div>

            {currentPatient ? (

              <>

                <div className="mt-3 flex items-center gap-3">

                  <div className="rounded-lg bg-[#edf8fa] px-3 py-2 text-lg font-bold text-[#087f91]">
                    {currentPatient.token || '—'}
                  </div>

                  <div className="min-w-0 flex-1">

                    <p className="break-words text-sm font-semibold text-[#062c3b]">
                      {currentPatient.patientName}
                    </p>

                    <p className="mt-1 text-xs text-slate-600">
                      Elapsed: {
                        getElapsedTime(
                          currentPatient.consultationStartedAt,
                          now
                        )
                      }
                    </p>

                  </div>

                </div>

                {isToday && (

                  <button
                    type="button"
                    disabled={actionDisabled}
                    onClick={() =>
                      completeConsultation(currentPatient)
                    }
                    className={`${primaryButton} mt-3 w-full`}
                  >
                    <Icon
                      name="check"
                      className="h-4 w-4"
                    />
                    Complete Consultation
                  </button>

                )}

              </>

            ) : (

              <div className="py-5 text-center">

                <Icon
                  name="activity"
                  className="mx-auto h-7 w-7 text-[#94b8bf]"
                />

                <p className="mt-2 text-xs text-slate-600">
                  No active consultation
                </p>

              </div>

            )}

          </div>


          {/* NEXT ELIGIBLE PATIENT */}

          <div className="rounded-xl border border-[#cce5e9] bg-[#edf8fa] p-3">

            <div className="flex items-center gap-2">

              <Icon
                name="ticket"
                className="h-4 w-4 text-[#087f91]"
              />

              <h3 className="text-sm font-semibold text-[#062c3b]">
                Next Eligible Patient
              </h3>

            </div>

            {isToday &&
              isActive &&
              nextPatient &&
              !error &&
              !isStale &&
              isConsistent ? (

              <>

                <div className="mt-3 flex items-center gap-3">

                  <div className="rounded-lg border border-[#cce5e9] bg-white px-3 py-2 text-lg font-bold text-[#087f91]">
                    {nextPatient.token}
                  </div>

                  <div className="min-w-0 flex-1">

                    <p className="break-words text-sm font-semibold text-[#062c3b]">
                      {nextPatient.patientName}
                    </p>

                    <p className="mt-1 text-xs text-slate-600">
                      Arrived: {formatTime(nextPatient.checkedInAt)}
                    </p>

                    <p className="mt-1 text-xs font-medium text-emerald-700">
                      Payment verified
                    </p>

                  </div>

                </div>

                {nextPatient.requiresEarlyConsent && (

                  <p className="mt-2 text-xs text-amber-700">
                    Early consultation consent required.
                  </p>

                )}

                <button
                  type="button"
                  disabled={
                    actionDisabled ||
                    Boolean(currentPatient) ||
                    !doctorAvailable
                  }
                  onClick={() =>
                    openConsultationModal(nextPatient)
                  }
                  className={`${primaryButton} mt-3 w-full`}
                >
                  <Icon
                    name="play"
                    className="h-4 w-4"
                  />

                  {currentPatient
                    ? 'Consultation in progress'
                    : 'Call Next Patient'}

                </button>

              </>

            ) : (

              <div className="py-5 text-center">

                <Icon
                  name="ticket"
                  className="mx-auto h-7 w-7 text-[#94b8bf]"
                />

                <p className="mt-2 text-xs text-slate-600">

                  {!isToday
                    ? 'Available on consultation day'
                    : error || isStale || !isConsistent
                      ? 'Queue verification required'
                      : !isActive
                        ? 'Queue is not active'
                        : 'No eligible patients'}

                </p>

              </div>

            )}

          </div>

        </div>


        {/* QUEUE CONTROLS */}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce8eb] bg-white p-3">

          <div className="flex flex-wrap items-center gap-2">

            <Icon
              name="activity"
              className="h-4 w-4 text-[#087f91]"
            />

            <span className="text-sm font-medium text-[#062c3b]">
              Queue Status
            </span>

            <Status status={queueStatus} />

          </div>


          {isToday && (

            <div className="flex flex-wrap items-center gap-2">

              {queueStatus === 'scheduled' && (

                <button
                  type="button"
                  disabled={
                    actionDisabled ||
                    !doctorAvailable
                  }
                  onClick={() =>
                    performAction('start-queue')
                  }
                  className={primaryButton}
                >
                  <Icon
                    name="play"
                    className="h-4 w-4"
                  />
                  Start Queue
                </button>

              )}

              {['active', 'paused'].includes(queueStatus) && (

                <button
                  type="button"
                  disabled={
                    actionDisabled ||
                    (!isActive && !doctorAvailable)
                  }
                  onClick={() =>
                    performAction('update-status', {
                      status: isActive
                        ? 'paused'
                        : 'active'
                    })
                  }
                  className={secondaryButton}
                >
                  <Icon
                    name={isActive ? 'pause' : 'play'}
                    className="h-4 w-4"
                  />

                  {isActive
                    ? 'Pause Queue'
                    : 'Resume Queue'}

                </button>

              )}

            </div>

          )}

        </div>


        {!doctorAvailable && (

          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
            Doctor unavailable. New consultations cannot begin.
          </p>

        )}


        {/* COLLAPSIBLE CLINIC SETTINGS */}

        {isToday &&
          ['active', 'paused'].includes(queueStatus) && (

          <details className="rounded-xl border border-[#dce8eb] bg-white p-3">

            <summary className="cursor-pointer text-xs font-semibold text-[#087f91]">

              Clinic Settings · Delay: {queue.delayMinutes ?? 0} min

            </summary>

            <div className="mt-3 flex flex-wrap items-center gap-2">

              <label
                htmlFor="clinic-delay"
                className="text-xs text-slate-600"
              >
                Clinic delay (minutes)
              </label>

              <input
                id="clinic-delay"
                type="number"
                min="0"
                max="720"
                step="1"
                value={delay}
                disabled={Boolean(busy)}
                onChange={e =>
                  setDelay(e.target.value)
                }
                className="w-24 rounded-lg border border-[#dce8eb] px-3 py-2 text-sm outline-none focus:border-[#087f91]"
              />

              <button
                type="button"
                disabled={
                  actionDisabled ||
                  !validDelay
                }
                onClick={() =>
                  performAction('update-delay', {
                    delayMinutes: Number(delay)
                  })
                }
                className={primaryButton}
              >
                Update Delay
              </button>

            </div>

            <p className="mt-2 text-xs text-slate-600">
              Delay adjusts the No Show grace period.
            </p>

          </details>

        )}


        {/* PATIENT MANAGEMENT TABLE */}

        <div className="overflow-hidden rounded-xl border border-[#dce8eb] bg-white">

          <div className="space-y-3 border-b border-[#dce8eb] p-3">

            <div className="flex flex-wrap items-center justify-between gap-2">

              <h2 className="text-base font-bold text-[#062c3b]">
                Patient Management
              </h2>

              <span className="rounded-md bg-[#edf8fa] px-2 py-1 text-xs font-medium text-[#087f91]">
                {visibleAppointments.length} records
              </span>

            </div>


            {/* CURRENT AND HISTORY TABS */}

            <div className="flex flex-wrap items-center gap-2">

              {[

                {
                  value: 'current',
                  label: 'Current',
                  count: currentAppointments.length
                },

                {
                  value: 'history',
                  label: 'History',
                  count: historyAppointments.length
                }

              ].map(tab => (

                <button
                  key={tab.value}
                  type="button"
                  aria-pressed={activeTab === tab.value}
                  onClick={() =>
                    changeTab(tab.value)
                  }
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    activeTab === tab.value
                      ? 'bg-[#087f91] text-white'
                      : 'bg-[#f2f7f8] text-slate-600 hover:bg-[#ddf3f6]'
                  }`}
                >
                  {tab.label} ({tab.count})
                </button>

              ))}

            </div>


            {/* SEARCH AND FILTERS */}

            <div className="flex flex-wrap items-center gap-2">

              <div className="flex min-w-[180px] flex-1 items-center gap-2 rounded-lg border border-[#dce8eb] px-3">

                <Icon
                  name="search"
                  className="h-4 w-4 text-[#087f91]"
                />

                <input
                  aria-label="Search patients"
                  placeholder="Search patient or token..."
                  value={search}
                  onChange={e =>
                    setSearch(e.target.value)
                  }
                  className="w-full bg-transparent py-2.5 text-xs outline-none"
                />

              </div>

              <select
                aria-label="Filter consultation window"
                value={selectedSlot}
                onChange={e =>
                  setSelectedSlot(e.target.value)
                }
                className="rounded-lg border border-[#dce8eb] bg-white px-3 py-2 text-xs outline-none focus:border-[#087f91]"
              >

                <option value="all">
                  All Windows
                </option>

                {hourlySlots.map(slot => (

                  <option
                    key={slot.slotTime}
                    value={slot.slotTime}
                  >
                    {slot.displayRange}
                  </option>

                ))}

              </select>


              <select
                aria-label="Filter appointment status"
                value={filter}
                onChange={e =>
                  setFilter(e.target.value)
                }
                className="rounded-lg border border-[#dce8eb] bg-white px-3 py-2 text-xs outline-none focus:border-[#087f91]"
              >

                <option value="all">
                  All Status
                </option>

                {activeTab === 'current' ? (

                  <>
                    <option value="scheduled">
                      Scheduled
                    </option>

                    <option value="waiting">
                      Waiting
                    </option>

                    <option value="consulting">
                      Consulting
                    </option>
                  </>

                ) : (

                  <>
                    <option value="completed">
                      Completed
                    </option>

                    <option value="cancelled">
                      Cancelled
                    </option>

                    <option value="no_show">
                      No Show
                    </option>
                  </>

                )}

              </select>

            </div>

          </div>


          {/* TABLE */}

          <div className="overflow-x-auto">

            <table className="w-full min-w-[720px] text-left">

              <thead className="bg-[#f3f8fa] text-xs text-slate-600">

                <tr>

                  {[
                    'Token',
                    'Patient',
                    'Window',
                    'Payment',
                    'Status',
                    'Actions'
                  ].map(label => (

                    <th
                      key={label}
                      scope="col"
                      className="px-3 py-3 font-semibold"
                    >
                      {label}
                    </th>

                  ))}

                </tr>

              </thead>


              <tbody className="divide-y divide-[#edf3f5]">

                {visibleAppointments.map(item => {

                  const isNext =
                    String(nextPatient?.appointmentId) ===
                    String(item.appointmentId)

                  const actions = []

                  // Confirm cash payment.

                  if (canConfirmCash(item)) {

                    actions.push({
                      label: item.status === 'completed'
                        ? 'Collect Outstanding Cash'
                        : 'Confirm Cash Payment',
                      icon: 'wallet',
                      handler: () => openCashModal(item)
                    })

                  }


                  if (activeTab === 'current') {

                    // Assign token.

                    if (
                      !item.token &&
                      item.status === 'scheduled' &&
                      slotDate >= getToday() &&
                      queueStatus !== 'completed'
                    ) {

                      actions.push({
                        label: 'Assign Token',
                        icon: 'ticket',
                        handler: () => assignToken(item)
                      })

                    }


                    // Patient arrival.

                    if (
                      isToday &&
                      item.token &&
                      item.status === 'scheduled' &&
                      queueStatus !== 'completed'
                    ) {

                      actions.push({
                        label: 'Check In',
                        icon: 'check',
                        handler: () => checkIn(item)
                      })

                    }


                    // FCFS consultation start.

                    if (
                      isToday &&
                      isActive &&
                      !currentPatient &&
                      isEligible(item) &&
                      isNext
                    ) {

                      actions.push({
                        label: 'Start Consultation',
                        icon: 'play',
                        disabled: !doctorAvailable,
                        handler: () =>
                          openConsultationModal(item)
                      })

                    }


                    // Consultation completion.

                    if (
                      isToday &&
                      item.status === 'consulting'
                    ) {

                      actions.push({
                        label: 'Complete Consultation',
                        icon: 'check',
                        handler: () =>
                          completeConsultation(item)
                      })

                    }


                    // Backend-controlled No Show.

                    if (canMarkNoShow(item)) {

                      actions.push({
                        label: 'Mark No Show',
                        icon: 'alert',
                        danger: true,
                        handler: () => markNoShow(item)
                      })

                    }

                  }


                  // Late check-in restoration.

                  if (
                    activeTab === 'history' &&
                    item.status === 'no_show' &&
                    isToday &&
                    queueStatus !== 'completed'
                  ) {

                    actions.push({
                      label: 'Late Check-In',
                      icon: 'refresh',
                      handler: () => lateCheckIn(item)
                    })

                  }


                  return (

                    <tr
                      key={item.appointmentId}
                      className={`align-top transition hover:bg-[#f7fbfc] ${
                        item.status === 'consulting'
                          ? 'bg-cyan-50/50'
                          : isNext &&
                            isActive &&
                            !isStale &&
                            !error &&
                            isConsistent
                            ? 'bg-emerald-50/30'
                            : ''
                      }`}
                    >

                      {/* TOKEN */}

                      <td className="px-3 py-3">

                        <span className="inline-flex rounded-md bg-[#eaf6f8] px-2 py-1 text-xs font-bold text-[#087f91]">
                          {item.token || 'Unassigned'}
                        </span>

                        {isNext &&
                          isActive &&
                          !error &&
                          !isStale &&
                          isConsistent && (

                          <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                            Next Patient
                          </p>

                        )}

                      </td>


                      {/* PATIENT */}

                      <td className="px-3 py-3">

                        <p className="text-sm font-semibold text-[#062c3b]">
                          {item.patientName}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-600">

                          {item.checkedInAt
                            ? `Arrived: ${formatTime(item.checkedInAt)}`
                            : item.status === 'scheduled'
                              ? 'Not arrived'
                              : ''}

                        </p>

                        {item.lateCheckIn && (

                          <p className="mt-1 text-[11px] text-amber-700">
                            Late arrival
                          </p>

                        )}

                        {item.restoredFromNoShow && (

                          <p className="mt-1 text-[11px] text-[#087f91]">
                            Restored
                          </p>

                        )}

                      </td>


                      {/* BOOKED WINDOW */}

                      <td className="px-3 py-3">

                        <p className="whitespace-nowrap text-xs font-medium text-slate-700">
                          {item.bookedWindow || item.slotTime}
                        </p>

                        {item.requiresEarlyConsent && (

                          <p className="mt-1 text-[11px] text-amber-700">
                            Consent required
                          </p>

                        )}

                        {item.earlyConsultation &&
                          item.earlyConsent && (

                          <p className="mt-1 text-[11px] text-emerald-700">
                            Early consent recorded
                          </p>

                        )}

                      </td>


                      {/* PAYMENT */}

                      <td className="px-3 py-3">

                        <p className="text-sm font-bold text-[#062c3b]">
                          {formatAmount(item.amount)}
                        </p>

                        <p className={`mt-1 text-[11px] font-medium ${
                          item.payment === true
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}>

                          {item.payment === true
                            ? 'Paid'
                            : 'Pending'}

                          {' · '}

                          {item.paymentMethod || 'Unknown'}

                        </p>

                        {item.cashPaymentConfirmedAt &&
                          item.paymentMethod === 'Cash' &&
                          item.payment === true && (

                          <p className="mt-1 text-[10px] text-slate-600">
                            Received: {
                              formatTime(item.cashPaymentConfirmedAt)
                            }
                          </p>

                        )}

                      </td>


                      {/* STATUS */}

                      <td className="px-3 py-3">

                        <Status status={item.status} />

                        {item.status === 'consulting' && (

                          <p className="mt-1 text-xs font-semibold text-[#087f91]">

                            {getElapsedTime(
                              item.consultationStartedAt,
                              now
                            )}

                          </p>

                        )}

                        {item.status === 'waiting' &&
                          item.eligible !== true && (

                          <div className="mt-1 max-w-[180px] space-y-1">

                            {(item.eligibilityReasons?.length
                              ? item.eligibilityReasons
                              : ['Eligibility verification required']
                            ).map((reason, index) => (

                              <p
                                key={`${reason}-${index}`}
                                className="text-[11px] text-amber-700"
                              >
                                {reason}
                              </p>

                            ))}

                          </div>

                        )}

                        {item.status === 'waiting' &&
                          isEligible(item) &&
                          !isActive && (

                          <p className="mt-1 text-[11px] text-slate-600">
                            Queue not active
                          </p>

                        )}

                        {item.status === 'waiting' &&
                          isEligible(item) &&
                          isActive &&
                          (currentPatient || !isNext) && (

                          <p className="mt-1 text-[11px] text-[#087f91]">
                            Waiting for turn
                          </p>

                        )}

                      </td>


                      {/* CONTEXT-BASED ACTION MENU */}

                      <td className="px-3 py-3">

                        {actions.length > 0 ||
                          HISTORY_STATUSES.includes(item.status) ? (

                          <details className="min-w-[90px]">

                            <summary
                              aria-label={`Actions and details for ${item.patientName}`}
                              className="cursor-pointer list-none rounded-lg border border-[#dce8eb] bg-white px-3 py-1.5 text-center text-sm font-bold tracking-widest text-[#087f91] hover:bg-[#edf8fa]"
                            >
                              •••
                            </summary>

                            <div className="mt-2 min-w-[175px] space-y-1 rounded-lg border border-[#dce8eb] bg-white p-1.5">

                              {actions.map(action => (

                                <button
                                  key={action.label}
                                  type="button"
                                  disabled={
                                    actionDisabled ||
                                    action.disabled
                                  }
                                  onClick={e => {

                                    e.currentTarget
                                      .closest('details')
                                      ?.removeAttribute('open')

                                    action.handler()

                                  }}
                                  className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                    action.danger
                                      ? 'text-red-600 hover:bg-red-50'
                                      : 'text-[#087f91] hover:bg-[#edf8fa]'
                                  }`}
                                >

                                  <Icon
                                    name={action.icon}
                                    className="h-4 w-4 shrink-0"
                                  />

                                  {action.label}

                                </button>

                              ))}


                              {item.status === 'completed' && (

                                <div className="space-y-1 p-2 text-[11px] text-slate-600">

                                  <p>
                                    Duration: {
                                      formatDuration(
                                        item.consultationDuration
                                      )
                                    }
                                  </p>

                                  <p>
                                    Finished: {
                                      formatTime(
                                        item.consultationCompletedAt
                                      )
                                    }
                                  </p>

                                  {item.payment !== true && (

                                    <p className="font-medium text-amber-700">
                                      Outstanding: {
                                        formatAmount(item.amount)
                                      }
                                    </p>

                                  )}

                                  {item.payment !== true &&
                                    item.paymentMethod === 'Online' && (

                                    <p>
                                      Requires verified online payment.
                                    </p>

                                  )}

                                </div>

                              )}


                              {item.status === 'no_show' &&
                                item.noShowAt && (

                                <p className="p-2 text-[11px] text-slate-600">
                                  Marked absent: {
                                    formatTime(item.noShowAt)
                                  }
                                </p>

                              )}


                              {item.status === 'cancelled' && (

                                <p className="p-2 text-[11px] text-red-600">
                                  Appointment cancelled
                                </p>

                              )}

                            </div>

                          </details>

                        ) : (

                          <span className="text-xs text-slate-400">
                            —
                          </span>

                        )}


                        {item.status === 'scheduled' &&
                          isToday &&
                          !item.checkedInAt &&
                          !canMarkNoShow(item) &&
                          item.noShowEligibleAt && (

                          <p className="mt-2 text-[10px] text-slate-600">
                            No Show after {
                              formatTime(item.noShowEligibleAt)
                            }
                          </p>

                        )}

                      </td>

                    </tr>

                  )

                })}

              </tbody>

            </table>


            {/* EMPTY STATE */}

            {!visibleAppointments.length && (

              <div className="py-8 text-center">

                <Icon
                  name="users"
                  className="mx-auto h-7 w-7 text-[#94b8bf]"
                />

                <p className="mt-2 text-sm font-medium text-[#062c3b]">
                  No matching patients
                </p>

                <button
                  type="button"
                  onClick={() => {

                    setSearch('')
                    setFilter('all')
                    setSelectedSlot('all')

                  }}
                  className="mt-2 text-xs font-medium text-[#087f91] hover:underline"
                >
                  Clear Filters
                </button>

              </div>

            )}

          </div>

        </div>


        {/* LAST SYNCHRONIZATION */}

        <p className="text-right text-[11px] text-slate-600">
          Last updated: {formatTime(lastSynced)} IST
        </p>

      </>

    )}
 

      {/* ======================================
          CASH PAYMENT CONFIRMATION MODAL
      ====================================== */}

      {cashPatient && (

        <Modal
          title="Confirm Cash Payment"
          onClose={closeCashModal}
          busy={Boolean(busy)}
        >

          <p className="mt-3 text-sm leading-6 text-[#6c8188]">
            Confirm payment only after receiving the complete appointment fee.
          </p>


          <div className="mt-5 space-y-3 rounded-2xl border border-[#dceff2] bg-[#f7fcfd] p-4">

            <div className="flex justify-between gap-3 text-sm">

              <span className="text-[#6c8188]">
                Patient
              </span>

              <span className="font-semibold text-[#082b3a]">
                {cashPatient.patientName}
              </span>

            </div>

            <div className="flex justify-between gap-3 text-sm">

              <span className="text-[#6c8188]">
                Token
              </span>

              <span className="font-semibold text-[#087f91]">
                {cashPatient.token || 'Unassigned'}
              </span>

            </div>

            <div className="flex justify-between gap-3 border-t border-[#dceff2] pt-3">

              <span className="text-sm text-[#526c76]">
                Appointment Fee
              </span>

              <span className="text-xl font-bold text-[#082b3a]">
                {formatAmount(
                  selectedCashAppointment?.amount
                )}
              </span>

            </div>

          </div>


          <label
            htmlFor="cash-received"
            className="mt-5 block text-xs font-semibold text-[#526c76]"
          >
            Cash Amount Received (₹)
          </label>

          <input
            id="cash-received"
            type="number"
            min="0"
            step="0.01"
            value={cashAmount}
            disabled={Boolean(busy)}
            onChange={e => {

              setCashAmount(
                e.target.value
              )

              setCashConfirmed(false)
            }}
            className="mt-2 w-full rounded-xl border border-[#dceff2] p-3 text-sm outline-none focus:border-[#087f91]"
          />


          {!cashAmountValid && (

            <p className="mt-2 text-xs font-medium text-red-600">
              The received amount must match the full appointment fee.
            </p>

          )}


          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-3">

            <input
              type="checkbox"
              checked={cashConfirmed}
              disabled={Boolean(busy)}
              onChange={e =>
                setCashConfirmed(
                  e.target.checked
                )
              }
              className="mt-1 h-4 w-4 accent-[#087f91]"
            />

            <span className="text-xs leading-5 text-emerald-800">
              I confirm that the hospital has received the complete cash payment for this appointment.
            </span>

          </label>


          {!canConfirmCash(
            selectedCashAppointment
          ) && (

            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
              Appointment information has changed or payment is already confirmed.
              Close this window and review the latest queue.
            </p>

          )}


          {actionDisabled && !busy && (
            <p className="mt-3 text-xs text-red-600">
              Refresh queue information before confirming payment.
            </p>
          )}


          <div className="mt-5 flex gap-3">

            <button
              type="button"
              onClick={closeCashModal}
              disabled={Boolean(busy)}
              className={`${secondaryButton} flex-1`}
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={

                actionDisabled ||

                !cashConfirmed ||

                !cashAmountValid ||

                !canConfirmCash(
                  selectedCashAppointment
                )
              }
              onClick={confirmCashPayment}
              className={`${cashButton} flex-1`}
            >

              {busy === 'confirm-cash-payment'

                ? 'Confirming...'

                : 'Confirm Payment'}

            </button>

          </div>

        </Modal>

      )}


      {/* ======================================
          CONSULTATION CONSENT MODAL
      ====================================== */}

      {consultationPatient && (

        <Modal

          title={

            selectedConsultation?.requiresEarlyConsent

              ? 'Early Consultation Consent'

              : 'Confirm Consultation'
          }

          onClose={closeConsultationModal}

          busy={Boolean(busy)}
        >

          <p className="mt-3 text-sm leading-6 text-[#6c8188]">
            Verify the patient's presence and doctor readiness before beginning.
          </p>


          <div className="mt-5 rounded-2xl border border-[#dceff2] bg-[#f7fcfd] p-4">

            <div className="flex items-center justify-between gap-3">

              <span className="rounded-lg bg-[#e8f8fa] px-3 py-2 text-sm font-bold text-[#087f91]">
                {consultationPatient.token}
              </span>

              <span className={`text-xs font-semibold ${

                selectedConsultation?.payment === true

                  ? 'text-emerald-600'

                  : 'text-red-600'
              }`}>

                {selectedConsultation?.payment === true

                  ? 'Payment Verified'

                  : 'Payment Not Verified'}

              </span>

            </div>

            <h3 className="mt-4 font-bold text-[#082b3a]">
              {consultationPatient.patientName}
            </h3>

            <p className="mt-2 text-xs text-[#6c8188]">
              Appointment Window
            </p>

            <p className="mt-1 text-sm font-semibold text-[#082b3a]">
              {consultationPatient.bookedWindow ||
                consultationPatient.slotTime}
            </p>

            <p className="mt-3 text-xs text-[#6c8188]">
              Actual Check-In
            </p>

            <p className="mt-1 text-sm font-semibold text-[#082b3a]">
              {formatTime(
                selectedConsultation?.checkedInAt
              )}
            </p>

          </div>


          {selectedConsultation?.requiresEarlyConsent && (

            <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              The selected appointment window has not started.
              The patient must explicitly agree to begin consultation early.
            </div>

          )}


          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[#dceff2] p-3">

            <input
              type="checkbox"
              checked={patientConsent}
              disabled={Boolean(busy)}
              onChange={e =>
                setPatientConsent(
                  e.target.checked
                )
              }
              className="mt-1 h-4 w-4 accent-[#087f91]"
            />

            <span className="text-xs leading-5 text-[#526c76]">
              I confirm that the patient is present and agrees to start consultation now,
              including before the booked window if applicable.
            </span>

          </label>


          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-[#dceff2] p-3">

            <input
              type="checkbox"
              checked={doctorReady}
              disabled={Boolean(busy)}
              onChange={e =>
                setDoctorReady(
                  e.target.checked
                )
              }
              className="mt-1 h-4 w-4 accent-[#087f91]"
            />

            <span className="text-xs leading-5 text-[#526c76]">
              I confirm that the doctor is ready and consultation is beginning.
            </span>

          </label>


          {!consultationStillEligible && (

            <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-600">
              The selected patient is no longer eligible to start.
              Review the latest queue before continuing.
            </div>

          )}


          {actionDisabled && !busy && (

            <p className="mt-3 text-xs text-red-600">
              Refresh queue information before beginning consultation.
            </p>

          )}


          <div className="mt-5 flex gap-3">

            <button
              type="button"
              onClick={closeConsultationModal}
              disabled={Boolean(busy)}
              className={`${secondaryButton} flex-1`}
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={startConsultation}
              disabled={

                actionDisabled ||

                !patientConsent ||

                !doctorReady ||

                !consultationStillEligible
              }
              className={`${primaryButton} flex-1`}
            >

              {busy === 'start-consultation'

                ? 'Starting...'

                : 'Start Consultation'}

            </button>

          </div>

        </Modal>

      )}

    </section>

  )
}

export default LiveQueue