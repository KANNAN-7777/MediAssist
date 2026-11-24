import mongoose from 'mongoose'

import appointmentModel from '../models/appointmentModel.js'
import queueModel from '../models/queueModel.js'
import doctorModel from '../models/doctorModel.js'

// ============================================
// SMARTQUEUE CONFIGURATION
// ============================================

const MINUTE = 60000

const TIMEZONE = 'Asia/Kolkata'

const OPENING_MINUTES = 10 * 60
const CLOSING_MINUTES = 21 * 60

// One-hour appointment windows
const SLOT_INTERVAL = 60

const BOOKING_DAYS = 7

const DEFAULT_DURATION = 15
const DEFAULT_ARRIVAL_BUFFER = 15
const HISTORY_LIMIT = 20

const LOW_TRAFFIC_LIMIT = 2
const MODERATE_TRAFFIC_LIMIT = 4

// Configurable operational capacity.
// Change this according to actual clinic capacity.
const configuredCapacity = Number(
  process.env.SMARTQUEUE_SLOT_CAPACITY || 10
)

const MAX_PATIENTS_PER_SLOT =
  Number.isSafeInteger(configuredCapacity) &&
  configuredCapacity > MODERATE_TRAFFIC_LIMIT
    ? configuredCapacity
    : 10

const TERMINAL_STATUSES = [
  'cancelled',
  'completed',
  'no_show'
]

// ============================================
// ERROR HANDLING
// ============================================

const createQueueError = (message, status = 400) => {
  const error = new Error(message)
  error.status = status
  return error
}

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
    parts.find(part => part.type === type)?.value

  return `${get('year')}-${get('month')}-${get('day')}`
}

const isValidDate = slotDate => {
  if (
    typeof slotDate !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(slotDate)
  ) {
    return false
  }

  const date = new Date(
    `${slotDate}T00:00:00.000Z`
  )

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === slotDate
  )
}

const getMaximumBookingDate = () => {
  const date = new Date(
    `${getToday()}T00:00:00.000Z`
  )

  date.setUTCDate(
    date.getUTCDate() + BOOKING_DAYS - 1
  )

  return date.toISOString().slice(0, 10)
}

const timeToMinutes = time => {
  if (typeof time !== 'string') return null

  const match = time.trim().match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i
  )

  if (!match) return null

  let hours = Number(match[1])
  const minutes = Number(match[2])
  const period = match[3]?.toUpperCase()

  if (minutes < 0 || minutes > 59) {
    return null
  }

  if (period) {
    if (hours < 1 || hours > 12) {
      return null
    }

    hours %= 12

    if (period === 'PM') {
      hours += 12
    }
  } else if (hours < 0 || hours > 23) {
    return null
  }

  return hours * 60 + minutes
}

const minutesToTime = minutes => {
  if (
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    minutes >= 1440
  ) {
    return null
  }

  const hours = String(
    Math.floor(minutes / 60)
  ).padStart(2, '0')

  const mins = String(
    minutes % 60
  ).padStart(2, '0')

  return `${hours}:${mins}`
}

const getSlotTimestamp = (slotDate, slotTime) => {
  if (!isValidDate(slotDate)) return null

  const minutes = timeToMinutes(slotTime)

  if (minutes === null) return null

  const midnight = new Date(
    `${slotDate}T00:00:00+05:30`
  ).getTime()

  if (!Number.isFinite(midnight)) {
    return null
  }

  return midnight + minutes * MINUTE
}

const formatTime = timestamp => {
  if (!Number.isFinite(timestamp)) return null

  return new Date(timestamp).toLocaleTimeString(
    'en-IN',
    {
      timeZone: TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }
  )
}

const toISO = timestamp => {
  if (!Number.isFinite(timestamp)) return null

  return new Date(timestamp).toISOString()
}

const safeNumber = (
  value,
  fallback,
  min = 0,
  max = 720
) => {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  ) {
    return fallback
  }

  return value
}

// ============================================
// HOURLY SLOT HELPERS
// ============================================

// Supports old 30-minute appointments.
//
// Example:
// 4:00 PM and 4:30 PM both belong to
// the 4:00 PM - 5:00 PM window.

const getHourlySlotStart = slotTime => {
  const minutes = timeToMinutes(slotTime)

  if (
    minutes === null ||
    minutes < OPENING_MINUTES ||
    minutes >= CLOSING_MINUTES
  ) {
    return null
  }

  return (
    OPENING_MINUTES +
    Math.floor(
      (minutes - OPENING_MINUTES) / SLOT_INTERVAL
    ) * SLOT_INTERVAL
  )
}

const isValidHourlySlot = slotTime => {
  const minutes = timeToMinutes(slotTime)

  return (
    minutes !== null &&
    minutes >= OPENING_MINUTES &&
    minutes < CLOSING_MINUTES &&
    (minutes - OPENING_MINUTES) %
      SLOT_INTERVAL === 0
  )
}

const getHourlySlotDetails = (
  slotDate,
  slotTime
) => {
  const start = getHourlySlotStart(slotTime)

  if (start === null) return null

  const end = start + SLOT_INTERVAL

  const startTime = minutesToTime(start)
  const endTime = minutesToTime(end)

  const startTimestamp = getSlotTimestamp(
    slotDate,
    startTime
  )

  const endTimestamp = getSlotTimestamp(
    slotDate,
    endTime
  )

  if (
    startTimestamp === null ||
    endTimestamp === null
  ) {
    return null
  }

  return {
    slotTime: startTime,
    endTime,
    startMinute: start,
    endMinute: end,
    startTimestamp,
    endTimestamp,
    displayTime: formatTime(startTimestamp),
    displayEndTime: formatTime(endTimestamp),
    displayRange:
      `${formatTime(startTimestamp)} - ${formatTime(endTimestamp)}`
  }
}

// ============================================
// TOKEN AND APPOINTMENT STATUS
// ============================================

const formatToken = number => {
  if (
    !Number.isSafeInteger(number) ||
    number < 1
  ) {
    return null
  }

  return `A-${String(number).padStart(3, '0')}`
}

const getQueueStatus = appointment => {
  if (appointment.cancelled === true) {
    return 'cancelled'
  }

  if (appointment.queueStatus === 'cancelled') {
    return 'cancelled'
  }

  if (appointment.isCompleted === true) {
    return 'completed'
  }

  return appointment.queueStatus || 'scheduled'
}

const isActiveAppointment = appointment => {
  return !TERMINAL_STATUSES.includes(
    getQueueStatus(appointment)
  )
}

const getCheckInTimestamp = appointment => {
  if (!appointment.checkedInAt) {
    return null
  }

  const timestamp = new Date(
    appointment.checkedInAt
  ).getTime()

  return Number.isFinite(timestamp)
    ? timestamp
    : null
}

// ============================================
// PAYMENT AND FCFS ELIGIBILITY
// ============================================

const hasValidPayment = appointment => {
  return (
    ['Online', 'Cash'].includes(
      appointment.paymentMethod
    ) &&
    appointment.payment === true
  )
}

const isEligiblePatient = (
  appointment,
  now = Date.now()
) => {

  const checkedInAt =
    getCheckInTimestamp(appointment)

  const bookedAt = getSlotTimestamp(
    appointment.slotDate,
    appointment.slotTime
  )

  return (
    isActiveAppointment(appointment) &&

    getQueueStatus(appointment) === 'waiting' &&

    appointment.slotDate === getToday() &&

    Number.isFinite(bookedAt) &&

    getHourlySlotStart(appointment.slotTime) !== null &&

    Number.isSafeInteger(appointment.tokenNumber) &&

    appointment.tokenNumber > 0 &&

    checkedInAt !== null &&

    checkedInAt <= now &&

    hasValidPayment(appointment)
  )
}
const compareFCFS = (a, b) => {
  return (
    getCheckInTimestamp(a) -
      getCheckInTimestamp(b) ||

    a.tokenNumber - b.tokenNumber ||

    String(a._id).localeCompare(
      String(b._id)
    )
  )
}

const getEligiblePatients = (
  appointments,
  now = Date.now()
) => {
  return appointments
    .filter(item =>
      isEligiblePatient(item, now)
    )
    .sort(compareFCFS)
}

// ============================================
// PATIENT TRAFFIC CLASSIFICATION
// ============================================

const getTrafficLevel = patientCount => {
  if (
    !Number.isSafeInteger(patientCount) ||
    patientCount < 0
  ) {
    return 'unknown'
  }

  if (patientCount <= LOW_TRAFFIC_LIMIT) {
    return 'low'
  }

  if (patientCount <= MODERATE_TRAFFIC_LIMIT) {
    return 'moderate'
  }

  return 'high'
}

const getTrafficLabel = traffic => {
  const labels = {
    low: 'Low Traffic',
    moderate: 'Moderate Traffic',
    high: 'High Traffic',
    unknown: 'Traffic Unavailable'
  }

  return labels[traffic] || labels.unknown
}

// ============================================
// HOURLY PATIENT COUNT ENGINE
// ============================================

const createEmptySlotStatistics = () => ({
  totalBooked: 0,
  patientCount: 0,
  scheduledCount: 0,
  checkedInCount: 0,
  waitingCount: 0,
  eligibleWaitingCount: 0,
  paymentPendingCount: 0,
  consultingCount: 0,
  completedCount: 0,
  cancelledCount: 0,
  noShowCount: 0
})

const getHourlySlotStatistics = (
  appointments,
  now = Date.now()
) => {
  const statistics = new Map()

  // Create all hourly windows
  for (
    let minute = OPENING_MINUTES;
    minute < CLOSING_MINUTES;
    minute += SLOT_INTERVAL
  ) {
    statistics.set(
      minute,
      createEmptySlotStatistics()
    )
  }

  // Calculate statistics using actual MongoDB records.
  // No manual count maintenance is required.

  for (const appointment of appointments) {
    const slotStart = getHourlySlotStart(
      appointment.slotTime
    )

    if (slotStart === null) continue

    const slot = statistics.get(slotStart)

    if (!slot) continue

    const status = getQueueStatus(appointment)

    slot.totalBooked++

    if (status === 'cancelled') {
      slot.cancelledCount++
      continue
    }

    if (status === 'completed') {
      slot.completedCount++
      continue
    }

    if (status === 'no_show') {
      slot.noShowCount++
      continue
    }

    // All outstanding appointments contribute
    // to expected patient traffic.
    slot.patientCount++

    if (status === 'scheduled') {
      slot.scheduledCount++
    }

    if (!hasValidPayment(appointment)) {
      slot.paymentPendingCount++
    }

    const checkedInAt =
      getCheckInTimestamp(appointment)

    if (
      checkedInAt !== null &&
      checkedInAt <= now
    ) {
      slot.checkedInCount++
    }

    if (status === 'waiting') {
      slot.waitingCount++

      if (isEligiblePatient(appointment, now)) {
        slot.eligibleWaitingCount++
      }
    }

    if (status === 'consulting') {
      slot.consultingCount++
    }
  }

  return statistics
}

// Shared helper for backend booking validation
const getHourlyPatientCount = (
  appointments,
  slotTime
) => {
  const slotStart = getHourlySlotStart(slotTime)

  if (slotStart === null) return 0

  return appointments.filter(appointment => {
    return (
      isActiveAppointment(appointment) &&
      getHourlySlotStart(
        appointment.slotTime
      ) === slotStart
    )
  }).length
}

// ============================================
// SLOT CAPACITY
// ============================================

const getSlotCapacity = () => {
  return MAX_PATIENTS_PER_SLOT
}

const getSlotAvailability = ({
  patientCount,
  capacity,
  doctorAvailable,
  queueStatus,
  queueConsistent,
  validBookingDate,
  startTimestamp,
  now
}) => {
  if (!validBookingDate) {
    return {
      available: false,
      reason: 'Booking date unavailable'
    }
  }

  if (startTimestamp <= now) {
    return {
      available: false,
      reason: 'Appointment window has started'
    }
  }

  if (!doctorAvailable) {
    return {
      available: false,
      reason: 'Doctor unavailable'
    }
  }

  if (queueStatus === 'completed') {
    return {
      available: false,
      reason: 'Daily queue completed'
    }
  }

  if (!queueConsistent) {
    return {
      available: false,
      reason: 'Queue requires verification'
    }
  }

  if (patientCount >= capacity) {
    return {
      available: false,
      reason: 'Clinic capacity reached'
    }
  }

  return {
    available: true,
    reason: null
  }
}

// ============================================
// ACTUAL CONSULTATION DURATION ANALYTICS
// ============================================

// Historical durations are retained for internal
// analytics, not for promising patient wait times.

const getAverageConsultationTime = async (
  docId,
  defaultMinutes = DEFAULT_DURATION
) => {
  const fallback = safeNumber(
    defaultMinutes,
    DEFAULT_DURATION,
    1,
    180
  )

  const history = await appointmentModel.find({
    docId: String(docId),
    cancelled: { $ne: true },
    isCompleted: true,
    consultationDuration: {
      $gt: 0
    }
  })
    .sort({
      consultationCompletedAt: -1
    })
    .limit(HISTORY_LIMIT)
    .select('consultationDuration')
    .lean()

  const durations = history
    .map(item => item.consultationDuration)
    .filter(value =>
      Number.isFinite(value) && value > 0
    )

  if (!durations.length) {
    return {
      minutes: fallback,
      sampleSize: 0,
      source: 'default',
      durations: []
    }
  }

  const average =
    durations.reduce(
      (sum, value) => sum + value,
      0
    ) / durations.length

  return {
    minutes: Math.max(1, Math.round(average)),
    sampleSize: durations.length,
    source: 'historical',
    durations
  }
}

// ============================================
// ADMIN TOKEN ASSIGNMENT
// ============================================

const assignToken = async appointmentId => {
  if (!mongoose.isValidObjectId(appointmentId)) {
    throw createQueueError(
      'Invalid appointment ID'
    )
  }

  const session = await mongoose.startSession()

  let result

  try {
    await session.withTransaction(async () => {
      const appointment =
        await appointmentModel
          .findById(appointmentId)
          .session(session)

      if (!appointment) {
        throw createQueueError(
          'Appointment not found',
          404
        )
      }

      if (!isActiveAppointment(appointment)) {
        throw createQueueError(
          'Appointment is no longer active',
          409
        )
      }

      const { docId, slotDate } = appointment

      if (!isValidDate(slotDate)) {
        throw createQueueError(
          'Invalid appointment date'
        )
      }

      if (slotDate < getToday()) {
        throw createQueueError(
          'Cannot assign token to past appointment'
        )
      }

      // Existing token must never change.
      if (
        Number.isSafeInteger(
          appointment.tokenNumber
        ) &&
        appointment.tokenNumber > 0
      ) {
        result = appointment.toObject()
        return
      }

      // Token counter is atomic and transaction protected.
      const queue = await queueModel.findOneAndUpdate(
        {
          docId,
          slotDate
        },
        {
          $inc: {
            lastToken: 1,
            __v: 1
          },
          $setOnInsert: {
            docId,
            slotDate,
            status: 'scheduled',
            defaultConsultationMinutes:
              DEFAULT_DURATION,
            arrivalBufferMinutes:
              DEFAULT_ARRIVAL_BUFFER,
            delayMinutes: 0,
            currentAppointmentId: null,
            startedAt: null,
            pausedAt: null,
            completedAt: null
          }
        },
        {
          new: true,
          upsert: true,
          session,
          setDefaultsOnInsert: false
        }
      )

      if (queue.status === 'completed') {
        throw createQueueError(
          'Daily queue is already completed',
          409
        )
      }

      appointment.tokenNumber = queue.lastToken
      appointment.tokenAssignedAt = new Date()

      await appointment.save({ session })

      result = appointment.toObject()
    })

    return result

  } finally {
    await session.endSession()
  }
}

// ============================================
// LOAD DAILY QUEUE INFORMATION
// ============================================

const getQueueData = async (
  docId,
  slotDate,
  options = {}
) => {
  if (!mongoose.isValidObjectId(docId)) {
    throw createQueueError(
      'Invalid doctor ID'
    )
  }

  if (!isValidDate(slotDate)) {
    throw createQueueError(
      'Invalid appointment date'
    )
  }

  const doctorId = String(docId)

  const doctorQuery = doctorModel
  .findById(doctorId)
  .select('name available')
  .lean()

  const queueQuery = queueModel
    .findOne({
      docId: doctorId,
      slotDate
    })
    .lean()

  const appointmentQuery = appointmentModel
    .find({
      docId: doctorId,
      slotDate
    })
    .select(
  'slotDate slotTime tokenNumber queueStatus ' +
  'cancelled isCompleted ' +
  'consultationStartedAt checkedInAt ' +
  'payment paymentMethod'
)
    .lean()

  let doctor
  let queue
  let appointments

  // Transaction operations are executed sequentially.
  // Outside a transaction, parallel reads are permitted.
  if (options.session) {
    doctor = await doctorQuery.session(
      options.session
    )

    queue = await queueQuery.session(
      options.session
    )

    appointments = await appointmentQuery.session(
      options.session
    )
  } else {
    [
      doctor,
      queue,
      appointments
    ] = await Promise.all([
      doctorQuery,
      queueQuery,
      appointmentQuery
    ])
  }

  if (!doctor) {
    throw createQueueError(
      'Doctor not found',
      404
    )
  }

  const now = Date.now()

  const activeAppointments = appointments
    .filter(isActiveAppointment)
    .map(item => ({
      ...item,
      bookedAt: getSlotTimestamp(
        slotDate,
        item.slotTime
      )
    }))
    .sort((a, b) =>
      (a.bookedAt ?? Number.MAX_SAFE_INTEGER) -
      (b.bookedAt ?? Number.MAX_SAFE_INTEGER) ||

      (a.tokenNumber ?? Number.MAX_SAFE_INTEGER) -
      (b.tokenNumber ?? Number.MAX_SAFE_INTEGER) ||

      String(a._id).localeCompare(
        String(b._id)
      )
    )

  const consultingAppointments =
    activeAppointments.filter(
      item =>
        getQueueStatus(item) === 'consulting'
    )

  const currentAppointment =
    consultingAppointments.find(
      item =>
        String(item._id) ===
        String(queue?.currentAppointmentId)
    )

  const queueConsistent =
    consultingAppointments.length === 0
      ? !queue?.currentAppointmentId
      : consultingAppointments.length === 1 &&
        Boolean(currentAppointment)

  const eligiblePatients =
    getEligiblePatients(
      activeAppointments,
      now
    )

  // No historical query is required for the
  // count-only public traffic endpoint.
  const average = options.includeAnalytics === false
    ? {
        minutes: safeNumber(
          queue?.defaultConsultationMinutes,
          DEFAULT_DURATION,
          1,
          180
        ),
        sampleSize: 0,
        source: 'default',
        durations: []
      }
    : await getAverageConsultationTime(
        doctorId,
        queue?.defaultConsultationMinutes ??
          DEFAULT_DURATION
      )

  const slotStatistics =
    getHourlySlotStatistics(
      appointments,
      now
    )

  return {
    doctor,
    queue,
    appointments,
    activeAppointments,
    currentAppointment,
    eligiblePatients,
    average,
    slotStatistics,
    slotDate,
    queueConsistent
  }
}

// ============================================
// CONSISTENT DATABASE SNAPSHOT
// ============================================

// Read doctor, queue and appointments from one
// consistent MongoDB snapshot.
//
// Requires MongoDB replica-set or sharded-cluster
// support, which is also required by existing
// appointment booking transactions.

const getQueueSnapshot = async (
  docId,
  slotDate
) => {
  const session = await mongoose.startSession()

  let result

  try {
    await session.withTransaction(async () => {
      result = await getQueueData(
        docId,
        slotDate,
        {
          session,
          includeAnalytics: false
        }
      )
    }, {
      readConcern: {
        level: 'snapshot'
      },
      readPreference: 'primary'
    })

    return result

  } finally {
    await session.endSession()
  }
}

// ============================================
// CURRENT CONSULTATION ANALYTICS
// ============================================

// Actual elapsed time is retained for management.
// No predicted remaining duration is calculated.

const getCurrentConsultationDetails = (
  data,
  now = Date.now()
) => {
  const current = data.currentAppointment

  if (!current?.consultationStartedAt) {
    return {
      elapsedMinutes: null,
      elapsedSeconds: null
    }
  }

  const startedAt = new Date(
    current.consultationStartedAt
  ).getTime()

  if (
    !Number.isFinite(startedAt) ||
    startedAt > now
  ) {
    return {
      elapsedMinutes: null,
      elapsedSeconds: null
    }
  }

  return {
    elapsedMinutes: Math.floor(
      (now - startedAt) / MINUTE
    ),
    elapsedSeconds: Math.floor(
      (now - startedAt) / 1000
    )
  }
}

// ============================================
// DAILY QUEUE SUMMARY
// ============================================

const getDailyQueueSummary = (
  data,
  now = Date.now()
) => {
  const {
    doctor,
    queue,
    appointments,
    activeAppointments,
    currentAppointment,
    eligiblePatients,
    slotDate,
    queueConsistent
  } = data

  const today = getToday()

  const queueStatus =
    queue?.status || 'scheduled'

  const isLive =
    slotDate === today &&
    queueStatus === 'active' &&
    queueConsistent

  const waitingPatients =
    activeAppointments.filter(
      item => getQueueStatus(item) === 'waiting'
    ).length

  const upcomingAppointments =
    activeAppointments.filter(
      item => getQueueStatus(item) === 'scheduled'
    ).length

  const completedPatients =
    appointments.filter(
      item => getQueueStatus(item) === 'completed'
    ).length

  const cancelledPatients =
    appointments.filter(
      item => getQueueStatus(item) === 'cancelled'
    ).length

  const noShowPatients =
    appointments.filter(
      item => getQueueStatus(item) === 'no_show'
    ).length

  const paymentPendingPatients =
    activeAppointments.filter(
      item =>
        getQueueStatus(item) === 'waiting' &&
        !hasValidPayment(item)
    ).length

  const currentDetails =
    getCurrentConsultationDetails(
      data,
      now
    )

  return {
    doctorId: String(doctor._id),
    doctorName: doctor.name,
    doctorAvailable: doctor.available === true,
    slotDate,
    queueStatus,
    isLive,
    queueConsistent,

    currentToken: formatToken(
      currentAppointment?.tokenNumber
    ),

    totalAppointments:
      appointments.length - cancelledPatients,

    activePatients:
      activeAppointments.length,

    waitingPatients,

    eligibleWaitingPatients:
      isLive ? eligiblePatients.length : 0,

    paymentPendingPatients,

    notArrivedPatients:
      upcomingAppointments,

    upcomingAppointments,

    completedPatients,

    cancelledPatients,

    noShowPatients,

    consultingPatients:
      currentAppointment ? 1 : 0,

    currentConsultationElapsedMinutes:
      currentDetails.elapsedMinutes,

    currentConsultationElapsedSeconds:
      currentDetails.elapsedSeconds,

    // Compatibility fields for existing dashboards.
    // No estimated remaining time is calculated.
    currentConsultationRemainingMinutes: null,

    consultationOverdue: false,

    delayMinutes: safeNumber(
      queue?.delayMinutes,
      0,
      0,
      720
    ),

    arrivalBufferMinutes: safeNumber(
      queue?.arrivalBufferMinutes,
      DEFAULT_ARRIVAL_BUFFER,
      0,
      120
    )
  }
}

// ============================================
// BUILD ALL HOURLY APPOINTMENT WINDOWS
// ============================================

const buildHourlySlots = (
  data,
  now = Date.now()
) => {
  const {
    doctor,
    queue,
    slotDate,
    slotStatistics
  } = data

  const today = getToday()

  const maximumDate =
    getMaximumBookingDate()

  const validBookingDate =
    slotDate >= today &&
    slotDate <= maximumDate

  if (!validBookingDate) return []

  const slots = []

  const capacity = getSlotCapacity()

  for (
    let minute = OPENING_MINUTES;
    minute < CLOSING_MINUTES;
    minute += SLOT_INTERVAL
  ) {
    const slotTime = minutesToTime(minute)

    const details = getHourlySlotDetails(
      slotDate,
      slotTime
    )

    if (!details) continue

    // Only display upcoming appointment windows.
    if (details.startTimestamp <= now) {
      continue
    }

    const statistics =
      slotStatistics.get(minute) ||
      createEmptySlotStatistics()

    const traffic = getTrafficLevel(
      statistics.patientCount
    )

    const availability =
      getSlotAvailability({
        patientCount: statistics.patientCount,
        capacity,
        doctorAvailable:
          doctor.available === true,
        queueStatus:
          queue?.status || 'scheduled',
        queueConsistent:
          data.queueConsistent,
        validBookingDate,
        startTimestamp:
          details.startTimestamp,
        now
      })

    slots.push({
      slotTime: details.slotTime,

      endTime: details.endTime,

      displayTime: details.displayTime,

      displayEndTime: details.displayEndTime,

      displayRange: details.displayRange,

      startAt: toISO(
        details.startTimestamp
      ),

      endAt: toISO(
        details.endTimestamp
      ),

      consultationMode: 'In-clinic',

      slotDuration: SLOT_INTERVAL,

      // Outstanding appointments
      patientCount:
        statistics.patientCount,

      scheduledCount:
        statistics.scheduledCount,

      checkedInCount:
        statistics.checkedInCount,

      waitingCount:
        statistics.waitingCount,

      eligibleWaitingCount:
        statistics.eligibleWaitingCount,

      consultingCount:
        statistics.consultingCount,

      completedCount:
        statistics.completedCount,

      traffic,

      trafficLabel:
        getTrafficLabel(traffic),

      capacity,

      remainingCapacity: Math.max(
        0,
        capacity - statistics.patientCount
      ),

      isFull:
        statistics.patientCount >= capacity,

      available:
        availability.available,

      unavailableReason:
        availability.reason,

      recommended: false
    })
  }

  // Recommend lowest patient traffic.
  // Earlier time is the tie-breaker.
  const recommendedSlot = slots
    .filter(slot => slot.available)
    .sort((a, b) =>
      a.patientCount - b.patientCount ||
      a.slotTime.localeCompare(b.slotTime)
    )[0]

  return slots.map(slot => ({
    ...slot,

    recommended:
      slot.available &&
      slot.slotTime === recommendedSlot?.slotTime
  }))
}

// ============================================
// PUBLIC SMARTQUEUE BEFORE BOOKING
// ============================================

const getPublicQueue = async (
  docId,
  slotDate,
  options = {}
) => {

  const data = options.session

    ? await getQueueData(
        docId,
        slotDate,
        {
          session: options.session,
          includeAnalytics: false
        }
      )

    : await getQueueSnapshot(
        docId,
        slotDate
      )

  const now = Date.now()

  const summary = getDailyQueueSummary(
    data,
    now
  )

  const availableSlots = buildHourlySlots(
    data,
    now
  )

  return {
    ...summary,

    slotInterval: SLOT_INTERVAL,

    openingTime:
      minutesToTime(OPENING_MINUTES),

    closingTime:
      minutesToTime(CLOSING_MINUTES),

    slotCapacity:
      MAX_PATIENTS_PER_SLOT,

    trafficThresholds: {
      low: {
        min: 0,
        max: LOW_TRAFFIC_LIMIT
      },

      moderate: {
        min: LOW_TRAFFIC_LIMIT + 1,
        max: MODERATE_TRAFFIC_LIMIT
      },

      high: {
        min: MODERATE_TRAFFIC_LIMIT + 1
      }
    },

    recommendationMode:
      'patient_count',

    predictionMode:
      'patient_traffic',

    // Keep API compatibility with older management UI.
    averageConsultationMinutes: null,

    averageSource:
      'not_calculated',

    consultationSamples: 0,

    availableSlots,

    recommendedSlot:
      availableSlots.find(
        item => item.recommended
      )?.slotTime || null,

    lastUpdated:
      new Date(now).toISOString()
  }
}

// ============================================
// PERSONALIZED PATIENT INFORMATION
// ============================================

const getPatientBasicInfo = (
  appointment,
  doctorName
) => {
  const slot = getHourlySlotDetails(
    appointment.slotDate,
    appointment.slotTime
  )

  return {
    appointmentId:
      String(appointment._id),

    doctorId:
      String(appointment.docId),

    doctorName:
      doctorName ||
      appointment.docData?.name,

    token:
      formatToken(appointment.tokenNumber),

    tokenAssigned:
      Number.isSafeInteger(
        appointment.tokenNumber
      ) &&
      appointment.tokenNumber > 0,

    slotDate:
      appointment.slotDate,

    bookedTime:
      appointment.slotTime,

    slotStartTime:
      slot?.slotTime || null,

    slotEndTime:
      slot?.endTime || null,

    bookedWindow:
      slot?.displayRange ||
      appointment.slotTime,

    queueStatus:
      getQueueStatus(appointment),

    consultationMode:
      'In-clinic',

    payment:
      appointment.payment === true,

    paymentMethod:
      appointment.paymentMethod,

    amount:
      appointment.amount,

    cashPaymentConfirmedAt:
      appointment.cashPaymentConfirmedAt,

    checkedInAt:
      appointment.checkedInAt,

    patientCheckedIn:
      getCheckInTimestamp(appointment) !== null &&
      getCheckInTimestamp(appointment) <= Date.now(),

    lateCheckIn:
      appointment.lateCheckIn === true,

    restoredFromNoShow:
      appointment.restoredFromNoShow === true,

    restoredAt:
      appointment.restoredAt,

    noShowAt:
      appointment.noShowAt,

    consultationStartedAt:
      appointment.consultationStartedAt,

    consultationCompletedAt:
      appointment.consultationCompletedAt,

    consultationDuration:
      appointment.consultationDuration,

    earlyConsultation:
      appointment.earlyConsultation === true,

    earlyConsent:
      appointment.earlyConsent === true
  }
}

// ============================================
// PATIENT QUEUE COMPATIBILITY
// ============================================

// These fields are intentionally null.
// The revised application does not predict minutes
// or exact consultation start times.
//
// Kept temporarily so existing frontend components
// do not encounter missing response fields.

const noTimePredictions = () => ({
  estimatedWaitMinutes: null,

  minutesUntilConsultation: null,

  expectedConsultation: null,

  expectedConsultationAt: null,

  recommendedArrival: null,

  recommendedArrivalAt: null,

  originalArrival: null,

  originalArrivalAt: null,

  requiresArrivalConfirmation: false,

  estimateConfidence: 'not_applicable',

  isEstimate: false
})

// ============================================
// TERMINAL APPOINTMENT RESPONSE
// ============================================

const getTerminalPatientResponse = appointment => {
  const status = getQueueStatus(appointment)

  const messages = {
    completed:
      'Your consultation has been completed.',

    cancelled:
      'Your appointment has been cancelled.',

    no_show:
      'Contact the hospital reception for Late Check-In.'
  }

  return {
    ...getPatientBasicInfo(appointment),

    ...noTimePredictions(),

    isLive: false,

    patientsAhead: null,

    patientsAheadNow: null,

    queuePosition: null,

    currentToken: null,

    patientCount: null,

    slotPatientCount: null,

    traffic: 'unknown',

    predictionMode: 'terminal',

    queueMessage:
      messages[status] || 'Appointment inactive',

    estimateReason:
      messages[status] || 'Appointment inactive',

    lastUpdated:
      new Date().toISOString()
  }
}

// ============================================
// PERSONALIZED LIVE FCFS QUEUE
// ============================================

const buildPatientQueueResponse = (
  appointment,
  data
) => {
  const now = Date.now()

  const status = getQueueStatus(appointment)

  const summary = getDailyQueueSummary(
    data,
    now
  )

  const {
    doctor,
    queue,
    currentAppointment,
    eligiblePatients,
    slotStatistics,
    queueConsistent
  } = data

  const slotStart = getHourlySlotStart(
    appointment.slotTime
  )

  const slot =
    slotStatistics.get(slotStart) ||
    createEmptySlotStatistics()

  const isToday =
    appointment.slotDate === getToday()

  const isLive =
    summary.isLive &&
    queueConsistent

  const target = eligiblePatients.find(
    item =>
      String(item._id) ===
      String(appointment._id)
  )

  const isCurrentlyConsulting =
    status === 'consulting' &&
    queueConsistent &&
    String(currentAppointment?._id) ===
      String(appointment._id)

  const canDeterminePosition =
    isLive &&
    doctor.available === true &&
    Boolean(target)

  let patientsAhead = null

  let waitingPatientsAhead = null

  let queuePosition = null

  let isNextEligiblePatient = false

  let predictionMode = 'patient_traffic'

  let queueMessage = ''

  if (isCurrentlyConsulting) {
    patientsAhead = 0

    waitingPatientsAhead = 0

    predictionMode = 'consulting'

    queueMessage =
      'Your consultation is in progress.'

  } else if (!queueConsistent) {
    predictionMode = 'unavailable'

    queueMessage =
      'Queue status requires administrator verification.'

  } else if (status === 'consulting') {
    predictionMode = 'unavailable'

    queueMessage =
      'Your consultation status is being synchronized.'

  } else if (!isToday) {
    queueMessage =
      'Your appointment is booked. Live queue position becomes available on your appointment date.'

  } else if (queue?.status === 'completed') {
    predictionMode = 'unavailable'

    queueMessage =
      'The daily consultation queue has ended. Please contact the hospital.'

  } else if (queue?.status === 'paused') {
    predictionMode = 'unavailable'

    queueMessage =
      'The consultation queue is temporarily paused.'

  } else if (doctor.available !== true) {
    predictionMode = 'unavailable'

    queueMessage =
      'The doctor is currently unavailable.'

  } else if (status === 'waiting' &&
    !hasValidPayment(appointment)) {

    predictionMode = 'payment_pending'

    queueMessage =
      appointment.paymentMethod === 'Cash'

        ? 'Please complete cash payment at the hospital reception.'

        : 'Please complete online payment before consultation.'

  } else if (!isLive) {
    queueMessage =
      'Waiting for the hospital to activate the consultation queue.'

  } else if (canDeterminePosition) {
    // Actual FCFS position based on check-in order.
    const index = eligiblePatients.findIndex(
      item =>
        String(item._id) ===
        String(appointment._id)
    )

    waitingPatientsAhead = index

    // Current consultation is included in the
    // number of patients ahead.
    patientsAhead =
      index + (currentAppointment ? 1 : 0)

    queuePosition = index + 1

    isNextEligiblePatient =
      index === 0

    predictionMode = 'live_fcfs'

    queueMessage =
      isNextEligiblePatient

        ? 'You are first in the eligible waiting queue. Please remain available.'

        : `There are ${patientsAhead} patient(s) ahead of you.`

  } else if (status === 'waiting') {
    predictionMode = 'unavailable'

    queueMessage =
      'The hospital is verifying your consultation eligibility.'

  } else if (!appointment.tokenNumber) {
    queueMessage =
      'Your appointment is booked. The hospital will assign your token.'

  } else {
    queueMessage =
      'Please check in at the hospital during your appointment window and complete payment.'
  }

  const traffic = getTrafficLevel(
    slot.patientCount
  )

  return {
    ...getPatientBasicInfo(
      appointment,
      doctor.name
    ),

    ...noTimePredictions(),

    doctorAvailable:
      doctor.available === true,

    queueConsistent,

    isLive,

    dailyQueueStatus:
      queue?.status || 'scheduled',

    currentToken:
      queueConsistent
        ? formatToken(
            currentAppointment?.tokenNumber
          )
        : null,

    // Outstanding appointments in patient's window.
    patientCount:
      slot.patientCount,

    slotPatientCount:
      slot.patientCount,

    slotWaitingCount:
      slot.waitingCount,

    slotEligibleWaitingCount:
      slot.eligibleWaitingCount,

    slotCompletedCount:
      slot.completedCount,

    slotConsultingCount:
      slot.consultingCount,

    // Doctor's entire daily queue.
    totalWaitingPatients:
      summary.waitingPatients,

    totalEligibleWaitingPatients:
      summary.eligibleWaitingPatients,

    // Actual position, not estimated time.
    patientsAhead,

    patientsAheadNow:
      patientsAhead,

    waitingPatientsAhead,

    queuePosition,

    isNextEligiblePatient,

    isEligible:
      canDeterminePosition,

    traffic,

    trafficLabel:
      getTrafficLabel(traffic),

    predictionMode,

    queueMessage,

    estimateReason:
      queueMessage,

    averageConsultationMinutes: null,

    lastUpdated:
      new Date(now).toISOString()
  }
}

// ============================================
// AUTHENTICATED PATIENT QUEUE API
// ============================================

const getPatientQueue = async (
  appointmentId,
  userId
) => {
  if (!mongoose.isValidObjectId(appointmentId)) {
    throw createQueueError(
      'Invalid appointment ID'
    )
  }

  if (!userId) {
    throw createQueueError(
      'Authentication required',
      401
    )
  }

  const session = await mongoose.startSession()

  let response

  try {
    await session.withTransaction(async () => {
      // Patient can access only their own appointment.
      const appointment =
        await appointmentModel.findOne({
          _id: appointmentId,
          userId: String(userId)
        })
          .session(session)
          .lean()

      if (!appointment) {
        throw createQueueError(
          'Appointment not found',
          404
        )
      }

      if (!isActiveAppointment(appointment)) {
        response =
          getTerminalPatientResponse(
            appointment
          )

        return
      }

      // Load the patient's appointment and queue
      // using the same database snapshot.
      const data = await getQueueData(
        appointment.docId,
        appointment.slotDate,
        {
          session,
          includeAnalytics: false
        }
      )

      response = buildPatientQueueResponse(
        appointment,
        data
      )
    }, {
      readConcern: {
        level: 'snapshot'
      },

      readPreference: 'primary'
    })

    return response

  } finally {
    await session.endSession()
  }
}

// ============================================
// EXPORT SMARTQUEUE SERVICES
// ============================================

export {
  getToday,
  isValidDate,
  timeToMinutes,
  minutesToTime,
  getSlotTimestamp,
  getMaximumBookingDate,

  formatToken,
  getQueueStatus,
  isActiveAppointment,

  hasValidPayment,
  isEligiblePatient,
  compareFCFS,
  getEligiblePatients,

  getTrafficLevel,
  getTrafficLabel,

  getHourlySlotStart,
  getHourlySlotDetails,
  getHourlySlotStatistics,
  getHourlyPatientCount,
  isValidHourlySlot,
  getSlotCapacity,

  getAverageConsultationTime,

  assignToken,

  getQueueData,
  getQueueSnapshot,

  getPublicQueue,
  getPatientQueue,

  OPENING_MINUTES,
  CLOSING_MINUTES,
  SLOT_INTERVAL,
  MAX_PATIENTS_PER_SLOT
}