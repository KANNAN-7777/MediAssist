import {
  useEffect,
  useRef,
  useState
} from 'react'
import QueueNotification from './QueueNotification'
import axios from 'axios'
import { io } from 'socket.io-client'


// ==========================================
// CONFIGURATION
// ==========================================

const REFRESH_INTERVAL = 5000
const STALE_LIMIT = 20000

const statusConfig = {
  scheduled: {
    label: 'Scheduled',
    style: 'bg-slate-100 text-slate-600'
  },

  waiting: {
    label: 'Checked In',
    style: 'bg-amber-50 text-amber-700'
  },

  consulting: {
    label: 'Consultation in Progress',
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
  }
}


// ==========================================
// HELPER FUNCTIONS
// ==========================================

const validCount = value =>
  Number.isSafeInteger(value) && value >= 0


const formatDate = value => {
  if (!value) return '—'

  const date = new Date(
    `${value}T00:00:00Z`
  )

  if (!Number.isFinite(date.getTime())) {
    return value
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
}


// ==========================================
// PATIENT QUEUE TRACKER
// ==========================================

const QueueTracker = ({
  appointmentId,
  backendUrl,
  token
}) => {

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

  const refreshRef = useRef(null)

  const requestKey =
    `${backendUrl}|${appointmentId}|${token}`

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
  // FETCH AUTHENTICATED QUEUE INFORMATION
  // ========================================

  useEffect(() => {

    setSnapshot(null)
    setErrorState(null)
    setConnection(null)
    setLoading(true)

    if (
      !appointmentId ||
      !backendUrl ||
      !token
    ) {
      setLoading(false)
      return
    }

    let disposed = false
    let inFlight = false
    let pendingRefresh = false

    let controller = null
    let refreshTimer = null
    let connectionVersion = 0

    let room = null
    let socket = null
    let permanentlyFinished = false


    // ======================================
    // FETCH LATEST PATIENT QUEUE
    // ======================================

    const fetchQueue = async (
      manual = false
    ) => {

      if (
        disposed ||
        (permanentlyFinished && !manual)
      ) {
        return
      }

      if (inFlight) {
        pendingRefresh = true
        return
      }

      inFlight = true
      pendingRefresh = false

      controller = new AbortController()

      try {

        const { data } = await axios.get(
          `${backendUrl}/api/queue/patient/${encodeURIComponent(appointmentId)}`,
          {
            headers: {
              token
            },

            signal: controller.signal,

            timeout: 15000
          }
        )

        if (disposed) return

        if (
          data.success !== true ||
          String(data.appointmentId) !==
            String(appointmentId)
        ) {
          throw new Error(
            'Invalid appointment response'
          )
        }

        setSnapshot({
          key: requestKey,
          data,
          syncedAt: Date.now()
        })

        setErrorState(null)


        // Completed and cancelled appointments
        // do not need continuous queue tracking.

        permanentlyFinished = [
          'completed',
          'cancelled'
        ].includes(data.queueStatus)

        if (permanentlyFinished) {
          socket?.disconnect()

          setConnection({
            key: requestKey,
            connected: false
          })

          return
        }


        // The doctor ID and appointment date
        // come from the authenticated API.

        if (
          data.doctorId &&
          data.slotDate
        ) {

          const nextRoom = {
            docId: String(data.doctorId),
            slotDate: data.slotDate
          }

          const roomChanged =
            room?.docId !== nextRoom.docId ||
            room?.slotDate !== nextRoom.slotDate

          if (roomChanged) {

            if (room && socket?.connected) {
              socket.emit(
                'queue:unsubscribe',
                room
              )
            }

            room = nextRoom

            if (socket?.connected) {
              subscribe()
            }
          }

          if (
            socket &&
            !socket.connected &&
            !socket.active
          ) {
            socket.connect()
          }
        }

      } catch (err) {

        if (
          disposed ||
          axios.isCancel(err)
        ) {
          return
        }

        // Do not retain private appointment
        // information after authorization failure.

        if (
          [401, 403, 404].includes(
            err.response?.status
          )
        ) {
          setSnapshot(null)

          connectionVersion++

          socket?.disconnect()

          room = null
        }

        setErrorState({
          key: requestKey,

          message:
            err.response?.data?.message ||
            'Unable to refresh your queue'
        })

      } finally {

        inFlight = false
        controller = null

        if (!disposed) {

          setLoading(false)

          if (
            pendingRefresh &&
            !permanentlyFinished
          ) {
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

      if (
        disposed ||
        permanentlyFinished
      ) {
        return
      }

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
    // SOCKET.IO CONNECTION
    // ======================================

    socket = io(backendUrl, {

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
    // SUBSCRIBE TO DOCTOR AND DATE
    // ======================================

    function subscribe() {

      if (
        disposed ||
        permanentlyFinished ||
        !room ||
        !socket.connected
      ) {
        return
      }

      const version = ++connectionVersion

      const selectedRoom = { ...room }

      socket.timeout(5000).emit(
        'queue:subscribe',

        selectedRoom,

        (err, response) => {

          if (
            disposed ||
            permanentlyFinished ||
            version !== connectionVersion ||
            !socket.connected
          ) {
            return
          }

          const subscribed =
            !err &&
            response?.success === true

          setConnection({
            key: requestKey,

            connected: subscribed
          })

          // Recover updates missed before
          // subscribing or during reconnection.

          scheduleRefresh()
        }
      )
    }


    const handleConnect = () => {
      subscribe()
    }


    const handleQueueUpdate = event => {

      if (
        disposed ||
        permanentlyFinished ||
        !room ||
        !event
      ) {
        return
      }

      if (
        String(event.docId).toLowerCase() !==
          room.docId.toLowerCase() ||

        event.slotDate !== room.slotDate
      ) {
        return
      }

      // Fetch actual queue information.
      // Never manually change patientsAhead.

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


    // ======================================
    // INITIAL FETCH
    // ======================================

    refreshRef.current = () => {
      void fetchQueue(true)
    }

    void fetchQueue()


    // ======================================
    // FALLBACK REST SYNCHRONIZATION
    // ======================================

    const interval = setInterval(() => {

      if (
        !document.hidden &&
        !permanentlyFinished
      ) {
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

      if (
        room &&
        socket.connected
      ) {
        socket.emit(
          'queue:unsubscribe',
          room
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
    }

  }, [
    appointmentId,
    backendUrl,
    token,
    requestKey
  ])


  // ========================================
  // DATA FRESHNESS
  // ========================================

  // This is only for connection monitoring.
  // No patient countdown is displayed.

  useEffect(() => {

    const interval = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(interval)

  }, [])


  // ========================================
  // APPOINTMENT STATUS
  // ========================================

  const status = queue?.queueStatus

  const isCompleted =
    status === 'completed'

  const isCancelled =
    status === 'cancelled'

  const isNoShow =
    status === 'no_show'

  const isConsulting =
    status === 'consulting'

  const isWaiting =
    status === 'waiting'

  const isFinished =
    isCompleted ||
    isCancelled ||
    isNoShow

  const permanentlyFinished =
    isCompleted || isCancelled

  const isPaused =
    queue?.dailyQueueStatus === 'paused'

  const dailyQueueCompleted =
    queue?.dailyQueueStatus === 'completed'

  const doctorUnavailable =
    queue?.doctorAvailable === false

  const stale =
    Boolean(error) ||
    (
      !permanentlyFinished &&
      (
        lastSynced === null ||
        now - lastSynced > STALE_LIMIT
      )
    )


  // ========================================
  // PAYMENT STATUS
  // ========================================

  const paymentKnown =
    typeof queue?.payment === 'boolean'

  const isPaid =
    queue?.payment === true

  const paymentPending =
    paymentKnown && !isPaid

  const isCash =
    queue?.paymentMethod === 'Cash'


  // ========================================
  // ACTUAL FCFS PATIENT COUNT
  // ========================================

  const canShowPosition =
    Boolean(queue) &&
    !stale &&
    !isFinished &&
    !isPaused &&
    !dailyQueueCompleted &&
    !doctorUnavailable &&
    queue?.queueConsistent === true &&
    queue?.isLive === true &&
    queue?.predictionMode === 'live_fcfs' &&
    queue?.isEligible === true &&
    isWaiting &&
    isPaid


  const patientsAhead =
    canShowPosition &&
    validCount(queue?.patientsAheadNow)

      ? queue.patientsAheadNow

      : null


  const nextInQueue =
    canShowPosition &&
    queue?.isNextEligiblePatient === true


  const nowServing =
    !stale &&
    queue?.queueConsistent === true &&
    !isFinished

      ? queue?.currentToken

      : null


  // Before check-in, show total outstanding
  // bookings, not an estimated waiting position.

  const slotPatientCount =
    !stale &&
    !isFinished &&
    validCount(queue?.slotPatientCount)

      ? queue.slotPatientCount

      : null


  const config =
    statusConfig[status] || {
      label: 'Awaiting Update',
      style: 'bg-slate-100 text-slate-600'
    }


  // ========================================
  // PATIENT GUIDANCE
  // ========================================

  const getMessage = () => {

    if (stale) {
      return 'Please refresh to retrieve your latest consultation status.'
    }

    if (isCancelled) {
      return 'Your appointment has been cancelled.'
    }

    if (isCompleted) {
      return paymentPending

        ? 'Consultation completed. Please settle the outstanding fee.'

        : 'Your consultation is complete.'
    }

    if (isNoShow) {
      return 'Please contact reception if you have arrived late.'
    }

    if (isConsulting) {
      return 'Your consultation is in progress.'
    }

    if (queue?.queueConsistent !== true) {
      return 'Please contact reception to verify your queue status.'
    }

    if (dailyQueueCompleted) {
      return 'Consultations have ended. Please contact reception.'
    }

    if (doctorUnavailable) {
      return 'Doctor currently unavailable. Await an update from reception.'
    }

    if (isPaused) {
      return 'Consultations are temporarily paused.'
    }

    if (
      paymentPending &&
      (
        isWaiting ||
        !isCash
      )
    ) {
      return isCash

        ? 'Complete cash payment at reception to become eligible.'

        : 'Complete online payment from My Appointments.'
    }

    if (nextInQueue) {
      return 'You are next in the eligible waiting queue. Please remain available until called.'
    }

    if (canShowPosition) {
      return 'Please remain available until your token is called.'
    }

    if (isWaiting) {
      return 'Check-in recorded. Await confirmation from reception.'
    }

    if (!queue?.token) {
      return 'Your appointment is booked. Reception will assign your token.'
    }

    return 'Visit the clinic during your booked window and check in at reception.'
  }


  // ========================================
  // COMPONENT VISIBILITY
  // ========================================

  if (
    !appointmentId ||
    !token ||
    !backendUrl
  ) {
    return null
  }


  // ========================================
  // MINIMAL USER INTERFACE
  // ========================================
return (
  <section className="mt-3 space-y-3 rounded-2xl border border-[#e2eaed] bg-[#f8fafb] p-4 shadow-sm">
    <QueueNotification
      key={appointmentId}
      appointmentId={appointmentId}
      queue={queue}
      isStale={stale}
      mode="live"
    />

    {/* Live Queue Header */}
    <div className="flex items-center justify-between gap-2 border-b border-[#edf3f5] pb-2.5">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0d9468] opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0d9468]" />
        </span>
        <h3 className="text-xs font-bold text-[#061822] tracking-wide uppercase">
          Live OPD Queue Tracker
        </h3>
      </div>

      <div className="flex items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
          stale
            ? 'bg-[#fef3c7] text-[#b45309]'
            : connected
              ? 'bg-[#ecfdf5] text-[#047857]'
              : 'bg-[#f0f4f6] text-[#58717d]'
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full ${
            stale
              ? 'bg-[#d97706]'
              : connected
                ? 'bg-[#0d9468]'
                : 'bg-[#0d8a9d]'
          }`} />
          {loading && !queue
            ? 'Connecting'
            : stale
              ? 'Unavailable'
              : permanentlyFinished
                ? 'Ended'
                : connected
                  ? 'Real-Time Sync'
                  : 'Auto refresh'}
        </span>

        <button
          type="button"
          disabled={loading}
          onClick={() => refreshRef.current?.()}
          aria-label="Refresh live queue"
          title="Refresh queue"
          className="rounded-lg p-1 text-[#0d8a9d] hover:bg-[#eefafc] transition disabled:opacity-40"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3.5 w-3.5"
            aria-hidden="true"
          >
            <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
          </svg>
        </button>
      </div>
    </div>

    {/* Compact Queue Information */}
    {loading && !queue ? (
      <p className="py-3 text-center text-xs text-[#58717d]">
        Loading live queue status...
      </p>
    ) : stale ? (
      <p
        role="alert"
        className="rounded-xl bg-[#fef3c7] p-2.5 text-xs text-[#b45309] font-medium"
      >
        Queue temporarily unavailable. Please refresh.
      </p>
    ) : queue && !isFinished ? (
      <>
        <div
          aria-live="polite"
          className="grid grid-cols-3 divide-x divide-[#e2eaed] py-2 bg-white rounded-xl border border-[#e2eaed]"
        >
          {/* Patient Token */}
          <div className="min-w-0 px-2 text-center">
            <p className="text-[10px] font-bold text-[#58717d] uppercase tracking-wider">
              Your Token
            </p>
            <p className="mt-1 break-words text-base font-extrabold text-[#061822] tabular-nums">
              {queue.token || 'Pending'}
            </p>
          </div>

          {/* Current Serving Token */}
          <div className="min-w-0 px-2 text-center">
            <p className="text-[10px] font-bold text-[#58717d] uppercase tracking-wider">
              Now Serving
            </p>
            <p className="mt-1 text-base font-extrabold text-[#0d8a9d] tabular-nums">
              {nowServing || '—'}
            </p>
          </div>

          {/* Actual Queue Position or Booking Count */}
          <div className="min-w-0 px-2 text-center">
            <p className="text-[10px] font-bold text-[#58717d] uppercase tracking-wider">
              {patientsAhead !== null
                ? 'Patients Ahead'
                : 'Bookings'}
            </p>
            <p className="mt-1 text-base font-extrabold text-[#061822] tabular-nums">
              {patientsAhead !== null
                ? patientsAhead
                : slotPatientCount ?? '—'}
            </p>
          </div>
        </div>


        {/* Essential Queue Alerts Only */}

        <div aria-live="polite">

          {queue.queueConsistent !== true ? (

            <p className="text-xs font-medium text-amber-700">
              Contact reception to verify your queue.
            </p>

          ) : isConsulting ? (

            <p className="rounded-md bg-[#ddf3f6] px-2 py-1.5 text-center text-xs font-semibold text-[#087f91]">
              Consultation in progress
            </p>

          ) : dailyQueueCompleted ? (

            <p className="text-xs font-medium text-amber-700">
              Consultations ended. Contact reception.
            </p>

          ) : doctorUnavailable ? (

            <p className="text-xs font-medium text-amber-700">
              Doctor currently unavailable.
            </p>

          ) : isPaused ? (

            <p className="text-xs font-medium text-amber-700">
              Consultations temporarily paused.
            </p>

          ) : nextInQueue ? (

            <div className="flex items-center gap-2 rounded-lg border border-emerald-100 bg-emerald-50 p-2">

              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />

              <p className="text-xs font-semibold text-emerald-700">
                You are next! Please remain available.
              </p>

            </div>

          ) : isWaiting && paymentPending ? (

            <p className="text-xs font-medium text-amber-700">
              Complete payment before consultation.
            </p>

          ) : null}

        </div>

      </>

    ) : queue ? (

      <p className="text-xs text-[#526c76]">
        {getMessage()}
      </p>

    ) : (

      <p className="text-xs text-[#6c8188]">
        Awaiting queue information.
      </p>

    )}

  </section>

  
)
}

export default QueueTracker