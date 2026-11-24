import {
  useContext,
  useEffect,
  useRef,
  useState
} from 'react'

import axios from 'axios'
import { io } from 'socket.io-client'
import { DoctorContext } from '../../context/DoctorContext'


// ==========================================
// CONFIGURATION
// ==========================================

const REFRESH_INTERVAL = 5000
const STALE_LIMIT = 20000

const HISTORY_STATUSES = [
  'completed',
  'cancelled',
  'no_show'
]

const getToday = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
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
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
}

const getElapsedTime = (startedAt, now) => {
  if (!startedAt) return '—'

  const timestamp = new Date(startedAt).getTime()

  if (
    !Number.isFinite(timestamp) ||
    timestamp > now
  ) {
    return '—'
  }

  const seconds = Math.floor(
    (now - timestamp) / 1000
  )

  return `${String(
    Math.floor(seconds / 60)
  ).padStart(2, '0')}:${String(
    seconds % 60
  ).padStart(2, '0')}`
}

const formatDuration = duration => {
  if (
    !Number.isFinite(duration) ||
    duration < 0
  ) {
    return '—'
  }

  const seconds = Math.round(duration * 60)

  return `${Math.floor(seconds / 60)} min ${seconds % 60} sec`
}


// ==========================================
// STATUS CONFIGURATION
// ==========================================

const statusConfig = {
  scheduled: {
    label: 'Scheduled',
    style: 'bg-slate-100 text-slate-600'
  },

  waiting: {
    label: 'Waiting',
    style: 'bg-amber-50 text-amber-700'
  },

  consulting: {
    label: 'Consulting',
    style: 'bg-cyan-50 text-[#087f91]'
  },

  completed: {
    label: 'Completed',
    style: 'bg-emerald-50 text-emerald-700'
  },

  cancelled: {
    label: 'Cancelled',
    style: 'bg-red-50 text-red-600'
  },

  no_show: {
    label: 'No Show',
    style: 'bg-orange-50 text-orange-700'
  },

  active: {
    label: 'Active',
    style: 'bg-emerald-50 text-emerald-700'
  },

  paused: {
    label: 'Paused',
    style: 'bg-amber-50 text-amber-700'
  }
}

const Status = ({ status }) => {

  const config = statusConfig[status] || {
    label: 'Unknown',
    style: 'bg-slate-100 text-slate-600'
  }

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${config.style}`}
    >
      {config.label}
    </span>
  )
}


// ==========================================
// TRAFFIC CONFIGURATION
// ==========================================

const trafficConfig = {
  low: {
    label: 'Low Traffic',
    color: 'text-emerald-700',
    dot: 'bg-emerald-500'
  },

  moderate: {
    label: 'Moderate Traffic',
    color: 'text-amber-700',
    dot: 'bg-amber-500'
  },

  high: {
    label: 'High Traffic',
    color: 'text-red-600',
    dot: 'bg-red-500'
  },

  unknown: {
    label: 'Unavailable',
    color: 'text-slate-500',
    dot: 'bg-slate-400'
  }
}


// ==========================================
// STATISTIC CARD
// ==========================================

const StatCard = ({ label, value }) => (

  <div className="rounded-xl border border-[#dceff2] bg-white p-3 sm:p-4">

    <p className="text-xs text-[#6c8188]">
      {label}
    </p>

    <p className="mt-2 text-2xl font-bold text-[#082b3a]">
      {value ?? '—'}
    </p>

  </div>

)


// ==========================================
// HOURLY SLOT CARD
// ==========================================

const HourlySlot = ({
  slot,
  selected,
  onSelect
}) => {

  const traffic =
    trafficConfig[slot.traffic] ||
    trafficConfig.unknown

  const patientCount =
    Number.isSafeInteger(slot.patientCount) &&
    slot.patientCount >= 0
      ? slot.patientCount
      : null

  return (

    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`rounded-xl border p-3 text-left transition ${
        selected
          ? 'border-[#087f91] bg-[#edf9fb] ring-1 ring-[#087f91]'
          : 'border-[#dceff2] bg-white hover:border-[#087f91]'
      }`}
    >

      <p className="text-xs font-semibold text-[#082b3a]">
        {slot.displayRange || slot.slotTime}
      </p>

      <p className="mt-2 text-xl font-bold text-[#082b3a]">
        {patientCount ?? '—'}

        <span className="ml-1 text-xs font-medium text-[#6c8188]">
          {patientCount === 1 ? 'patient' : 'patients'}
        </span>
      </p>

      <p className={`mt-2 flex items-center gap-1.5 text-[11px] font-medium ${traffic.color}`}>

        <span
          className={`h-2 w-2 rounded-full ${traffic.dot}`}
        />

        {traffic.label}

      </p>

      {slot.windowStatus === 'current' && (
        <p className="mt-2 text-[10px] font-semibold text-[#087f91]">
          Current Window
        </p>
      )}

    </button>

  )
}


// ==========================================
// MAIN DOCTOR COMPONENT
// ==========================================

const DoctorLiveQueue = () => {

  const {
    dToken,
    backendUrl
  } = useContext(DoctorContext)

  const apiUrl =
    backendUrl ||
    import.meta.env.VITE_BACKEND_URL


  // ========================================
  // STATE MANAGEMENT
  // ========================================

  const [slotDate, setSlotDate] =
    useState(getToday)

  const [snapshot, setSnapshot] =
    useState(null)

  const [loading, setLoading] =
    useState(true)

  const [errorState, setErrorState] =
    useState(null)

  const [connection, setConnection] =
    useState(null)

  const [now, setNow] =
    useState(Date.now())

  const [activeTab, setActiveTab] =
    useState('current')

  const [selectedSlot, setSelectedSlot] =
    useState('all')

  const [search, setSearch] =
    useState('')

  const [filter, setFilter] =
    useState('all')

  const refreshRef = useRef(null)

  const requestKey =
    `${apiUrl}|${dToken}|${slotDate}`

  const queue =
    snapshot?.key === requestKey
      ? snapshot.data
      : null

  const lastSynced =
    snapshot?.key === requestKey
      ? snapshot.syncedAt
      : null

  const error =
    errorState?.key === requestKey
      ? errorState.message
      : ''

  const connected =
    connection?.key === requestKey &&
    connection.connected === true


  // ========================================
  // REAL-TIME SYNCHRONIZATION
  // ========================================

  useEffect(() => {

    setSnapshot(null)
    setErrorState(null)
    setConnection(null)
    setLoading(true)

    setSelectedSlot('all')
    setActiveTab('current')
    setFilter('all')
    setSearch('')

    if (!dToken || !apiUrl || !slotDate) {
      setLoading(false)
      refreshRef.current = null
      return
    }

    let disposed = false
    let inFlight = false
    let pendingRefresh = false

    let controller = null
    let refreshTimer = null
    let connectionVersion = 0
    let room = null


    // ======================================
    // SOCKET.IO CONNECTION
    // ======================================

    const socket = io(apiUrl, {
      transports: [
        'polling',
        'websocket'
      ],

      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 10000
    })


    // ======================================
    // FETCH AUTHENTICATED DOCTOR QUEUE
    // ======================================

    const fetchQueue = async () => {

      if (disposed) return

      if (inFlight) {
        pendingRefresh = true
        return
      }

      inFlight = true
      pendingRefresh = false

      controller = new AbortController()

      try {

        const { data } = await axios.get(
          `${apiUrl}/api/queue/doctor/${encodeURIComponent(slotDate)}`,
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
          data.success !== true ||
          !data.doctorId ||
          data.slotDate !== slotDate ||
          !Array.isArray(data.appointments) ||
          !Array.isArray(data.hourlySlots)
        ) {
          throw new Error(
            data.message ||
            'Unable to retrieve consultation queue'
          )
        }

        setSnapshot({
          key: requestKey,
          data,
          syncedAt: Date.now()
        })

        setErrorState(null)

        // Get doctor identity from authenticated API.

        const nextRoom = {
          docId: String(data.doctorId).toLowerCase(),
          slotDate: data.slotDate
        }

        const roomChanged =
          room?.docId !== nextRoom.docId ||
          room?.slotDate !== nextRoom.slotDate

        if (roomChanged) {

          if (room && socket.connected) {
            socket.emit(
              'queue:unsubscribe',
              room
            )
          }

          room = nextRoom

          if (socket.connected) {
            subscribe()
          }
        }

        if (
          !socket.connected &&
          !socket.active
        ) {
          socket.connect()
        }

      } catch (err) {

        if (
          disposed ||
          axios.isCancel(err)
        ) {
          return
        }

        // Remove private data on authorization failure.

        if (
          [401, 403, 404].includes(
            err.response?.status
          )
        ) {
          setSnapshot(null)

          connectionVersion++

          room = null

          socket.disconnect()

          setConnection({
            key: requestKey,
            connected: false
          })
        }

        setErrorState({
          key: requestKey,

          message:
            err.response?.data?.message ||
            err.message ||
            'Unable to refresh consultation queue'
        })

      } finally {

        inFlight = false
        controller = null

        if (!disposed) {

          setLoading(false)

          if (pendingRefresh) {
            pendingRefresh = false
            scheduleRefresh()
          }
        }
      }
    }


    // ======================================
    // COMBINE MULTIPLE LIVE EVENTS
    // ======================================

    function scheduleRefresh() {

      if (disposed) return

      if (inFlight) {
        pendingRefresh = true
        return
      }

      if (refreshTimer !== null) return

      refreshTimer = setTimeout(() => {

        refreshTimer = null

        void fetchQueue()

      }, 100)
    }


    // ======================================
    // SUBSCRIBE TO DOCTOR ROOM
    // ======================================

    function subscribe() {

      if (
        disposed ||
        !socket.connected ||
        !room
      ) {
        return
      }

      const version = ++connectionVersion

      socket.timeout(5000).emit(
        'queue:subscribe',

        { ...room },

        (err, response) => {

          if (
            disposed ||
            version !== connectionVersion ||
            !socket.connected
          ) {
            return
          }

          setConnection({
            key: requestKey,

            connected:
              !err &&
              response?.success === true
          })

          // Recover missed updates.

          scheduleRefresh()
        }
      )
    }


    // ======================================
    // SOCKET EVENT HANDLERS
    // ======================================

    const handleConnect = () => {
      subscribe()
    }

    const handleUpdate = event => {

      if (
        disposed ||
        !event ||
        !room
      ) {
        return
      }

      if (
        String(event.docId).toLowerCase() !==
          room.docId ||

        event.slotDate !== room.slotDate
      ) {
        return
      }

      // Fetch authoritative information.
      // Never manually change patient counts.

      scheduleRefresh()
    }

    const handleDisconnect = () => {

      connectionVersion++

      if (!disposed) {
        setConnection({
          key: requestKey,
          connected: false
        })
      }
    }

    socket.on('connect', handleConnect)

    socket.on('queue:updated', handleUpdate)

    socket.on('disconnect', handleDisconnect)

    socket.on('connect_error', handleDisconnect)


    // ======================================
    // INITIAL FETCH
    // ======================================

    refreshRef.current = scheduleRefresh

    void fetchQueue()


    // ======================================
    // FALLBACK POLLING
    // ======================================

    const interval = setInterval(() => {

      if (!document.hidden) {
        scheduleRefresh()
      }

    }, REFRESH_INTERVAL)

    const handleVisibility = () => {

      if (!document.hidden) {
        scheduleRefresh()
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


    // ======================================
    // CLEANUP
    // ======================================

    return () => {

      disposed = true

      connectionVersion++

      clearInterval(interval)

      clearTimeout(refreshTimer)

      controller?.abort()

      refreshRef.current = null

      document.removeEventListener(
        'visibilitychange',
        handleVisibility
      )

      window.removeEventListener(
        'online',
        handleVisibility
      )

      if (room && socket.connected) {
        socket.emit(
          'queue:unsubscribe',
          room
        )
      }

      socket.off('connect', handleConnect)

      socket.off('queue:updated', handleUpdate)

      socket.off('disconnect', handleDisconnect)

      socket.off('connect_error', handleDisconnect)

      socket.disconnect()
    }

  }, [
    dToken,
    apiUrl,
    slotDate,
    requestKey
  ])


  // ========================================
  // ACTUAL CONSULTATION TIMER
  // ========================================

  useEffect(() => {

    const interval = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(interval)

  }, [])


  // ========================================
  // QUEUE INFORMATION
  // ========================================

  const appointments =
    Array.isArray(queue?.appointments)
      ? queue.appointments
      : []

  const hourlySlots =
    Array.isArray(queue?.hourlySlots)
      ? queue.hourlySlots
      : []

  const isToday =
    slotDate === getToday()

  const queueStatus =
    queue?.queueStatus || 'scheduled'

  const doctorAvailable =
    queue?.doctorAvailable === true

  const isConsistent =
    queue?.queueConsistent === true

  const isStale =
    lastSynced === null ||
    now - lastSynced > STALE_LIMIT

  const dataReady =
    Boolean(queue) &&
    !error &&
    !isStale &&
    isConsistent

  const isLive =
    dataReady &&
    isToday &&
    doctorAvailable &&
    queue?.isLive === true &&
    queueStatus === 'active'


  // ========================================
  // APPOINTMENT GROUPING
  // ========================================

  const currentAppointments =
    appointments.filter(
      item => !HISTORY_STATUSES.includes(item.status)
    )

  const historyAppointments =
    appointments.filter(
      item => HISTORY_STATUSES.includes(item.status)
    )

  const currentPatient =
    isConsistent
      ? currentAppointments.find(
          item => item.status === 'consulting'
        )
      : null


  // ========================================
  // BACKEND-CONTROLLED ELIGIBILITY
  // ========================================

  const isEligible = item => (
    isToday &&
    item.status === 'waiting' &&
    item.eligible === true &&
    item.payment === true
  )

  const compareArrival = (a, b) => (

    new Date(a.checkedInAt).getTime() -

    new Date(b.checkedInAt).getTime() ||

    a.tokenNumber - b.tokenNumber ||

    String(a.appointmentId).localeCompare(
      String(b.appointmentId)
    )
  )

  const eligiblePatients =
    currentAppointments
      .filter(isEligible)
      .sort(compareArrival)

  // Backend decides the next eligible patient.

  const nextPatient =
    isLive
      ? eligiblePatients.find(
          item =>
            String(item.appointmentId) ===
            String(queue.nextEligibleAppointmentId)
        ) || null
      : null


  // ========================================
  // FCFS DISPLAY ORDER
  // ========================================

  const getPriority = item => {

    if (item.status === 'consulting') return 0

    if (isEligible(item)) return 1

    if (item.status === 'waiting') return 2

    if (item.status === 'scheduled') return 3

    return 4
  }

  const sortedAppointments = [
    ...currentAppointments
  ].sort((a, b) => {

    const priority =
      getPriority(a) - getPriority(b)

    if (priority !== 0) {
      return priority
    }

    if (
      isEligible(a) &&
      isEligible(b)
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


  // ========================================
  // SEARCH AND FILTERS
  // ========================================

  const displayedAppointments =
    activeTab === 'current'
      ? sortedAppointments
      : historyAppointments

  const visibleAppointments =
    displayedAppointments.filter(item => {

      const matchesStatus =
        filter === 'all' ||
        item.status === filter

      const matchesSlot =
        selectedSlot === 'all' ||
        item.slotStartTime === selectedSlot

      const searchText = [
        item.patientName,
        item.token,
        item.bookedWindow,
        item.slotTime
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return (
        matchesStatus &&
        matchesSlot &&
        searchText.includes(
          search.trim().toLowerCase()
        )
      )
    })


  // ========================================
  // PATIENT STATUS MESSAGE
  // ========================================

  const getPatientMessage = item => {

    if (!dataReady) {
      return 'Awaiting update'
    }

    if (item.status === 'scheduled') {
      return item.token
        ? 'Awaiting arrival'
        : 'Awaiting token'
    }

    if (item.status === 'waiting') {

      if (item.payment !== true) {
        return 'Payment pending'
      }

      if (!isEligible(item)) {
        return item.eligibilityReasons?.[0] ||
          'Verification required'
      }

      if (!isLive) {
        return 'Awaiting queue activation'
      }

      if (
        String(nextPatient?.appointmentId) ===
        String(item.appointmentId)
      ) {
        return 'Next eligible patient'
      }

      return 'Waiting for turn'
    }

    if (item.status === 'consulting') {
      return 'In consultation'
    }

    if (item.status === 'completed') {
      return `Duration: ${formatDuration(
        item.consultationDuration
      )}`
    }

    if (item.status === 'no_show') {
      return 'Patient did not arrive'
    }

    return '—'
  }


  const changeTab = tab => {

    setActiveTab(tab)
    setFilter('all')
    setSearch('')
  }


  // ========================================
  // AUTHENTICATION
  // ========================================

  if (!dToken) {

    return (

      <section className="w-full p-6">

        <div className="rounded-xl border border-[#dceff2] bg-white p-8 text-center">

          <h2 className="font-semibold text-[#082b3a]">
            Login Required
          </h2>

          <p className="mt-2 text-sm text-[#6c8188]">
            Please log in to view your consultation queue.
          </p>

        </div>

      </section>

    )
  }


  // ========================================
  // MAIN USER INTERFACE
  // ========================================

  return (

    <section className="w-full min-w-0 space-y-5 p-4 sm:p-6">


      {/* PAGE HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div>

          <h1 className="text-2xl font-bold text-[#082b3a]">
            Consultation Queue
          </h1>

          <p className="mt-1 text-xs text-[#6c8188]">
            {queue?.doctorName || 'Doctor Workspace'}
          </p>

        </div>

        <div className="flex items-center gap-3">

          <span className={`flex items-center gap-1.5 text-xs font-medium ${
            dataReady && connected
              ? 'text-emerald-600'
              : 'text-[#6c8188]'
          }`}>

            <span className={`h-2 w-2 rounded-full ${
              !dataReady
                ? 'bg-amber-400'
                : connected
                  ? 'animate-pulse bg-emerald-500'
                  : 'bg-[#087f91]'
            }`} />

            {loading
              ? 'Connecting'
              : !dataReady
                ? 'Update unavailable'
                : connected
                  ? 'Live'
                  : 'Auto refresh'}

          </span>

          <button
            type="button"
            disabled={loading}
            onClick={() => refreshRef.current?.()}
            className="rounded-xl border border-[#dceff2] bg-white px-4 py-2 text-xs font-semibold text-[#087f91] hover:bg-[#edf9fb] disabled:opacity-50"
          >
            Refresh
          </button>

        </div>

      </div>


      {/* DATE SELECTION */}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dceff2] bg-white p-4">

        <label
          htmlFor="doctor-queue-date"
          className="text-sm font-semibold text-[#082b3a]"
        >
          Consultation Date
        </label>

        <input
          id="doctor-queue-date"
          type="date"
          value={slotDate}
          onChange={e => {

            if (e.target.value) {
              setSlotDate(e.target.value)
            }
          }}
          className="rounded-lg border border-[#dceff2] px-3 py-2 text-sm text-[#082b3a] outline-none focus:border-[#087f91]"
        />

      </div>


      {/* CONNECTION WARNINGS */}

      {error && (

        <p
          role="alert"
          className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700"
        >
          {error}. Please refresh.
        </p>

      )}

      {queue && !error && isStale && (

        <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
          Queue information is outdated. Please refresh.
        </p>

      )}

      {queue && !isConsistent && (

        <p className="rounded-xl bg-red-50 p-3 text-xs text-red-600">
          Queue verification required. Contact the administrator.
        </p>

      )}


      {/* LOADING STATE */}

      {loading && !queue && (

        <div className="rounded-xl border border-[#dceff2] bg-white p-10 text-center">

          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[#dceff2] border-t-[#087f91]" />

          <p className="mt-3 text-xs text-[#6c8188]">
            Loading consultation queue...
          </p>

        </div>

      )}


      {queue && (

        <>


          {/* ESSENTIAL STATISTICS */}

          <div className="grid grid-cols-3 gap-2 sm:gap-3">

            <StatCard
              label="Outstanding"
              value={
                dataReady
                  ? queue.activePatients
                  : null
              }
            />

            <StatCard
              label="Eligible Waiting"
              value={
                dataReady
                  ? eligiblePatients.length
                  : null
              }
            />

            <StatCard
              label="Completed"
              value={
                dataReady
                  ? queue.completedPatients
                  : null
              }
            />

          </div>


          {/* CURRENT CONSULTATION */}

          <div className="rounded-2xl bg-gradient-to-br from-[#062c3b] to-[#087f91] p-5 text-white">

            <div className="flex flex-wrap items-center justify-between gap-2">

              <h2 className="text-sm font-semibold text-cyan-100">
                Current Consultation
              </h2>

              <Status status={queueStatus} />

            </div>

            {!dataReady ? (

              <p className="mt-4 text-sm text-cyan-100">
                Waiting for verified queue information.
              </p>

            ) : currentPatient ? (

              <div className="mt-4 flex items-center justify-between gap-3">

                <div className="min-w-0">

                  <p className="text-3xl font-bold">
                    {currentPatient.token || '—'}
                  </p>

                  <p className="mt-1 break-words text-sm font-semibold">
                    {currentPatient.patientName}
                  </p>

                  <p className="mt-1 text-xs text-cyan-100">
                    {currentPatient.bookedWindow ||
                      currentPatient.slotTime}
                  </p>

                </div>

                <div className="shrink-0 text-right">

                  <p className="text-xs text-cyan-100">
                    Elapsed Time
                  </p>

                  <p className="mt-2 text-2xl font-bold">
                    {getElapsedTime(
                      currentPatient.consultationStartedAt,
                      now
                    )}
                  </p>

                </div>

              </div>

            ) : (

              <p className="mt-4 text-lg font-semibold">
                No active consultation
              </p>

            )}


            {/* NEXT PATIENT */}

            <div className="mt-5 border-t border-white/20 pt-4">

              <p className="text-xs text-cyan-100">
                Next Eligible Patient
              </p>

              {nextPatient ? (

                <>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">

                    <div>

                      <p className="font-bold">

                        {nextPatient.token}

                        {' · '}

                        {nextPatient.patientName}

                      </p>

                      <p className="mt-1 text-xs text-cyan-100">
                        Arrived: {formatTime(nextPatient.checkedInAt)}
                      </p>

                    </div>

                    <span className="rounded-lg bg-emerald-400/15 px-3 py-2 text-xs font-semibold text-emerald-100">
                      Paid
                    </span>

                  </div>

                  {nextPatient.requiresEarlyConsent && (

                    <p className="mt-3 text-xs text-amber-200">
                      Early consultation requires patient consent.
                    </p>

                  )}

                </>

              ) : (

                <p className="mt-2 text-sm text-cyan-100">

                  {!dataReady
                    ? 'Awaiting queue update'
                    : !isToday
                      ? 'Viewing selected date'
                      : !doctorAvailable
                        ? 'Doctor unavailable'
                        : queueStatus === 'paused'
                          ? 'Consultations paused'
                          : queueStatus === 'scheduled'
                            ? 'Awaiting queue activation'
                            : queueStatus === 'completed'
                              ? 'Consultations completed'
                              : 'No eligible patients waiting'}

                </p>

              )}

            </div>

          </div>


          {/* HOURLY PATIENT TRAFFIC */}

          <div className="rounded-2xl border border-[#dceff2] bg-[#f7fcfd] p-4">

            <div className="flex items-center justify-between gap-3">

              <div>

                <h2 className="text-base font-bold text-[#082b3a]">
                  Hourly Patient Traffic
                </h2>

                <p className="mt-1 text-xs text-[#6c8188]">
                  Outstanding bookings per window.
                </p>

              </div>

              <button
                type="button"
                onClick={() => setSelectedSlot('all')}
                className="text-xs font-semibold text-[#087f91] hover:underline"
              >
                View All
              </button>

            </div>

            {dataReady && hourlySlots.length > 0 ? (

              <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-3 2xl:grid-cols-4">

                {hourlySlots.map(slot => (

                  <HourlySlot
                    key={slot.slotTime}
                    slot={slot}
                    selected={
                      selectedSlot === slot.slotTime
                    }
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

              <p className="mt-4 text-sm text-[#6c8188]">
                Hourly statistics unavailable.
              </p>

            )}

          </div>


          {/* CURRENT AND HISTORY TABS */}

          <div className="flex flex-wrap gap-2">

            {[
              {
                value: 'current',
                label: `Current (${currentAppointments.length})`
              },

              {
                value: 'history',
                label: `History (${historyAppointments.length})`
              }

            ].map(tab => (

              <button
                key={tab.value}
                type="button"
                aria-pressed={activeTab === tab.value}
                onClick={() => changeTab(tab.value)}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  activeTab === tab.value
                    ? 'bg-[#087f91] text-white'
                    : 'border border-[#dceff2] bg-white text-[#526c76]'
                }`}
              >
                {tab.label}
              </button>

            ))}

          </div>


          {/* PATIENT TABLE */}

          <div className="overflow-hidden rounded-2xl border border-[#dceff2] bg-white">


            {/* SEARCH AND FILTER */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#dceff2] p-4">

              <h2 className="text-sm font-bold text-[#082b3a]">

                {activeTab === 'current'
                  ? 'Current Patients'
                  : 'Appointment History'}

              </h2>

              <div className="flex flex-wrap gap-2">

                <input
                  type="search"
                  aria-label="Search patients"
                  placeholder="Patient or token"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-40 rounded-lg border border-[#dceff2] px-3 py-2 text-xs outline-none focus:border-[#087f91]"
                />

                <select
                  aria-label="Filter consultation window"
                  value={selectedSlot}
                  onChange={e =>
                    setSelectedSlot(e.target.value)
                  }
                  className="rounded-lg border border-[#dceff2] px-3 py-2 text-xs outline-none"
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
                  onChange={e => setFilter(e.target.value)}
                  className="rounded-lg border border-[#dceff2] px-3 py-2 text-xs outline-none"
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

                <thead className="bg-[#f3fafb] text-xs text-[#6c8188]">

                  <tr>

                    {[
                      'Token',
                      'Patient',
                      'Booked Window',
                      'Payment',
                      'Status',
                      'Details'

                    ].map(label => (

                      <th
                        key={label}
                        className="px-4 py-3 font-semibold"
                      >
                        {label}
                      </th>

                    ))}

                  </tr>

                </thead>


                <tbody className="divide-y divide-[#edf4f5]">

                  {visibleAppointments.map(item => {

                    const isNext =
                      isLive &&
                      String(nextPatient?.appointmentId) ===
                        String(item.appointmentId)

                    return (

                      <tr
                        key={item.appointmentId}
                        className={`hover:bg-[#f7fcfd] ${
                          dataReady &&
                          item.status === 'consulting'
                            ? 'bg-cyan-50/50'
                            : isNext
                              ? 'bg-emerald-50/40'
                              : ''
                        }`}
                      >


                        {/* TOKEN */}

                        <td className="px-4 py-4">

                          <p className="text-sm font-bold text-[#087f91]">
                            {item.token || 'Unassigned'}
                          </p>

                          {isNext && (

                            <p className="mt-1 text-[10px] font-semibold text-emerald-600">
                              NEXT
                            </p>

                          )}

                        </td>


                        {/* PATIENT */}

                        <td className="px-4 py-4">

                          <p className="text-sm font-semibold text-[#082b3a]">
                            {item.patientName}
                          </p>

                          {item.checkedInAt && (

                            <p className="mt-1 text-[11px] text-[#6c8188]">
                              Arrived: {formatTime(item.checkedInAt)}
                            </p>

                          )}

                          {item.restoredFromNoShow && (

                            <p className="mt-1 text-[10px] font-medium text-orange-600">
                              Late Check-In
                            </p>

                          )}

                        </td>


                        {/* BOOKED WINDOW */}

                        <td className="whitespace-nowrap px-4 py-4 text-xs text-[#526c76]">

                          {item.bookedWindow || item.slotTime}

                        </td>


                        {/* PAYMENT */}

                        <td className="px-4 py-4">

                          <p className="text-xs text-[#526c76]">
                            {item.paymentMethod || 'Unknown'}
                          </p>

                          <p className={`mt-1 text-xs font-semibold ${
                            item.payment === true
                              ? 'text-emerald-600'
                              : 'text-amber-600'
                          }`}>

                            {item.payment === true
                              ? 'Paid'
                              : item.status === 'completed'
                                ? 'Outstanding'
                                : 'Pending'}

                          </p>

                        </td>


                        {/* STATUS */}

                        <td className="px-4 py-4">

                          <Status status={item.status} />

                        </td>


                        {/* QUEUE DETAILS */}

                        <td className="px-4 py-4">

                          <p className={`text-xs font-medium ${
                            isNext
                              ? 'text-emerald-600'
                              : 'text-[#526c76]'
                          }`}>

                            {getPatientMessage(item)}

                          </p>

                          {dataReady &&
                            item.status === 'completed' &&
                            item.consultationCompletedAt && (

                              <p className="mt-1 text-[11px] text-[#6c8188]">
                                Finished: {
                                  formatTime(
                                    item.consultationCompletedAt
                                  )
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

              {visibleAppointments.length === 0 && (

                <div className="p-10 text-center">

                  <p className="text-sm font-semibold text-[#082b3a]">

                    {activeTab === 'current'
                      ? 'No matching patients'
                      : 'No appointment history'}

                  </p>

                  <p className="mt-1 text-xs text-[#6c8188]">
                    Select another window or change your filters.
                  </p>

                </div>

              )}

            </div>

          </div>


          {/* FOOTER */}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6c8188]">

            <span>
              Read-only queue · Managed by admin
            </span>

            <span>
              Last updated: {formatTime(lastSynced)} IST
            </span>

          </div>

        </>

      )}

    </section>

  )
}

export default DoctorLiveQueue