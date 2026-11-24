import { useEffect, useRef } from 'react'
import { toast } from 'react-toastify'

const STORAGE_PREFIX =
  'mediassist:queue-notifications:v3:'

const MAX_EVENTS = 60

const memoryHistory = new Map()

const loadHistory = key => {
  try {
    const stored = localStorage.getItem(key)

    if (stored) {
      const data = JSON.parse(stored)

      if (data && typeof data.events === 'object') {
        return data
      }
    }
  } catch {
    // Use memory if storage is unavailable.
  }

  return memoryHistory.get(key) || {
    previous: null,
    events: {}
  }
}

const saveHistory = (key, history) => {
  history.events = Object.fromEntries(
    Object.entries(history.events)
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_EVENTS)
  )

  memoryHistory.set(key, history)

  try {
    localStorage.setItem(
      key,
      JSON.stringify(history)
    )
  } catch {
    // Continue without persistent storage.
  }
}


// ==========================================
// SHARED NOTIFICATION FUNCTION
// ==========================================

export const notifyAppointmentEvent = (
  appointmentId,
  event,
  type,
  message
) => {
  const key =
    `${STORAGE_PREFIX}lifecycle:${appointmentId}`

  const history = loadHistory(key)

  if (history.events[event]) return

  history.events[event] = Date.now()

  saveHistory(key, history)

  toast[type](message, {
    toastId: `${appointmentId}-${event}`,
    autoClose: 5000,
    hideProgressBar: true
  })
}


// ==========================================
// VALIDATE NEXT PATIENT
// ==========================================

const isNextPatient = queue => (
  queue.queueStatus === 'waiting' &&
  queue.queueConsistent === true &&
  queue.doctorAvailable === true &&
  queue.isLive === true &&
  queue.dailyQueueStatus === 'active' &&
  queue.predictionMode === 'live_fcfs' &&
  queue.isEligible === true &&
  queue.payment === true &&
  queue.isNextEligiblePatient === true &&
  Number.isSafeInteger(queue.patientsAheadNow) &&
  queue.patientsAheadNow >= 0
)


// ==========================================
// MAIN NOTIFICATION COMPONENT
// ==========================================

const QueueNotification = ({
  appointmentId,
  queue,
  isStale = false,
  mode = 'live'
}) => {

  const livePrevious = useRef(null)

  useEffect(() => {

    if (!appointmentId) return

    const nextToastId =
      `${appointmentId}-patient-next`

    if (
      !queue ||
      isStale ||
      String(queue.appointmentId) !==
        String(appointmentId)
    ) {
      if (mode === 'live') {
        toast.dismiss(nextToastId)
      }

      return
    }

    const status = queue.queueStatus

    const notify = (event, type, message) =>
      notifyAppointmentEvent(
        appointmentId,
        event,
        type,
        message
      )


    // ======================================
    // LIVE QUEUE NOTIFICATIONS
    // ======================================

    if (mode === 'live') {

      const next = isNextPatient(queue)

      const dailyStatus =
        queue.dailyQueueStatus || null

      const previous = livePrevious.current

      const isActiveAppointment =
        ['scheduled', 'waiting'].includes(status)

      if (!next) {
        toast.dismiss(nextToastId)
      }

      if (
        isActiveAppointment &&
        dailyStatus === 'paused' &&
        previous?.dailyStatus !== 'paused'
      ) {
        toast.warning(
          'Consultations are temporarily paused.',
          {
            toastId:
              `${appointmentId}-queue-paused`,

            autoClose: 5000,
            hideProgressBar: true
          }
        )
      }

      if (
        isActiveAppointment &&
        previous?.dailyStatus === 'paused' &&
        dailyStatus === 'active'
      ) {
        toast.dismiss(
          `${appointmentId}-queue-paused`
        )

        toast.info(
          'Consultations have resumed.',
          {
            toastId:
              `${appointmentId}-queue-resumed`,

            autoClose: 5000,
            hideProgressBar: true
          }
        )
      }

      if (next && previous?.next !== true) {

        toast.warning(
          'You are next in the queue. Please remain available.',
          {
            toastId: nextToastId,
            autoClose: 8000,
            hideProgressBar: true
          }
        )
      }

      livePrevious.current = {
        next,
        dailyStatus
      }

      return
    }


    // ======================================
    // APPOINTMENT LIFECYCLE NOTIFICATIONS
    // ======================================

    const storageKey =
      `${STORAGE_PREFIX}lifecycle:${appointmentId}`

    const history = loadHistory(storageKey)

    const previous = history.previous

    const current = {
      status,
      paid: queue.payment === true,
      token: queue.token || null,
      checkedInAt: queue.checkedInAt || null,
      restoredAt: queue.restoredAt || null,
      noShowAt: queue.noShowAt || null
    }


    // First successful load establishes a baseline.
    // Do not notify about every old appointment.

    if (!previous) {
      history.previous = current
      saveHistory(storageKey, history)
      return
    }


    // ======================================
    // CONSULTATION COMPLETED
    // ======================================

    if (
      status === 'completed' &&
      previous.status !== 'completed'
    ) {
      notify(
        'consultation-completed',
        'success',
        'Your consultation is complete.'
      )
    }


    // ======================================
    // APPOINTMENT CANCELLED
    // ======================================

    if (
      status === 'cancelled' &&
      previous.status !== 'cancelled'
    ) {
      notify(
        'appointment-cancelled',
        'info',
        'Your appointment has been cancelled.'
      )
    }


    // ======================================
    // NO SHOW
    // ======================================

    if (
      status === 'no_show' &&
      (
        previous.status !== 'no_show' ||
        previous.noShowAt !== current.noShowAt
      )
    ) {
      notify(
        `no-show-${current.noShowAt || 'initial'}`,
        'warning',
        'Appointment missed. Contact reception for late check-in.'
      )
    }


    // ======================================
    // CONSULTATION STARTED
    // ======================================

    if (
      status === 'consulting' &&
      previous.status !== 'consulting'
    ) {
      notify(
        'consultation-started',
        'success',
        'Your consultation has started.'
      )
    }


    // ======================================
    // PAYMENT CONFIRMED
    // ======================================

    if (
      !previous.paid &&
      current.paid
    ) {
      notify(
        'payment-confirmed',
        'success',
        status === 'cancelled'
          ? 'Payment recorded. Check your refund status.'
          : 'Payment confirmed successfully.'
      )
    }


    if (['scheduled', 'waiting'].includes(status)) {

      // Token assignment

      if (
        current.token &&
        previous.token !== current.token
      ) {
        notify(
          `token-${current.token}`,
          'success',
          `Your consultation token is ${current.token}.`
        )
      }


      // Late check-in restoration

      const restored =
        queue.restoredFromNoShow === true &&
        Boolean(current.restoredAt) &&
        previous.restoredAt !== current.restoredAt

      if (restored) {
        notify(
          `restored-${current.restoredAt}`,
          'success',
          'Late check-in successful. Your appointment has been restored.'
        )
      }


      // Normal check-in

      if (
        status === 'waiting' &&
        current.checkedInAt &&
        !restored &&
        previous.checkedInAt !== current.checkedInAt
      ) {
        notify(
          `check-in-${current.checkedInAt}`,
          'success',
          current.paid
            ? 'You have checked in successfully.'
            : 'Check-in successful. Complete payment before consultation.'
        )
      }
    }


    // Remove obsolete next-patient notifications.

    if (
      ['completed', 'cancelled', 'no_show', 'consulting']
        .includes(status)
    ) {
      toast.dismiss(nextToastId)

      toast.dismiss(
        `${appointmentId}-queue-paused`
      )
    }


    // Reload history to retain notification events
    // recorded by the shared notification function.

    const updatedHistory = loadHistory(storageKey)

    updatedHistory.previous = current

    saveHistory(
      storageKey,
      updatedHistory
    )

  }, [
    appointmentId,
    queue,
    isStale,
    mode
  ])


  // Remove live alerts when the tracker unmounts.

  useEffect(() => {
    return () => {

      if (mode === 'live' && appointmentId) {

        toast.dismiss(
          `${appointmentId}-patient-next`
        )

        toast.dismiss(
          `${appointmentId}-queue-paused`
        )

        livePrevious.current = null
      }
    }
  }, [appointmentId, mode])

  return null
}

export default QueueNotification