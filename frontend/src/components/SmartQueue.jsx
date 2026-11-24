import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { io } from 'socket.io-client'

const REFRESH_INTERVAL = 5000
const STALE_LIMIT = 20000
const REQUEST_TIMEOUT = 15000

// ==========================================
// TRAFFIC STYLES
// ==========================================

const trafficStyles = {
  low: {
    label: 'Low Traffic',
    color: 'text-emerald-700',
    background: 'bg-emerald-50',
    dot: 'bg-emerald-500'
  },

  moderate: {
    label: 'Moderate Traffic',
    color: 'text-amber-700',
    background: 'bg-amber-50',
    dot: 'bg-amber-500'
  },

  high: {
    label: 'High Traffic',
    color: 'text-red-600',
    background: 'bg-red-50',
    dot: 'bg-red-500'
  },

  unknown: {
    label: 'Unavailable',
    color: 'text-slate-500',
    background: 'bg-slate-100',
    dot: 'bg-slate-400'
  }
}

const validCount = value =>
  Number.isSafeInteger(value) && value >= 0

// ==========================================
// MINIMAL SLOT CARD
// ==========================================

const SmartSlot = ({
  slot,
  selected,
  disabled,
  dataReady,
  onSelect
}) => {

  const traffic =
    trafficStyles[slot.traffic] ||
    trafficStyles.unknown

  const available =
    slot.available === true &&
    validCount(slot.patientCount)

  return (

    <button
      type="button"
      disabled={disabled || !available}
      onClick={onSelect}
      aria-pressed={selected}
      className={`relative flex min-h-[120px] w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-3 text-center transition-all duration-200 disabled:cursor-not-allowed ${

        selected

          ? 'border-[#19b7c8] bg-[#ddf3f6] ring-1 ring-[#19b7c8]/20'

          : disabled || !available

            ? 'border-[#dceff2] bg-slate-50 opacity-60'

            : 'border-[#cce5e9] bg-white hover:border-[#19b7c8] hover:bg-[#f0fafb] hover:shadow-sm'

      }`}
    >

      {/* Appointment time */}

      <p className="text-[11px] font-semibold text-[#062c3b]">
        {slot.displayRange ||
          `${slot.slotTime} – ${slot.endTime}`}
      </p>

      {/* Booking count */}

      <p className="mt-1 text-2xl font-bold leading-none text-[#087f91]">

        {dataReady && validCount(slot.patientCount)
          ? slot.patientCount
          : '—'}

      </p>

      <span className="text-[10px] text-[#6c8188]">
        Bookings
      </span>

      {/* Traffic indicator */}

      {dataReady && available && (

        <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium ${traffic.color} ${traffic.background}`}>

          <span className={`h-1.5 w-1.5 rounded-full ${traffic.dot}`} />

          {traffic.label}

        </span>

      )}

      {/* Recommended window */}

      <div className="flex min-h-[14px] items-center justify-center">

        {dataReady &&
          available &&
          slot.recommended && (

            <span className="text-[9px] font-semibold text-[#087f91]">
              ✦ Recommended
            </span>

          )}

        {dataReady && !available && (

          <span className="text-[9px] font-medium text-slate-500">
            {slot.isFull ? 'Fully Booked' : 'Unavailable'}
          </span>

        )}

      </div>

      {/* Selected indicator */}

      {selected && (

        <span className="absolute right-1.5 top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#087f91] text-[9px] text-white">
          ✓
        </span>

      )}

    </button>

  )
}
// ==========================================
// MAIN SMARTQUEUE COMPONENT
// ==========================================

const SmartQueue = ({
  docId,
  slotDate,
  backendUrl,
  selectedTime,
  onSelectTime,
  onSlotUnavailable,
  onAvailabilityChange,
  disabled = false
}) => {

  const [snapshot, setSnapshot] = useState(null)
  const [errorState, setErrorState] = useState(null)
  const [connectionState, setConnectionState] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [now, setNow] = useState(Date.now())

  const refreshRef = useRef(null)
  const unavailableRef = useRef(null)

  const callbacks = useRef({
    onSelectTime,
    onSlotUnavailable,
    onAvailabilityChange
  })

  callbacks.current = {
    onSelectTime,
    onSlotUnavailable,
    onAvailabilityChange
  }

  const queueKey =
    `${backendUrl}|${docId}|${slotDate}`

  const queue =
    snapshot?.key === queueKey
      ? snapshot.data
      : null

  const lastSynced =
    snapshot?.key === queueKey
      ? snapshot.syncedAt
      : null

  const error =
    errorState?.key === queueKey
      ? errorState.message
      : ''

  const socketConnected =
    connectionState?.key === queueKey &&
    connectionState.connected === true

  const isStale =
    lastSynced === null ||
    now - lastSynced > STALE_LIMIT


  // ========================================
  // REST API + SOCKET.IO
  // ========================================

  useEffect(() => {

    setSnapshot(null)
    setErrorState(null)
    setConnectionState(null)
    setRefreshing(false)

    unavailableRef.current = null

    if (!backendUrl || !docId || !slotDate) {

      setLoading(false)

      refreshRef.current = null

      return
    }

    let disposed = false
    let inFlight = false
    let pendingRefresh = false
    let refreshTimer = null
    let activeController = null
    let connectionVersion = 0

    setLoading(true)

    const fetchQueue = async () => {

      if (disposed) return

      if (inFlight) {
        pendingRefresh = true
        return
      }

      inFlight = true
      pendingRefresh = false

      const controller = new AbortController()

      activeController = controller

      setRefreshing(true)

      try {

        const { data } = await axios.get(
          `${backendUrl}/api/queue/public/${encodeURIComponent(docId)}/${encodeURIComponent(slotDate)}`,
          {
            signal: controller.signal,
            timeout: REQUEST_TIMEOUT
          }
        )

        if (disposed || controller.signal.aborted) {
          return
        }

        if (
          data?.success !== true ||
          String(data.doctorId).toLowerCase() !==
            String(docId).toLowerCase() ||
          data.slotDate !== slotDate ||
          data.slotInterval !== 60 ||
          !Array.isArray(data.availableSlots)
        ) {
          throw new Error(
            data?.message || 'Invalid appointment data'
          )
        }

        setSnapshot({
          key: queueKey,
          data,
          syncedAt: Date.now()
        })

        setErrorState(null)

      } catch (err) {

        if (
          disposed ||
          controller.signal.aborted ||
          axios.isCancel(err)
        ) {
          return
        }

        setErrorState({
          key: queueKey,
          message:
            err.response?.data?.message ||
            err.message ||
            'Unable to refresh availability'
        })

      } finally {

        inFlight = false
        activeController = null

        if (!disposed) {

          setLoading(false)
          setRefreshing(false)

          if (pendingRefresh) {
            pendingRefresh = false
            scheduleRefresh()
          }
        }
      }
    }


    // Combine simultaneous updates.

    function scheduleRefresh() {

      if (disposed) return

      if (inFlight) {
        pendingRefresh = true
        return
      }

      if (refreshTimer !== null) return

      refreshTimer = setTimeout(() => {

        refreshTimer = null

        if (!disposed) {
          void fetchQueue()
        }

      }, 100)
    }

    refreshRef.current = () => {
      if (!disposed) {
        void fetchQueue()
      }
    }

    void fetchQueue()


    // ======================================
    // SOCKET.IO CONNECTION
    // ======================================

    const socket = io(backendUrl, {
      transports: ['polling', 'websocket'],
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      timeout: 10000
    })

    const roomDetails = {
      docId,
      slotDate
    }

    const handleConnect = () => {

      const version = ++connectionVersion

      socket.timeout(5000).emit(
        'queue:subscribe',
        roomDetails,

        (err, response) => {

          if (
            disposed ||
            version !== connectionVersion ||
            !socket.connected
          ) {
            return
          }

          setConnectionState({
            key: queueKey,
            connected:
              !err && response?.success === true
          })

          scheduleRefresh()
        }
      )
    }

    const handleUpdate = event => {

      if (
        disposed ||
        !event ||
        String(event.docId).toLowerCase() !==
          String(docId).toLowerCase() ||
        event.slotDate !== slotDate
      ) {
        return
      }

      scheduleRefresh()
    }

    const handleDisconnect = () => {

      connectionVersion++

      if (!disposed) {

        setConnectionState({
          key: queueKey,
          connected: false
        })
      }
    }

    socket.on('connect', handleConnect)
    socket.on('queue:updated', handleUpdate)
    socket.on('disconnect', handleDisconnect)
    socket.on('connect_error', handleDisconnect)

    socket.connect()


    // Automatic refresh fallback.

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


    // Cleanup.

    return () => {

      disposed = true
      connectionVersion++

      clearInterval(interval)
      clearTimeout(refreshTimer)

      activeController?.abort()

      refreshRef.current = null

      document.removeEventListener(
        'visibilitychange',
        handleVisibility
      )

      window.removeEventListener(
        'online',
        handleVisibility
      )

      if (socket.connected) {

        socket.emit(
          'queue:unsubscribe',
          roomDetails
        )
      }

      socket.off('connect', handleConnect)
      socket.off('queue:updated', handleUpdate)
      socket.off('disconnect', handleDisconnect)
      socket.off('connect_error', handleDisconnect)

      socket.disconnect()
    }

  }, [docId, slotDate, backendUrl, queueKey])


  // ========================================
  // DATA FRESHNESS
  // ========================================

  useEffect(() => {

    const interval = setInterval(() => {
      setNow(Date.now())
    }, 1000)

    return () => clearInterval(interval)

  }, [])


  // ========================================
  // AVAILABLE HOURLY WINDOWS
  // ========================================

  const slots = Array.isArray(queue?.availableSlots)

    ? queue.availableSlots

        .filter(slot => {

          const start =
            new Date(slot.startAt).getTime()

          return (
            Number.isFinite(start) &&
            start > now
          )
        })

        .sort((a, b) =>
          String(a.slotTime).localeCompare(
            String(b.slotTime)
          )
        )

    : []

  const dataReady =
    Boolean(queue) &&
    !error &&
    !isStale &&
    queue.queueConsistent === true &&
    queue.doctorAvailable === true &&
    queue.queueStatus !== 'completed'

  const selectedSlot =
    slots.find(
      slot => slot.slotTime === selectedTime
    ) || null

  const selectedSlotAvailable =
    dataReady &&
    selectedSlot?.available === true &&
    validCount(selectedSlot.patientCount)


  // ========================================
  // SHARE AVAILABILITY WITH APPOINTMENT PAGE
  // ========================================

  useEffect(() => {

    callbacks.current.onAvailabilityChange?.({

      docId,

      slotDate,

      ready: dataReady,

      available: selectedSlotAvailable,

      slotTime:
        selectedSlot?.slotTime || null,

      patientCount:
        selectedSlot?.patientCount ?? null

    })

  }, [
    docId,
    slotDate,
    dataReady,
    selectedSlotAvailable,
    selectedSlot?.slotTime,
    selectedSlot?.patientCount
  ])


  // ========================================
  // VALIDATE SELECTED WINDOW
  // ========================================

  useEffect(() => {

    if (!selectedTime) {

      unavailableRef.current = null

      return
    }

    if (
      disabled ||
      !queue ||
      loading ||
      error ||
      isStale
    ) {
      return
    }

    // Preserve the selection during temporary
    // queue consistency problems.

    if (queue.queueConsistent !== true) {
      return
    }

    if (selectedSlotAvailable) {

      unavailableRef.current = null

      return
    }

    const selectionKey =
      `${queueKey}|${selectedTime}`

    if (unavailableRef.current === selectionKey) {
      return
    }

    unavailableRef.current = selectionKey

    callbacks.current.onSelectTime?.('')

    callbacks.current.onSlotUnavailable?.(
      selectedSlot?.unavailableReason ||
      'This window is no longer available.'
    )

  }, [
    queue,
    queueKey,
    loading,
    error,
    isStale,
    selectedTime,
    selectedSlotAvailable,
    selectedSlot?.unavailableReason,
    disabled
  ])


  // ========================================
  // SELECT TIME
  // ========================================

  const handleSelect = slot => {

    if (
      disabled ||
      !dataReady ||
      slot.available !== true ||
      !validCount(slot.patientCount)
    ) {
      return
    }

    if (selectedTime === slot.slotTime) {
      return
    }

    const start =
      new Date(slot.startAt).getTime()

    if (
      !Number.isFinite(start) ||
      start <= Date.now()
    ) {

      refreshRef.current?.()

      return
    }

    callbacks.current.onSelectTime?.(
      slot.slotTime
    )
  }


  // ========================================
  // COMPACT STATUS MESSAGE
  // ========================================

  const statusMessage =

    !backendUrl || !docId || !slotDate
      ? 'Appointment information unavailable.'

      : error || (queue && isStale)
        ? 'Availability unavailable. Please refresh.'

        : queue && queue.queueConsistent !== true
          ? 'Booking temporarily unavailable.'

          : queue?.doctorAvailable === false
            ? 'Doctor currently unavailable.'

            : queue?.queueStatus === 'completed'
              ? 'Select another appointment date.'

              : ''


  // ========================================
  // MINIMAL PATIENT INTERFACE
  // ========================================

return (

  <section className="space-y-3 rounded-xl border border-[#d5e9ed] bg-[#f5fbfc] p-3 sm:p-4">

    {/* Select Time Header */}

    <div className="flex items-center justify-between gap-2">

      <div className="flex items-center gap-2">

        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ddf3f6] text-[#087f91]">

          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>

        </div>

        <h3 className="text-sm font-bold text-[#062c3b]">
          Select Time
        </h3>

      </div>

      <div className="flex items-center gap-2">

        {dataReady && (

          <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-600">

            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />

            {socketConnected ? 'Live' : 'Auto refresh'}

          </span>

        )}

        <button
          type="button"
          disabled={
            refreshing ||
            disabled ||
            !backendUrl ||
            !docId ||
            !slotDate
          }
          onClick={() => refreshRef.current?.()}
          aria-label="Refresh availability"
          title="Refresh availability"
          className="rounded-lg border border-[#cce5e9] bg-white p-1.5 text-[#087f91] transition hover:bg-[#ddf3f6] disabled:opacity-40"
        >

          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`h-3.5 w-3.5 ${
              refreshing ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          >
            <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
          </svg>

        </button>

      </div>

    </div>


    {/* Traffic Legend */}

    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#dceff2] pb-2 text-[10px] font-medium">

      <span className="flex items-center gap-1 text-emerald-600">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Low: 0–2
      </span>

      <span className="flex items-center gap-1 text-amber-600">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Moderate: 3–4
      </span>

      <span className="flex items-center gap-1 text-red-600">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        High: 5+
      </span>

    </div>


    {/* Availability Warning */}

    {statusMessage && (

      <p
        role="alert"
        className="rounded-md bg-amber-50 px-2 py-1.5 text-[11px] text-amber-700"
      >
        {statusMessage}
      </p>

    )}


    {/* Consultation Windows */}

    {loading && !queue ? (

      <div className="py-5 text-center text-xs text-[#6c8188]">
        Loading available times...
      </div>

    ) : slots.length > 0 ? (

      <div className="grid grid-cols-[repeat(auto-fill,minmax(125px,1fr))] gap-2 sm:grid-cols-[repeat(auto-fill,144px)]">

        {slots.map(slot => (

          <SmartSlot
            key={slot.slotTime}
            slot={slot}
            selected={selectedTime === slot.slotTime}
            disabled={disabled || !dataReady}
            dataReady={dataReady}
            onSelect={() => handleSelect(slot)}
          />

        ))}

      </div>

    ) : !statusMessage ? (

      <div className="rounded-lg border border-dashed border-[#cce5e9] bg-white py-4 text-center text-xs text-[#6c8188]">

        No upcoming times. Select another date.

      </div>

    ) : null}

  </section>

)
}

export default SmartQueue