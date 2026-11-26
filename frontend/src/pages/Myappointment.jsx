import {
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback
} from 'react'

import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { io } from 'socket.io-client'
import { toast } from 'react-toastify'
import QueueNotification, {
  notifyAppointmentEvent
} from '../components/QueueNotification'
import RefundStatus from '../components/RefundStatus'
import QueueTracker from '../components/QueueTracker'
import GetDirections from '../components/GetDirections'
import { AppContext } from '../context/AppContext'


// ============================================
// CONFIGURATION
// ============================================

const REFRESH_INTERVAL = 5000
const STALE_LIMIT = 20000
const MAX_SOCKET_ROOMS = 20

const HISTORY_STATUSES = [
  'completed',
  'cancelled',
  'no_show'
]


// ============================================
// APPOINTMENT HELPERS
// ============================================

const getStatus = item => {
  if (
    item.cancelled === true ||
    item.queueStatus === 'cancelled'
  ) {
    return 'cancelled'
  }

  if (
    item.isCompleted === true ||
    item.queueStatus === 'completed'
  ) {
    return 'completed'
  }

  return item.queueStatus || 'scheduled'
}


const isHistory = item =>
  HISTORY_STATUSES.includes(getStatus(item))


const canPayOnline = item => {

  if (
    !item ||
    item.payment === true ||
    item.paymentMethod !== 'Online' ||
    item.razorpayPaymentId ||
    item.refund === true ||
    (
      item.refundStatus &&
      item.refundStatus !== 'none'
    )
  ) {
    return false
  }

  return [
    'scheduled',
    'waiting',
    'completed'
  ].includes(getStatus(item))
}


const canCancel = item => {

  return (
    item &&
    ['scheduled', 'waiting'].includes(
      getStatus(item)
    )
  )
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


const formatWindow = item => {

  if (item.bookedWindow) {
    return item.bookedWindow
  }

  return item.slotTime || '—'
}


const getRoomKey = room =>
  `${room.docId}|${room.slotDate}`


// ============================================
// PAYMENT VERIFICATION HISTORY
// ============================================

// Store only a verification flag.
// Never store payment signatures, JWT tokens,
// card details or other payment credentials.

const getVerificationKey = appointmentId =>
  `mediassist:payment-verification:${appointmentId}`


const hasPendingVerification = appointmentId => {

  try {
    return localStorage.getItem(
      getVerificationKey(appointmentId)
    ) === 'pending'

  } catch {
    return false
  }
}


const savePendingVerification = appointmentId => {

  try {
    localStorage.setItem(
      getVerificationKey(appointmentId),
      'pending'
    )

  } catch {
    // In-memory protection remains active.
  }
}


const clearPendingVerification = appointmentId => {

  try {
    localStorage.removeItem(
      getVerificationKey(appointmentId)
    )

  } catch {
    // Storage may be unavailable.
  }
}


// ============================================
// APPOINTMENT STATUS
// ============================================

const statusConfig = {
  scheduled: {
    label: 'Scheduled',
    style: 'bg-[#f0f4f6] text-[#58717d] border border-[#e2eaed]'
  },

  waiting: {
    label: 'Checked In',
    style: 'bg-[#fef3c7] text-[#b45309] border border-[#fde68a]'
  },

  consulting: {
    label: 'In Consultation',
    style: 'bg-[#eefafc] text-[#0d8a9d] border border-[#bcebf2]'
  },

  completed: {
    label: 'Completed',
    style: 'bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]'
  },

  cancelled: {
    label: 'Cancelled',
    style: 'bg-[#fff1f2] text-[#be123c] border border-[#fecdd3]'
  },

  no_show: {
    label: 'No Show',
    style: 'bg-[#fff7ed] text-[#c2410c] border border-[#ffedd5]'
  }
}

const StatusBadge = ({ status }) => {
  const config =
    statusConfig[status] ||
    statusConfig.scheduled

  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${config.style}`}>
      {config.label}
    </span>
  )
}
// ==========================================
// APPOINTMENT ICONS
// ==========================================

const AppointmentIcon = ({
  name,
  className = 'h-4 w-4'
}) => {

  const paths = {

    calendar:
      'M3 6h18v15H3zM7 3v6M17 3v6M3 11h18',

    clock:
      'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0',

    location:
      'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1116 0zM15 10a3 3 0 11-6 0 3 3 0 016 0z',

    navigation:
      'M3 11l18-8-8 18-2-8-8-2z',

    refresh:
      'M20 11a8 8 0 10-2 6M20 4v7h-7',

    doctor:
      'M12 3a4 4 0 100 8 4 4 0 000-8zM4 21v-2a8 8 0 0116 0v2'

  }

  return (

    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>

  )
}

// ============================================
// BUTTON STYLES
// ============================================

const primaryButton =
  'rounded-xl bg-[#0d8a9d] px-4 py-2.5 text-xs font-bold text-white shadow-[0_2px_8px_rgba(13,138,157,0.2)] transition-all hover:bg-[#086d7c] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'rounded-xl border border-[#e2eaed] bg-white px-4 py-2.5 text-xs font-semibold text-[#061822] shadow-sm transition-all hover:bg-[#f0f4f6] hover:border-[#cbd8de] disabled:cursor-not-allowed disabled:opacity-50'

const cancelButton =
  'rounded-xl border border-[#fecdd3] bg-white px-4 py-2.5 text-xs font-semibold text-[#e11d48] transition-all hover:bg-[#fff1f2] hover:border-[#fda4af] disabled:cursor-not-allowed disabled:opacity-50'

// ============================================
// MAIN COMPONENT
// ============================================

const Myappointment = () => {

  const navigate = useNavigate()

  const { backendUrl, token } =
    useContext(AppContext)


  // ==========================================
  // STATE MANAGEMENT
  // ==========================================

  const [snapshot, setSnapshot] =
    useState(null)

  const [activeTab, setActiveTab] =
    useState('current')
    const [openDirectionsId, setOpenDirectionsId] =
  useState('')

  const [loading, setLoading] =
    useState(true)

  const [errorState, setErrorState] =
    useState(null)

  const [connection, setConnection] =
    useState(null)

  const [now, setNow] =
    useState(Date.now())

  const [payingId, setPayingId] =
    useState('')

  const [cancellingId, setCancellingId] =
    useState('')

  const [verificationPending, setVerificationPending] =
    useState({})


  // ==========================================
  // REQUEST AND PAYMENT MANAGEMENT
  // ==========================================

  const paymentLock = useRef(false)

  const cancellationLock = useRef(false)

  const sessionVersion = useRef(0)

  const refreshRef = useRef(null)

  const checkoutRef = useRef(null)

  const latestAppointmentsRef = useRef([])

  const pendingVerificationRef = useRef({})

  const sessionKey =
    `${backendUrl}|${token}`

  const activeSession = useRef(sessionKey)

  activeSession.current = sessionKey


  // Associate data with the current
  // authenticated session.

  const appointments =
    snapshot?.key === sessionKey
      ? snapshot.appointments
      : []


  const lastSynced =
    snapshot?.key === sessionKey
      ? snapshot.syncedAt
      : null


  const error =
    errorState?.key === sessionKey
      ? errorState.message
      : ''


  const socketConnected =
    connection?.key === sessionKey &&
    connection.connected === true


  const isStale =
    lastSynced === null ||
    now - lastSynced > STALE_LIMIT


  const actionBusy =
    Boolean(payingId) ||
    Boolean(cancellingId)


  const actionsDisabled =
    actionBusy ||
    Boolean(error) ||
    isStale


  // ==========================================
  // PAYMENT VERIFICATION PROTECTION
  // ==========================================

  const markVerificationPending = appointmentId => {

    savePendingVerification(appointmentId)

    pendingVerificationRef.current = {
      ...pendingVerificationRef.current,
      [appointmentId]: true
    }

    setVerificationPending({
      ...pendingVerificationRef.current
    })
  }


  const isVerificationPending = appointmentId => {

    return Boolean(
      pendingVerificationRef.current[appointmentId] ||
      hasPendingVerification(appointmentId)
    )
  }


  // ==========================================
  // REAL-TIME APPOINTMENT SYNCHRONIZATION
  // ==========================================

  useEffect(() => {

    const version = ++sessionVersion.current

    setSnapshot(null)
    setErrorState(null)
    setConnection(null)

    setActiveTab('current')
    setOpenDirectionsId('')
    setPayingId('')
    setCancellingId('')
    setVerificationPending({})

    paymentLock.current = false
    cancellationLock.current = false

    latestAppointmentsRef.current = []

    pendingVerificationRef.current = {}

    if (!token || !backendUrl) {
      setLoading(false)
      return
    }

    setLoading(true)

    let disposed = false

    let inFlight = false

    let pendingRefresh = false

    let controller = null

    let refreshTimer = null

    let connectionVersion = 0

    let subscriptionVersion = 0

    let desiredRooms = new Map()

    const subscribedRooms = new Map()


    const isCurrent = () => {

      return (
        !disposed &&
        sessionVersion.current === version &&
        activeSession.current === sessionKey
      )
    }


    // ========================================
    // SOCKET.IO CONNECTION
    // ========================================

    const socket = io(backendUrl, {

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


    // ========================================
    // SUBSCRIBE TO APPOINTMENT ROOMS
    // ========================================

    const syncRooms = () => {

      if (
        !isCurrent() ||
        !socket.connected
      ) {
        return
      }

      const currentConnection =
        connectionVersion

      const currentSubscription =
        ++subscriptionVersion


      // Leave rooms that are no longer needed.

      for (
        const [key, room]
        of subscribedRooms.entries()
      ) {

        if (!desiredRooms.has(key)) {

          socket.emit(
            'queue:unsubscribe',
            room
          )

          subscribedRooms.delete(key)
        }
      }


      const roomsToJoin = [
        ...desiredRooms.entries()
      ].filter(
        ([key]) =>
          !subscribedRooms.has(key)
      )


      if (!roomsToJoin.length) {

        setConnection({
          key: sessionKey,
          connected: true
        })

        return
      }

      let remaining = roomsToJoin.length

      let failed = false


      for (const [key, room] of roomsToJoin) {

        socket.timeout(5000).emit(

          'queue:subscribe',

          room,

          (err, response) => {

            if (
              !isCurrent() ||
              !socket.connected ||
              currentConnection !==
                connectionVersion
            ) {
              return
            }

            const accepted =
              !err &&
              response?.success === true

            if (accepted) {

              if (desiredRooms.has(key)) {

                subscribedRooms.set(
                  key,
                  room
                )

              } else {

                socket.emit(
                  'queue:unsubscribe',
                  room
                )
              }

            } else {
              failed = true
            }

            remaining--

            if (
              remaining === 0 &&
              currentSubscription ===
                subscriptionVersion
            ) {

              setConnection({
                key: sessionKey,
                connected: !failed
              })

              // Recover updates missed before
              // subscription confirmation.

              scheduleRefresh()
            }
          }
        )
      }
    }


    // ========================================
    // BUILD REQUIRED SOCKET ROOMS
    // ========================================

    const updateRooms = items => {

      const rooms = new Map()

      // Include active appointments and
      // No Show appointments that may be restored.

      const relevant = items.filter(item => {

        const status = getStatus(item)

        return (
          !isHistory(item) ||
          status === 'no_show' ||
          (
            status === 'completed' &&
            item.payment !== true
          ) ||
          (
            status === 'cancelled' &&
            [
              'initiated',
              'processing',
              'review_required'
            ].includes(item.refundStatus)
          )
        )
      })


      for (const item of relevant) {

        if (
          rooms.size >= MAX_SOCKET_ROOMS
        ) {
          break
        }

        const docId =
          item.docId ||
          item.docData?._id

        if (
          !docId ||
          !item.slotDate
        ) {
          continue
        }

        const room = {
          docId: String(docId).toLowerCase(),
          slotDate: item.slotDate
        }

        rooms.set(
          getRoomKey(room),
          room
        )
      }

      desiredRooms = rooms

      syncRooms()
    }


    // ========================================
    // FETCH AUTHENTICATED APPOINTMENTS
    // ========================================

    const fetchAppointments = async () => {

      if (!isCurrent()) return false

      if (inFlight) {

        pendingRefresh = true

        return false
      }

      inFlight = true

      pendingRefresh = false

      controller = new AbortController()

      try {

        const { data } = await axios.get(

          `${backendUrl}/api/user/appointments`,

          {
            headers: {
              token
            },

            signal: controller.signal,

            timeout: 15000
          }
        )

        if (!isCurrent()) {
          return false
        }

        if (
          !data.success ||
          !Array.isArray(data.appointments)
        ) {

          throw new Error(
            data.message ||
            'Unable to load appointments'
          )
        }


        // Sort newest bookings first.

        const items = [
          ...data.appointments
        ].sort((a, b) =>

          (Number(b.date) || 0) -

          (Number(a.date) || 0) ||

          String(b._id).localeCompare(
            String(a._id)
          )
        )


        latestAppointmentsRef.current =
          items


        // Reconcile payment verification flags
        // using authoritative server data.

        const pending = {
          ...pendingVerificationRef.current
        }

        for (const item of items) {

          const id = item._id

          if (item.payment === true) {

            delete pending[id]

            clearPendingVerification(id)

          } else if (
            hasPendingVerification(id)
          ) {

            pending[id] = true
          }
        }

        pendingVerificationRef.current =
          pending

        setVerificationPending({
          ...pending
        })


        // Update list from MongoDB.
        //
        // Completed and cancelled appointments
        // automatically move into History.

        setSnapshot({
          key: sessionKey,
          appointments: items,
          syncedAt: Date.now()
        })

        setErrorState(null)

        updateRooms(items)

        return true

      } catch (err) {

        if (
          !isCurrent() ||
          axios.isCancel(err)
        ) {
          return false
        }


        // Remove private data if authorization
        // is no longer valid.

        if (
          [401, 403].includes(
            err.response?.status
          )
        ) {

          setSnapshot(null)

          latestAppointmentsRef.current = []

          desiredRooms.clear()

          subscribedRooms.clear()

          socket.disconnect()
        }

        setErrorState({
          key: sessionKey,

          message:

            err.response?.data?.message ||

            err.message ||

            'Unable to refresh appointments'
        })

        return false

      } finally {

        inFlight = false

        controller = null

        if (isCurrent()) {

          setLoading(false)

          if (pendingRefresh) {

            pendingRefresh = false

            scheduleRefresh()
          }
        }
      }
    }


    // ========================================
    // COMBINE MULTIPLE REFRESH EVENTS
    // ========================================

    function scheduleRefresh() {

      if (!isCurrent()) return

      if (inFlight) {

        pendingRefresh = true

        return
      }

      if (refreshTimer !== null) return

      refreshTimer = setTimeout(() => {

        refreshTimer = null

        void fetchAppointments()

      }, 100)
    }


    refreshRef.current =
      fetchAppointments


    // ========================================
    // SOCKET EVENT HANDLERS
    // ========================================

    const handleConnect = () => {

      connectionVersion++

      subscribedRooms.clear()

      syncRooms()

      scheduleRefresh()
    }


    const handleDisconnect = () => {

      connectionVersion++

      subscribedRooms.clear()

      if (isCurrent()) {

        setConnection({
          key: sessionKey,
          connected: false
        })
      }
    }


    const handleQueueUpdate = event => {

      if (
        !isCurrent() ||
        !event
      ) {
        return
      }

      const key = getRoomKey({

        docId:
          String(event.docId).toLowerCase(),

        slotDate:
          event.slotDate
      })

      if (!desiredRooms.has(key)) {
        return
      }

      // Fetch latest information instead of
      // trusting locally modified appointment states.

      scheduleRefresh()
    }


    socket.on(
      'connect',
      handleConnect
    )

    socket.on(
      'disconnect',
      handleDisconnect
    )

    socket.on(
      'connect_error',
      handleDisconnect
    )

    socket.on(
      'queue:updated',
      handleQueueUpdate
    )

    socket.connect()


    // Initial appointment request.

    void fetchAppointments()


    // ========================================
    // REST FALLBACK
    // ========================================

    // Also updates refund and payment states
    // from controllers without socket events.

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


    // ========================================
    // CLEANUP
    // ========================================

    return () => {

      disposed = true

      sessionVersion.current++

      connectionVersion++

      subscriptionVersion++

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

      socket.off(
        'connect',
        handleConnect
      )

      socket.off(
        'disconnect',
        handleDisconnect
      )

      socket.off(
        'connect_error',
        handleDisconnect
      )

      socket.off(
        'queue:updated',
        handleQueueUpdate
      )

      socket.disconnect()

      // Close an existing checkout when leaving
      // this authenticated appointment session.

      try {
        checkoutRef.current?.close()
      } catch {
        // Checkout may already be closed.
      }

      checkoutRef.current = null
    }

  }, [
    token,
    backendUrl,
    sessionKey
  ])


  // ==========================================
  // DATA FRESHNESS MONITOR
  // ==========================================

  useEffect(() => {

    const interval = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(interval)

  }, [])


  // ==========================================
  // MANUAL REFRESH
  // ==========================================

  const refreshAppointments = useCallback(
    async () => {

      return await refreshRef.current?.()

    },
    []
  )


  // ==========================================
  // CANCEL APPOINTMENT
  // ==========================================

  const cancelAppointment = async appointmentId => {

    if (
      !token ||
      !backendUrl ||
      paymentLock.current ||
      cancellationLock.current ||
      actionsDisabled ||
      lastSynced === null ||
      Date.now() - lastSynced > STALE_LIMIT
    ) {
      return
    }

    const appointment =
      latestAppointmentsRef.current.find(
        item => item._id === appointmentId
      )

    if (
      !canCancel(appointment) ||
      isVerificationPending(appointmentId)
    ) {

      toast.info(
        'This appointment cannot be cancelled right now.'
      )

      return
    }

    const confirmed = window.confirm(

      appointment.payment === true &&
      appointment.paymentMethod === 'Online'

        ? 'Cancel this appointment? Your refund will be reviewed by the hospital.'

        : 'Are you sure you want to cancel this appointment?'
    )

    if (!confirmed) return

    const version =
      sessionVersion.current

    const isCurrent = () =>

      sessionVersion.current === version &&

      activeSession.current === sessionKey


    cancellationLock.current = true

    setCancellingId(appointmentId)

    try {

      const { data } = await axios.post(

        `${backendUrl}/api/user/cancel-appointment`,

        {
          appointmentId
        },

        {
          headers: {
            token
          },

          timeout: 20000
        }
      )

      if (!isCurrent()) return

      if (!data.success) {

        throw new Error(
          data.message ||
          'Unable to cancel appointment'
        )
      }

      notifyAppointmentEvent(
  appointmentId,
  'appointment-cancelled',
  'success',
  data.message ||
    'Appointment cancelled successfully'
)

      await refreshAppointments()

    } catch (err) {

      if (!isCurrent()) return

      toast.error(

        err.response?.data?.message ||

        err.message ||

        'Unable to confirm cancellation. Please refresh.'
      )

      await refreshAppointments()

    } finally {

      if (isCurrent()) {

        cancellationLock.current = false

        setCancellingId('')
      }
    }
  }


  // ==========================================
  // INITIALIZE RAZORPAY CHECKOUT
  // ==========================================

  const initPay = (
    order,
    appointment,
    version
  ) => {

    let verificationStarted = false

    let checkoutClosed = false


    const isCurrent = () =>

      sessionVersion.current === version &&

      activeSession.current === sessionKey


    const releasePayment = () => {

      if (!isCurrent()) return

      paymentLock.current = false

      checkoutRef.current = null

      setPayingId('')
    }


    const options = {

      key:
        import.meta.env.VITE_RAZORPAY_KEY_ID,

      amount:
        order.amount,

      currency:
        order.currency,

      name:
        'MediAssist',

      description:

        getStatus(appointment) === 'completed'

          ? 'Outstanding Consultation Fee'

          : 'Appointment Payment',

      order_id:
        order.id,


      // ======================================
      // VERIFY SUCCESSFUL PAYMENT
      // ======================================

      handler: async response => {

        if (
          verificationStarted ||
          !isCurrent()
        ) {
          return
        }

        verificationStarted = true


        // Prevent another payment while the
        // previous payment requires verification.

        markVerificationPending(
          appointment._id
        )

        try {

          const { data } = await axios.post(

            `${backendUrl}/api/user/verifyRazorpay`,

            {
              razorpay_order_id:
                response.razorpay_order_id,

              razorpay_payment_id:
                response.razorpay_payment_id,

              razorpay_signature:
                response.razorpay_signature
            },

            {
              headers: {
                token
              },

              timeout: 30000
            }
          )

          if (!isCurrent()) return

          if (
            !data.success ||
            data.payment !== true ||
            String(data.appointmentId) !==
              String(appointment._id)
          ) {

            toast.warning(
              'Payment verification is pending. Please do not pay again.'
            )

            return
          }


          // Update local state only after
          // successful backend verification.

          clearPendingVerification(
            appointment._id
          )

          const pending = {
            ...pendingVerificationRef.current
          }

          delete pending[appointment._id]

          pendingVerificationRef.current =
            pending

          setVerificationPending(pending)


          notifyAppointmentEvent(
  appointment._id,
  'payment-confirmed',
  'success',
  data.message ||
    'Payment verified successfully'
)

        } catch (err) {

          if (isCurrent()) {

            toast.error(
              'Payment verification is pending. Do not make another payment.'
            )
          }

        } finally {

          if (isCurrent()) {

            await refreshAppointments()

            releasePayment()
          }
        }
      },


      // ======================================
      // PAYMENT WINDOW CLOSED
      // ======================================

      modal: {

        confirm_close: true,

        ondismiss: () => {

          if (
            checkoutClosed ||
            verificationStarted ||
            !isCurrent()
          ) {
            return
          }

          checkoutClosed = true

          toast.info(
            'Payment window closed. Check payment status before retrying.'
          )

          releasePayment()

          void refreshAppointments()
        }
      },


      theme: {
        color: '#087f91'
      }
    }


    const razorpay =
      new window.Razorpay(options)

    checkoutRef.current =
      razorpay


    razorpay.on(
      'payment.failed',

      response => {

        if (!isCurrent()) return

        toast.error(

          response.error?.description ||

          'Payment failed. Please review payment details.'
        )

        // Keep the lock while checkout remains open.
      }
    )

    razorpay.open()
  }


  // ==========================================
  // CREATE SECURE RAZORPAY ORDER
  // ==========================================

  const appointmentRazorpay = async item => {

    if (
      !token ||
      !backendUrl ||
      paymentLock.current ||
      cancellationLock.current ||
      actionsDisabled ||
      lastSynced === null ||
      Date.now() - lastSynced > STALE_LIMIT
    ) {
      return
    }

    const appointment =
      latestAppointmentsRef.current.find(

        value =>
          value._id === item._id
      )

    if (!appointment) {

      toast.error(
        'Appointment not found'
      )

      return
    }


    if (
      isVerificationPending(
        appointment._id
      )
    ) {

      toast.warning(
        'Your previous payment requires verification. Do not pay again.'
      )

      return
    }


    if (!canPayOnline(appointment)) {

      toast.info(
        'This appointment is not eligible for online payment.'
      )

      return
    }


    if (
      typeof window.Razorpay !== 'function'
    ) {

      toast.error(
        'Payment service unavailable. Please refresh.'
      )

      return
    }


    if (
      !import.meta.env.VITE_RAZORPAY_KEY_ID
    ) {

      toast.error(
        'Payment configuration unavailable.'
      )

      return
    }


    const version =
      sessionVersion.current

    const isCurrent = () =>

      sessionVersion.current === version &&

      activeSession.current === sessionKey


    paymentLock.current = true

    setPayingId(appointment._id)

    let checkoutOpened = false

    try {

      const { data } = await axios.post(

        `${backendUrl}/api/user/payment-razorpay`,

        {
          appointmentId:
            appointment._id
        },

        {
          headers: {
            token
          },

          timeout: 20000
        }
      )

      if (!isCurrent()) return


      if (!data.success) {

        const message =
          data.message ||
          'Unable to create payment order'


        // Block repeated checkout when the server
        // indicates an existing uncertain payment.

        if (
          /payment already received|verification required|requires verification|do not pay again/i
            .test(message)
        ) {

          markVerificationPending(
            appointment._id
          )
        }

        toast.error(message)

        await refreshAppointments()

        return
      }


      const order =
        data.order

      const expectedAmount =
        Math.round(
          Number(appointment.amount) * 100
        )


      // Validate backend-created order details.

      if (
        !order ||

        typeof order.id !== 'string' ||

        !order.id.startsWith('order_') ||

        order.currency !== 'INR' ||

        !Number.isSafeInteger(order.amount) ||

        order.amount <= 0 ||

        order.amount !== expectedAmount
      ) {

        throw new Error(
          'Invalid payment order. Contact the hospital.'
        )
      }


      initPay(
        order,
        appointment,
        version
      )

      checkoutOpened = true

    } catch (err) {

      if (isCurrent()) {

        const message =

          err.response?.data?.message ||

          err.message ||

          'Unable to initialize payment'


        if (
          /payment already received|verification required|requires verification|do not pay again/i
            .test(message)
        ) {

          markVerificationPending(
            appointment._id
          )
        }

        toast.error(message)

        await refreshAppointments()
      }

    } finally {

      if (
        !checkoutOpened &&
        isCurrent()
      ) {

        paymentLock.current = false

        checkoutRef.current = null

        setPayingId('')
      }
    }
  }


  // ==========================================
  // APPOINTMENT GROUPING
  // ==========================================

  const currentAppointments =
    appointments.filter(
      item => !isHistory(item)
    )


  const historyAppointments =
    appointments.filter(isHistory)


  const outstandingAppointments =
    historyAppointments.filter(

      item =>

        getStatus(item) === 'completed' &&

        item.payment !== true
    )


  const displayedAppointments =

    activeTab === 'current'

      ? currentAppointments

      : historyAppointments


  // ==========================================
  // PAYMENT BUTTON
  // ==========================================

  const renderPaymentButton = item => {

    if (!canPayOnline(item)) return null

    const pending = Boolean(
      verificationPending[item._id]
    )

    return (

      <button
        type="button"
        disabled={
          actionsDisabled ||
          pending
        }
        onClick={() =>
          appointmentRazorpay(item)
        }
        className={primaryButton}
      >

        {payingId === item._id

          ? 'Processing...'

          : pending

            ? 'Verification Pending'

            : getStatus(item) === 'completed'

              ? 'Pay Outstanding Fee'

              : 'Pay Online'}

      </button>

    )
  }


  // ==========================================
  // LOGIN REQUIRED
  // ==========================================

  if (!token) {

    return (

      <section className="mx-auto max-w-4xl py-10">

        <div className="rounded-2xl border border-[#dceff2] p-10 text-center">

          <h1 className="text-xl font-bold text-[#082b3a]">
            Login Required
          </h1>

          <p className="mt-2 text-sm text-[#6c8188]">
            Log in to view your appointments.
          </p>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className={`${primaryButton} mt-5`}
          >
            Login
          </button>

        </div>

      </section>
    )
  }


  // ==========================================
  // MINIMAL USER INTERFACE
  // ==========================================

  return (

    <section className="mx-auto max-w-4xl py-6 sm:py-10">
      {/* Appointment lifecycle notifications */}

{appointments.map(item => (

  <QueueNotification
    key={`notification-${item._id}`}
    appointmentId={item._id}
    mode="lifecycle"
    isStale={isStale || Boolean(error)}
    queue={{

      appointmentId: item._id,

      queueStatus: getStatus(item),

      payment: item.payment,

      token:
        Number.isSafeInteger(item.tokenNumber) &&
        item.tokenNumber > 0

          ? `A-${String(item.tokenNumber).padStart(3, '0')}`

          : null,

      checkedInAt: item.checkedInAt,

      restoredFromNoShow: item.restoredFromNoShow,

      restoredAt: item.restoredAt,

      noShowAt: item.noShowAt

    }}
  />

))}


      {/* PAGE HEADER */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

        <h1 className="text-2xl font-bold text-[#082b3a] sm:text-3xl">
          My Appointments
        </h1>


        <div className="flex items-center gap-3">

          <span className={`flex items-center gap-1.5 text-xs font-medium ${

            !error &&
            !isStale &&
            socketConnected

              ? 'text-emerald-600'

              : 'text-[#6c8188]'
          }`}>

            <span className={`h-2 w-2 rounded-full ${

              error || isStale

                ? 'bg-amber-400'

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
            onClick={refreshAppointments}
            disabled={loading}
            className={secondaryButton}
          >
            Refresh
          </button>

        </div>

      </div>


      {/* CURRENT AND HISTORY TABS */}

      <div className="mb-5 flex gap-2 border-b border-[#dceff2] pb-3">

        {[

          {
            value: 'current',

            label:
              `Current (${currentAppointments.length})`
          },

          {
            value: 'history',

            label:
              `History (${historyAppointments.length})`
          }

        ].map(tab => (

          <button
            key={tab.value}
            type="button"
            aria-pressed={
              activeTab === tab.value
            }
            onClick={() =>
              setActiveTab(tab.value)
            }
            className={`flex-1 rounded-xl px-5 py-2.5 text-xs font-bold transition-all sm:flex-none ${
              activeTab === tab.value
                ? 'bg-[#0d8a9d] text-white shadow-sm'
                : 'bg-white text-[#58717d] border border-[#e2eaed] hover:bg-[#f0f4f6]'
            }`}
          >

            {tab.label}

          </button>

        ))}

      </div>


      {/* OUTSTANDING PAYMENT NOTICE */}

      {outstandingAppointments.length > 0 &&
        activeTab === 'current' && (

          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3">

            <p className="text-xs font-medium text-amber-700">

              {outstandingAppointments.length} completed appointment(s) with pending payment.

            </p>

            <button
              type="button"
              onClick={() =>
                setActiveTab('history')
              }
              className="text-xs font-semibold text-[#087f91] hover:underline"
            >
              View History
            </button>

          </div>

      )}


      {/* CONNECTION WARNING */}

      {error && (

        <p
          role="alert"
          className="mb-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-700"
        >
          {error}. Refresh before making changes.
        </p>

      )}


      {!error &&
        !loading &&
        isStale &&
        appointments.length > 0 && (

          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-700">
            Appointment information is outdated.
            Please refresh.
          </p>

      )}


      {/* LOADING STATE */}

      {loading && !snapshot ? (

        <div className="rounded-2xl border border-[#dceff2] p-10 text-center">

          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[#dceff2] border-t-[#087f91]" />

          <p className="mt-3 text-sm text-[#6c8188]">
            Loading appointments...
          </p>

        </div>

      ) : error && !appointments.length ? (

        <div className="rounded-2xl border border-[#dceff2] p-8 text-center">

          <p className="text-sm font-semibold text-[#082b3a]">
            Unable to load appointments
          </p>

          <button
            type="button"
            onClick={refreshAppointments}
            className={`${secondaryButton} mt-4`}
          >
            Try Again
          </button>

        </div>

      ) : displayedAppointments.length === 0 ? (

        /* EMPTY STATE */

        <div className="rounded-2xl border border-[#dceff2] bg-white p-10 text-center">

          <h2 className="text-lg font-semibold text-[#082b3a]">

            {activeTab === 'current'

              ? 'No current appointments'

              : 'No appointment history'}

          </h2>

          {activeTab === 'current' && (

            <button
              type="button"
              onClick={() =>
                navigate('/doctors')
              }
              className={`${primaryButton} mt-4`}
            >
              Find a Doctor
            </button>

          )}

        </div>

      ) : (

        /* APPOINTMENT LIST */

        <div className="space-y-4">

          {displayedAppointments.map(item => {

            const status =
              getStatus(item)

            const cancelled =
              status === 'cancelled'

            const completed =
              status === 'completed'

            const noShow =
              status === 'no_show'

            const consulting =
              status === 'consulting'

            const paid =
              item.payment === true

            const cash =
              item.paymentMethod === 'Cash'

            const online =
              item.paymentMethod === 'Online'

            const pendingVerification =
              Boolean(
                verificationPending[item._id]
              )

            const historical =
              isHistory(item)


            return (

             <article
  key={item._id}
  className="overflow-hidden rounded-2xl border border-[#e2eaed] bg-white p-4 sm:p-5 transition-all duration-200 shadow-[0_2px_8px_rgba(8,35,48,0.04)] hover:shadow-[0_8px_24px_rgba(8,35,48,0.07)] hover:border-[#cbd8de]"
>

  {/* ======================================
      COMPACT DOCTOR PROFILE
  ====================================== */}

  <div className="flex items-start gap-3">

    {item.docData?.image ? (

      <img
        src={item.docData.image}
        alt={item.docData?.name || 'Doctor'}
        className={`h-28 w-20 shrink-0 rounded-lg bg-[#e8f5f7] object-cover object-top sm:w-24 ${
          cancelled ? 'grayscale opacity-70' : ''
        }`}
      />

    ) : (

      <div className="flex h-28 w-20 shrink-0 items-center justify-center rounded-lg bg-[#e8f5f7] text-[#087f91] sm:w-24">

        <AppointmentIcon
          name="doctor"
          className="h-9 w-9"
        />

      </div>

    )}


    <div className="min-w-0 flex-1">

      {/* Doctor Name and Status */}

      <div className="flex flex-wrap items-center justify-between gap-1">

        <h2 className="text-base font-bold text-[#062c3b]">

          {item.docData?.name || 'Doctor'}

        </h2>

        <StatusBadge status={status} />

      </div>


      {/* Speciality */}

      <p className="mt-0.5 text-xs text-[#6c8188]">

        {item.docData?.speciality}

      </p>


      {/* Appointment Date */}

      <div className="mt-2 flex items-center gap-1.5">

        <AppointmentIcon
          name="calendar"
          className="h-3.5 w-3.5 shrink-0 text-[#087f91]"
        />

        <p className="text-xs font-medium text-[#526c76]">
          {formatDate(item.slotDate)}
        </p>

      </div>


      {/* Consultation Window */}

      <div className="mt-1 flex items-center gap-1.5">

        <AppointmentIcon
          name="clock"
          className="h-3.5 w-3.5 shrink-0 text-[#087f91]"
        />

        <p className="text-xs font-medium text-[#526c76]">
          {formatWindow(item)}
        </p>

      </div>


      {/* Clinic Address */}

      {item.docData?.address && (

        <div className="mt-1 flex items-start gap-1.5">

          <AppointmentIcon
            name="location"
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#087f91]"
          />

          <p className="break-words text-xs leading-5 text-[#087f91]">

            {[
              item.docData.address.line1,
              item.docData.address.line2
            ]
              .filter(Boolean)
              .join(', ') || 'Clinic location unavailable'}

          </p>

        </div>

      )}

    </div>

  </div>


  {/* ======================================
      COMPACT LIVE QUEUE
  ====================================== */}

  {!historical && (

    <QueueTracker
      key={item._id}
      appointmentId={item._id}
      backendUrl={backendUrl}
      token={token}
    />

  )}


  {/* ======================================
      PAYMENT VERIFICATION WARNING
  ====================================== */}

  {!paid && !cancelled && pendingVerification && (

    <p
      role="alert"
      className="mt-3 rounded-lg bg-amber-50 p-2 text-xs leading-5 text-amber-700"
    >
      Payment verification pending.
      Do not pay again until confirmed.
      Contact reception if this continues.
    </p>

  )}


  {/* ======================================
      PAYMENT AND ACTION BUTTONS
  ====================================== */}

  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">

    {/* Payment Amount */}

    <div className="min-w-0">

      <p className="text-xl font-bold leading-tight text-[#062c3b]">

        {formatAmount(item.amount)}

      </p>

      {!cancelled && (

        <p className={`mt-1 text-[11px] font-medium ${
          paid
            ? 'text-emerald-600'
            : 'text-amber-700'
        }`}>

          {paid

            ? `Paid${cash ? ' · Cash' : online ? ' · Online' : ''}`

            : pendingVerification

              ? 'Verification Pending'

              : completed

                ? 'Outstanding Payment'

                : cash

                  ? 'Cash Payment Pending'

                  : 'Payment Pending'}

        </p>

      )}

    </div>


    {/* Action Buttons */}

    <div className="flex flex-wrap items-center gap-2">

      {/* Directions Icon */}

      {!historical && item.docData?.address && (

        <button
          type="button"
          aria-label="Clinic directions"
          aria-expanded={openDirectionsId === item._id}
          title="Clinic directions"

          onClick={() =>
            setOpenDirectionsId(current =>
              current === item._id
                ? ''
                : item._id
            )
          }

          className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
            openDirectionsId === item._id
              ? 'border-[#087f91] bg-[#ddf3f6] text-[#087f91]'
              : 'border-[#d5e9ed] bg-white text-[#087f91] hover:bg-[#edf8fa]'
          }`}
        >

          <AppointmentIcon
            name="navigation"
            className="h-4 w-4"
          />

        </button>

      )}


      {/* Cancel Appointment */}

      {canCancel(item) && (

        <button
          type="button"
          disabled={
            actionsDisabled ||
            pendingVerification
          }
          onClick={() =>
            cancelAppointment(item._id)
          }
          className={cancelButton}
        >

          {cancellingId === item._id
            ? 'Cancelling...'
            : 'Cancel'}

        </button>

      )}


      {/* Online Payment */}

      {!paid &&
        !cancelled &&
        !consulting &&
        online &&
        renderPaymentButton(item)}

    </div>

  </div>


  {/* ======================================
      EXPANDABLE CLINIC DIRECTIONS
  ====================================== */}

  {!historical &&
    item.docData?.address &&
    openDirectionsId === item._id && (

      <div className="mt-3 border-t border-[#edf4f5] pt-3">

        <GetDirections
          address={item.docData.address}
          variant="premium"
        />

      </div>

    )}


  {/* ======================================
      REFUND STATUS
  ====================================== */}

  {cancelled && (

    <div className="mt-3 border-t border-[#edf4f5] pt-3">

      <RefundStatus
        appointment={item}
      />

    </div>

  )}


  {/* ======================================
      COMPLETED APPOINTMENT
  ====================================== */}

  {completed && !cancelled && (

    <div className="mt-2 space-y-1">

      {item.tokenNumber > 0 && (

        <p className="text-xs text-[#6c8188]">

          Token: A-{
            String(item.tokenNumber)
              .padStart(3, '0')
          }

        </p>

      )}

      {!paid && cash && (

        <p className="text-xs text-amber-700">
          Settle outstanding payment at reception.
        </p>

      )}

    </div>

  )}


  {/* ======================================
      NO SHOW GUIDANCE
  ====================================== */}

  {noShow && (

    <p className="mt-3 rounded-lg bg-orange-50 p-2 text-xs leading-5 text-orange-700">

      Appointment missed. Contact reception for late check-in.

    </p>

  )}


  {/* ======================================
      IMPORTANT PAYMENT GUIDANCE
  ====================================== */}

  {!cancelled &&
    !noShow &&
    !paid &&
    online &&
    !canPayOnline(item) &&
    !pendingVerification && (

      <p className="mt-2 text-xs text-amber-700">

        Contact reception to verify payment.

      </p>

    )}

  {!historical && !paid && cash && !consulting && (

    <p className="mt-2 text-xs text-[#6c8188]">

      Pay at reception.

    </p>

  )}

</article>

            )
          })}

        </div>

      )}

    </section>
  )
}

export default Myappointment