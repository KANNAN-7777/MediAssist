import mongoose from 'mongoose'

import appointmentModel from '../models/appointmentModel.js'
import queueModel from '../models/queueModel.js'
import doctorModel from '../models/doctorModel.js'

import {
  getToday,
  isValidDate,
  getSlotTimestamp,
  getQueueStatus,
  formatToken,
  assignToken,
  getPublicQueue,
  getPatientQueue,
  getHourlySlotStart,
  getHourlySlotDetails,
  getHourlySlotStatistics,
  getHourlyPatientCount,
  getSlotCapacity,
  getTrafficLevel,
  getTrafficLabel,
  isActiveAppointment,
  OPENING_MINUTES,
  CLOSING_MINUTES,
  SLOT_INTERVAL,
  minutesToTime
} from '../services/queueService.js'


// ============================================
// CONFIGURATION
// ============================================

const MINUTE = 60000
const NO_SHOW_GRACE_MINUTES = 15


// ============================================
// ERROR HANDLING
// ============================================

const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message:
        'Queue updated by another request. Please refresh and retry.'
    })
  }

  if (
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return res.status(error.status).json({
      success: false,
      message: error.message
    })
  }

  console.error(
    'SMARTQUEUE ERROR:',
    error.name,
    error.message
  )

  return res.status(500).json({
    success: false,
    message: 'Unable to process queue request'
  })
}

const fail = (message, status = 400) => {
  const error = new Error(message)
  error.status = status
  throw error
}


// ============================================
// ADMIN AUTHENTICATION
// ============================================

const getAdminIdentity = req => {
  const adminEmail = req.adminEmail

  if (
    typeof adminEmail !== 'string' ||
    !adminEmail.trim()
  ) {
    fail('Admin authentication required', 401)
  }

  return adminEmail.trim()
}


// ============================================
// VALIDATE QUEUE
// ============================================

const validateQueue = (docId, slotDate) => {
  if (
    typeof docId !== 'string' ||
    !mongoose.isValidObjectId(docId)
  ) {
    fail('Invalid doctor ID')
  }

  if (!isValidDate(slotDate)) {
    fail('Invalid appointment date')
  }
}


// ============================================
// REAL-TIME SOCKET.IO NOTIFICATIONS
// ============================================

// Notifications are emitted only after the
// MongoDB transaction has successfully committed.
//
// Clients receive a notification and fetch the
// latest actual data from the backend.
//
// No patient identity or payment information
// is included in public socket notifications.

const notifyQueueUpdate = (
  req,
  docId,
  slotDate,
  event
) => {
  try {
    const io = req.app.get('io')

    if (!io) return

    if (
      !mongoose.isValidObjectId(docId) ||
      !isValidDate(slotDate)
    ) {
      return
    }

    const doctorId = String(
      new mongoose.Types.ObjectId(docId)
    )

    const room = `queue:${doctorId}:${slotDate}`

    io.to(room).emit('queue:updated', {
      docId: doctorId,
      slotDate,
      event: 'queue_changed',
      updatedAt: new Date().toISOString()
    })

  } catch (error) {
    console.error(
      'QUEUE NOTIFICATION ERROR:',
      error.name
    )
  }
}


// ============================================
// PUBLIC QUEUE BEFORE BOOKING
// ============================================

const publicQueue = async (req, res) => {
  try {
    const {
      docId,
      slotDate
    } = req.params

    validateQueue(docId, slotDate)

    const doctorId = String(
      new mongoose.Types.ObjectId(docId)
    )

    const data = await getPublicQueue(
      doctorId,
      slotDate
    )

    res.set('Cache-Control', 'no-store')

    return res.json({
      success: true,
      ...data
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// AUTHENTICATED PATIENT QUEUE
// ============================================

const patientQueue = async (req, res) => {
  try {
    const { appointmentId } = req.params

    const userId = req.userId

    if (!userId) {
      fail('Not authorized', 401)
    }

    if (!mongoose.isValidObjectId(appointmentId)) {
      fail('Invalid appointment ID')
    }

    // getPatientQueue validates ownership and
    // reads the appointment inside a snapshot.

    const data = await getPatientQueue(
      appointmentId,
      userId
    )

    res.set('Cache-Control', 'no-store')

    return res.json({
      success: true,
      ...data
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// NO SHOW DEADLINE
// ============================================

const getNoShowDeadline = (
  appointment,
  delayMinutes = 0
) => {
  const slot = getHourlySlotDetails(
    appointment.slotDate,
    appointment.slotTime
  )

  if (!slot) return null

  const validDelay =
    Number.isInteger(delayMinutes) &&
    delayMinutes >= 0 &&
    delayMinutes <= 720

      ? delayMinutes

      : 0

  // The patient has the complete hourly window
  // plus the grace period and clinic delay.

  return (
    slot.endTimestamp +

    NO_SHOW_GRACE_MINUTES * MINUTE +

    validDelay * MINUTE
  )
}


// ============================================
// CONSULTATION ELIGIBILITY
// ============================================

const getEligibility = (
  appointment,
  now = Date.now()
) => {
  const reasons = []

  const status = getQueueStatus(
    appointment
  )

  const bookedAt = getSlotTimestamp(
    appointment.slotDate,
    appointment.slotTime
  )

  const checkedInAt =
    appointment.checkedInAt

      ? new Date(
          appointment.checkedInAt
        ).getTime()

      : null

  // Patient must be waiting.

  if (status !== 'waiting') {
    reasons.push(
      'Patient is not waiting'
    )
  }

  // Unique token required.

  if (
    !Number.isSafeInteger(
      appointment.tokenNumber
    ) ||
    appointment.tokenNumber <= 0
  ) {
    reasons.push(
      'Token is not assigned'
    )
  }

  // Actual hospital check-in required.

  if (
    checkedInAt === null ||
    !Number.isFinite(checkedInAt) ||
    checkedInAt > now
  ) {
    reasons.push(
      'Patient check-in is required'
    )
  }

  // Validate payment method.

  if (
    !['Online', 'Cash'].includes(
      appointment.paymentMethod
    )
  ) {
    reasons.push(
      'Invalid payment method'
    )
  }

  // Payment is compulsory.

  if (appointment.payment !== true) {
    reasons.push(
      appointment.paymentMethod === 'Cash'

        ? 'Cash payment is not confirmed'

        : 'Online payment is pending'
    )
  }

  // Validate appointment time.

  if (!Number.isFinite(bookedAt)) {
    reasons.push(
      'Invalid appointment time'
    )
  }

  if (
    !getHourlySlotDetails(
      appointment.slotDate,
      appointment.slotTime
    )
  ) {
    reasons.push(
      'Invalid appointment window'
    )
  }

  // Only today's appointments can be consulted.

  if (
    appointment.slotDate !== getToday()
  ) {
    reasons.push(
      'Appointment is not scheduled for today'
    )
  }

  const requiresEarlyConsent =
    reasons.length === 0 &&
    bookedAt > now

  return {
    eligible: reasons.length === 0,

    reasons,

    requiresEarlyConsent
  }
}


// ============================================
// FIRST COME FIRST SERVED
// ============================================

const compareFCFS = (a, b) => {
  const arrivalA = new Date(
    a.checkedInAt
  ).getTime()

  const arrivalB = new Date(
    b.checkedInAt
  ).getTime()

  return (
    arrivalA - arrivalB ||

    a.tokenNumber - b.tokenNumber ||

    String(a._id).localeCompare(
      String(b._id)
    )
  )
}

const getEligibleAppointments = (
  appointments,
  now = Date.now()
) => {
  return appointments
    .filter(item =>
      getEligibility(item, now).eligible
    )
    .sort(compareFCFS)
}


// ============================================
// MANAGEMENT HOURLY STATISTICS
// ============================================

// Admin and doctor can view every hourly window,
// including windows that have already started.
//
// The patient booking screen only displays
// upcoming appointment windows.

const buildManagementHourlySlots = (
  appointments,
  slotDate,
  delayMinutes,
  now
) => {
  const statistics =
    getHourlySlotStatistics(
      appointments,
      now
    )

  const capacity = getSlotCapacity()

  const slots = []

  for (
    let minute = OPENING_MINUTES;
    minute < CLOSING_MINUTES;
    minute += SLOT_INTERVAL
  ) {
    const slotTime =
      minutesToTime(minute)

    const details =
      getHourlySlotDetails(
        slotDate,
        slotTime
      )

    if (!details) continue

    const counts =
      statistics.get(minute)

    const patientCount =
      counts?.patientCount ?? 0

    const traffic =
      getTrafficLevel(patientCount)

    let windowStatus = 'upcoming'

    if (
      now >= details.endTimestamp
    ) {
      windowStatus = 'ended'

    } else if (
      now >= details.startTimestamp
    ) {
      windowStatus = 'current'
    }

    const noShowDeadline =
      getNoShowDeadline(
        {
          slotDate,
          slotTime
        },
        delayMinutes
      )

    slots.push({
      slotTime: details.slotTime,

      endTime: details.endTime,

      displayRange:
        details.displayRange,

      displayTime:
        details.displayTime,

      displayEndTime:
        details.displayEndTime,

      startAt:
        new Date(
          details.startTimestamp
        ).toISOString(),

      endAt:
        new Date(
          details.endTimestamp
        ).toISOString(),

      windowStatus,

      totalBooked:
        counts?.totalBooked ?? 0,

      patientCount,

      scheduledCount:
        counts?.scheduledCount ?? 0,

      checkedInCount:
        counts?.checkedInCount ?? 0,

      waitingCount:
        counts?.waitingCount ?? 0,

      eligibleWaitingCount:
        counts?.eligibleWaitingCount ?? 0,

      paymentPendingCount:
        counts?.paymentPendingCount ?? 0,

      consultingCount:
        counts?.consultingCount ?? 0,

      completedCount:
        counts?.completedCount ?? 0,

      cancelledCount:
        counts?.cancelledCount ?? 0,

      noShowCount:
        counts?.noShowCount ?? 0,

      traffic,

      trafficLabel:
        getTrafficLabel(traffic),

      capacity,

      remainingCapacity:
        Math.max(
          0,
          capacity - patientCount
        ),

      isFull:
        patientCount >= capacity,

      noShowEligibleAt:

        Number.isFinite(noShowDeadline)

          ? new Date(
              noShowDeadline
            ).toISOString()

          : null
    })
  }

  return slots
}


// ============================================
// ADMIN AND DOCTOR QUEUE INFORMATION
// ============================================

const getManagementQueue = async (
  docId,
  slotDate
) => {
  validateQueue(
    docId,
    slotDate
  )

  const doctorId = String(
    new mongoose.Types.ObjectId(docId)
  )

  // Public booking information.

  const session =
    await mongoose.startSession()

  let response

  try {
    await session.withTransaction(async () => {
      const summary = await getPublicQueue(
  doctorId,
  slotDate,
  { session }
)

      // Read management records from
      // one consistent database snapshot.

      const doctor =
        await doctorModel
          .findById(doctorId)
          .select('name available')
          .session(session)
          .lean()

      if (!doctor) {
        fail('Doctor not found', 404)
      }

      const queue =
        await queueModel.findOne({
          docId: doctorId,
          slotDate
        })
          .session(session)
          .lean()

      const appointments =
        await appointmentModel.find({
          docId: doctorId,
          slotDate
        })
          .select(
            'userData.name slotDate slotTime ' +
            'tokenNumber queueStatus cancelled ' +
            'isCompleted payment paymentMethod ' +
            'amount checkedInAt ' +
            'consultationStartedAt ' +
            'consultationCompletedAt ' +
            'consultationDuration ' +
            'cashPaymentConfirmedAt ' +
            'cashAmountReceived noShowAt ' +
            'restoredFromNoShow restoredAt ' +
            'lateCheckIn earlyConsultation ' +
            'earlyConsent'
          )
          .session(session)
          .lean()

      const now = Date.now()

      const activeAppointments =
        appointments.filter(
          isActiveAppointment
        )

      const consulting =
        activeAppointments.filter(
          item =>
            getQueueStatus(item) ===
              'consulting'
        )

      const currentAppointment =
        consulting.find(item =>
          String(item._id) ===
          String(queue?.currentAppointmentId)
        )

      const queueConsistent =
        consulting.length === 0

          ? !queue?.currentAppointmentId

          : consulting.length === 1 &&
            Boolean(currentAppointment)

      const queueStatus =
        queue?.status || 'scheduled'

      const isLive =
        slotDate === getToday() &&
        queueStatus === 'active' &&
        queueConsistent

      const eligiblePatients =
        getEligibleAppointments(
          appointments,
          now
        )

      const nextPatient =
        isLive &&
        doctor.available === true

          ? eligiblePatients[0] || null

          : null

      const delayMinutes =
        queue?.delayMinutes ?? 0

      const hourlySlots =
        buildManagementHourlySlots(
          appointments,
          slotDate,
          delayMinutes,
          now
        )

      const countStatus = status =>
        appointments.filter(
          item =>
            getQueueStatus(item) === status
        ).length

      // Sort records by booked time.
      // Actual FCFS order remains separate.

      appointments.sort((a, b) =>
        (
          getSlotTimestamp(
            slotDate,
            a.slotTime
          ) ?? Number.MAX_SAFE_INTEGER
        ) -

        (
          getSlotTimestamp(
            slotDate,
            b.slotTime
          ) ?? Number.MAX_SAFE_INTEGER
        ) ||

        String(a._id).localeCompare(
          String(b._id)
        )
      )

      const currentStartedAt =
        currentAppointment?.consultationStartedAt

          ? new Date(
              currentAppointment.consultationStartedAt
            ).getTime()

          : null

      const elapsedMinutes =
        Number.isFinite(currentStartedAt) &&
        currentStartedAt <= now

          ? Math.floor(
              (now - currentStartedAt) / MINUTE
            )

          : null

      response = {
        ...summary,

        doctorId,

        doctorName: doctor.name,

        doctorAvailable:
          doctor.available === true,

        slotDate,

        queueStatus,

        queueConsistent,

        isLive,

        delayMinutes,

        currentToken:
          formatToken(
            currentAppointment?.tokenNumber
          ),

        totalAppointments:
          appointments.length -
          countStatus('cancelled'),

        activePatients:
          activeAppointments.length,

        waitingPatients:
          countStatus('waiting'),

        eligibleWaitingPatients:
          isLive
            ? eligiblePatients.length
            : 0,

        upcomingAppointments:
          countStatus('scheduled'),

        notArrivedPatients:
          countStatus('scheduled'),

        consultingPatients:
          consulting.length,

        completedPatients:
          countStatus('completed'),

        cancelledPatients:
          countStatus('cancelled'),

        noShowPatients:
          countStatus('no_show'),

        paymentPendingPatients:
          activeAppointments.filter(
            item =>
              getQueueStatus(item) ===
                'waiting' &&
              item.payment !== true
          ).length,

        currentConsultationElapsedMinutes:
          elapsedMinutes,

        currentConsultationRemainingMinutes:
          null,

        nextEligibleAppointmentId:
          nextPatient?._id || null,

        nextEligibleToken:
          formatToken(
            nextPatient?.tokenNumber
          ),

        // All hourly windows for admin/doctor.
        hourlySlots,

        slotInterval:
          SLOT_INTERVAL,

        slotCapacity:
          getSlotCapacity(),

        appointments:
          appointments.map(item => {

            const status =
              getQueueStatus(item)

            const eligibility =
              getEligibility(item, now)

            const slot =
              getHourlySlotDetails(
                item.slotDate,
                item.slotTime
              )

            const noShowDeadline =
              getNoShowDeadline(
                item,
                delayMinutes
              )

            const noShowEligible =
              isLive &&
              status === 'scheduled' &&
              !item.checkedInAt &&
              Number.isFinite(noShowDeadline) &&
              now >= noShowDeadline

            return {
              appointmentId:
                item._id,

              patientName:
                item.userData?.name ||
                'Patient',

              slotDate,

              slotTime:
                item.slotTime,

              slotStartTime:
                slot?.slotTime || null,

              slotEndTime:
                slot?.endTime || null,

              bookedWindow:
                slot?.displayRange ||
                item.slotTime,

              tokenNumber:
                item.tokenNumber ?? null,

              token:
                formatToken(
                  item.tokenNumber
                ),

              status,

              payment:
                item.payment === true,

              paymentMethod:
                item.paymentMethod,

              amount:
                item.amount,

              checkedInAt:
                item.checkedInAt,

              cashPaymentConfirmedAt:
                item.cashPaymentConfirmedAt,

              cashAmountReceived:
                item.cashAmountReceived,

              noShowAt:
                item.noShowAt,

              noShowEligible,

              noShowEligibleAt:

                Number.isFinite(noShowDeadline)

                  ? new Date(
                      noShowDeadline
                    ).toISOString()

                  : null,

              restoredFromNoShow:
                item.restoredFromNoShow === true,

              restoredAt:
                item.restoredAt,

              lateCheckIn:
                item.lateCheckIn === true,

              earlyConsultation:
                item.earlyConsultation === true,

              earlyConsent:
                item.earlyConsent === true,

              consultationStartedAt:
                item.consultationStartedAt,

              consultationCompletedAt:
                item.consultationCompletedAt,

              consultationDuration:
                item.consultationDuration,

              eligible:
                eligibility.eligible,

              eligibilityReasons:

                status === 'waiting'

                  ? eligibility.reasons

                  : [],

              requiresEarlyConsent:
                eligibility.requiresEarlyConsent,

              isNextEligiblePatient:

                Boolean(nextPatient) &&

                String(nextPatient._id) ===
                  String(item._id)
            }
          }),

        lastUpdated:
          new Date(now).toISOString()
      }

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
// ADMIN QUEUE VIEW
// ============================================

const adminQueue = async (req, res) => {
  try {
    getAdminIdentity(req)

    const {
      docId,
      slotDate
    } = req.params

    const data = await getManagementQueue(
      docId,
      slotDate
    )

    res.set('Cache-Control', 'no-store')

    return res.json({
      success: true,
      ...data
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// DOCTOR READ-ONLY QUEUE VIEW
// ============================================

const doctorQueue = async (req, res) => {
  try {
    const docId =
      req.doctorId || req.docId

    const { slotDate } =
      req.params

    if (!docId) {
      fail('Not authorized', 401)
    }

    const data =
      await getManagementQueue(
        String(docId),
        slotDate
      )

    res.set('Cache-Control', 'no-store')

    return res.json({
      success: true,
      ...data
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// ASSIGN UNIQUE PATIENT TOKEN
// ============================================

const assignPatientToken = async (
  req,
  res
) => {
  try {
    getAdminIdentity(req)

    const { appointmentId } =
      req.body || {}

    if (
      !mongoose.isValidObjectId(
        appointmentId
      )
    ) {
      fail('Invalid appointment ID')
    }

    const appointment =
      await assignToken(
        appointmentId
      )

    // assignToken returns after transaction commit.

    notifyQueueUpdate(
      req,
      appointment.docId,
      appointment.slotDate,
      'token_assigned'
    )

    return res.json({
      success: true,

      message:
        'Token assigned successfully',

      appointmentId:
        appointment._id,

      tokenNumber:
        appointment.tokenNumber,

      token:
        formatToken(
          appointment.tokenNumber
        )
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// TRANSACTION-PROTECTED DAILY QUEUE
// ============================================

const withQueue = async (
  docId,
  slotDate,
  operation
) => {
  validateQueue(
    docId,
    slotDate
  )

  const doctorId = String(
    new mongoose.Types.ObjectId(docId)
  )

  if (slotDate !== getToday()) {
    fail(
      'Consultation controls are available only today'
    )
  }

  const session =
    await mongoose.startSession()

  let result

  try {
    await session.withTransaction(async () => {

      result = null

      // Validate again during transaction retries.

      if (slotDate !== getToday()) {
        fail(
          'Consultation controls are available only today'
        )
      }

      // Lock doctor using the same order as
      // the appointment booking controller.
      //
      // Doctor lock first, daily queue lock second.

      const doctor =
        await doctorModel.findOneAndUpdate(
          {
            _id: doctorId
          },
          {
            $inc: {
              __v: 1
            }
          },
          {
            new: true,
            session
          }
        )
          .select('name available')

      if (!doctor) {
        fail('Doctor not found', 404)
      }

      const queue =
        await queueModel.findOneAndUpdate(
          {
            docId: doctorId,
            slotDate
          },
          {
            $inc: {
              __v: 1
            },

            $setOnInsert: {
              docId: doctorId,
              slotDate,
              lastToken: 0,
              status: 'scheduled',
              defaultConsultationMinutes: 15,
              arrivalBufferMinutes: 15,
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

      // Prevent concurrent consultations,
      // including consultations across dates.

      const consultingAppointments =
        await appointmentModel.find({
          docId: doctorId,

          cancelled: {
            $ne: true
          },

          isCompleted: {
            $ne: true
          },

          queueStatus: 'consulting'
        })
          .select('_id slotDate')
          .session(session)
          .lean()

      if (
        consultingAppointments.length > 1
      ) {
        fail(
          'Multiple active consultations detected. Administrator verification required.',
          409
        )
      }

      const activeConsultation =
        consultingAppointments[0]

      if (
        activeConsultation &&
        activeConsultation.slotDate !==
          slotDate
      ) {
        fail(
          'A consultation from another date is still active. Administrator verification required.',
          409
        )
      }

      // Verify queue pointer consistency.

      if (queue.currentAppointmentId) {
        if (
          !activeConsultation ||

          String(activeConsultation._id) !==
            String(queue.currentAppointmentId)
        ) {
          fail(
            'Queue status is inconsistent. Please verify the current consultation.',
            409
          )
        }

      } else if (activeConsultation) {
        fail(
          'An active consultation exists without a queue reference.',
          409
        )
      }

      result =
        await operation(
          queue,
          session,
          doctor
        )

      await queue.save({
        session
      })

    }, {
      readConcern: {
        level: 'snapshot'
      },

      writeConcern: {
        w: 'majority'
      },

      readPreference: 'primary'
    })

    return result

  } finally {
    await session.endSession()
  }
}


// ============================================
// FIND APPOINTMENT IN SELECTED QUEUE
// ============================================

const findAppointment = async (
  appointmentId,
  queue,
  session
) => {
  if (
    !mongoose.isValidObjectId(
      appointmentId
    )
  ) {
    fail('Invalid appointment ID')
  }

  const appointment =
    await appointmentModel.findOne({
      _id: appointmentId,

      docId:
        String(queue.docId),

      slotDate:
        queue.slotDate
    })
      .session(session)

  if (!appointment) {
    fail('Appointment not found', 404)
  }

  return appointment
}


// ============================================
// FIND NEXT ELIGIBLE FCFS PATIENT
// ============================================

const findNextPatient = async (
  queue,
  session
) => {
  const waitingAppointments =
    await appointmentModel.find({
      docId:
        String(queue.docId),

      slotDate:
        queue.slotDate,

      cancelled: {
        $ne: true
      },

      isCompleted: {
        $ne: true
      },

      queueStatus: 'waiting'
    })
      .session(session)

  const eligiblePatients =
    getEligibleAppointments(
      waitingAppointments
    )

  return eligiblePatients[0] || null
}


// ============================================
// START DAILY LIVE QUEUE
// ============================================

const startQueue = async (req, res) => {
  try {
    getAdminIdentity(req)

    const {
      docId,
      slotDate
    } = req.body || {}

    await withQueue(
      docId,
      slotDate,
      async (
        queue,
        session,
        doctor
      ) => {

        if (doctor.available !== true) {
          fail('Doctor is unavailable')
        }

        if (queue.status !== 'scheduled') {
          fail(
            'Queue has already been started'
          )
        }

        queue.status = 'active'

        queue.startedAt =
          new Date()

        queue.pausedAt = null
      }
    )

    notifyQueueUpdate(
      req,
      docId,
      slotDate,
      'queue_started'
    )

    return res.json({
      success: true,
      message:
        'Live queue started successfully'
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// CHECK NO SHOW RESTORATION CAPACITY
// ============================================

const validateRestoration = async (
  appointment,
  queue,
  session
) => {

  const slotStart = getHourlySlotStart(
    appointment.slotTime
  )

  if (slotStart === null) {
    fail('Invalid consultation window')
  }

  const appointments = await appointmentModel
    .find({
      docId: String(queue.docId),
      slotDate: queue.slotDate
    })
    .select(
      'userId slotTime queueStatus ' +
      'cancelled isCompleted'
    )
    .session(session)
    .lean()

  // Prevent duplicate active appointments.

  const duplicateBooking = appointments.some(
    item =>
      String(item._id) !==
        String(appointment._id) &&

      String(item.userId) ===
        String(appointment.userId) &&

      isActiveAppointment(item) &&

      getHourlySlotStart(item.slotTime) ===
        slotStart
  )

  if (duplicateBooking) {
    fail(
      'Patient already has another active appointment in this window',
      409
    )
  }

}


// ============================================
// NORMAL CHECK-IN AND LATE CHECK-IN
// ============================================

const checkInPatient = async (
  req,
  res
) => {
  try {
    const adminEmail =
      getAdminIdentity(req)

    const {
      docId,
      slotDate,
      appointmentId
    } = req.body || {}

    const result =
      await withQueue(
        docId,
        slotDate,
        async (queue, session) => {

          if (
            queue.status === 'completed'
          ) {
            fail(
              'Daily queue is completed'
            )
          }

          const appointment =
            await findAppointment(
              appointmentId,
              queue,
              session
            )

          const status =
            getQueueStatus(
              appointment
            )

          // Duplicate check-in protection.

          if (status === 'waiting') {
            return {
              alreadyCheckedIn: true,

              token:
                formatToken(
                  appointment.tokenNumber
                ),

              checkedInAt:
                appointment.checkedInAt,

              payment:
                appointment.payment === true,

              patientCountChanged: false
            }
          }

          if (
            ![
              'scheduled',
              'no_show'
            ].includes(status)
          ) {
            fail(
              'Patient cannot check in'
            )
          }

          const slot =
            getHourlySlotDetails(
              appointment.slotDate,
              appointment.slotTime
            )

          if (!slot) {
            fail(
              'Invalid appointment window'
            )
          }

          const restoredFromNoShow =
            status === 'no_show'

          // Restore only when clinic
          // capacity is available.

          if (restoredFromNoShow) {
            await validateRestoration(
              appointment,
              queue,
              session
            )
          }

          // Assign a new token only if a
          // restored patient has no token.

          if (
            restoredFromNoShow &&
            appointment.tokenNumber == null
          ) {
            queue.lastToken += 1

            appointment.tokenNumber =
              queue.lastToken

            appointment.tokenAssignedAt =
              new Date()
          }

          if (
            !Number.isSafeInteger(
              appointment.tokenNumber
            ) ||
            appointment.tokenNumber <= 0
          ) {
            fail(
              'Please assign a valid token first'
            )
          }

          const checkedInAt =
            new Date()

          appointment.queueStatus =
            'waiting'

          appointment.checkedInAt =
            checkedInAt

          appointment.checkedInBy =
            adminEmail

          // Arrival within the hourly window
          // is not treated as late.

          appointment.lateCheckIn =

            restoredFromNoShow ||

            checkedInAt.getTime() >=
              slot.endTimestamp

          if (restoredFromNoShow) {
            appointment.restoredFromNoShow =
              true

            appointment.restoredAt =
              checkedInAt

            appointment.restoredBy =
              adminEmail
          }

          // Fresh arrival timestamp means
          // the patient rejoins the FCFS queue
          // according to actual arrival order.

          appointment.consultationStartedAt =
            null

          appointment.consultationStartedBy =
            ''

          appointment.consultationCompletedAt =
            null

          appointment.consultationCompletedBy =
            ''

          appointment.consultationDuration =
            null

          appointment.earlyConsultation =
            false

          appointment.earlyConsent =
            false

          appointment.earlyConsentAt =
            null

          appointment.earlyConsentRecordedBy =
            ''

          appointment.earlyConsentSource =
            ''

          // Existing payment and token
          // information remain preserved.

          await appointment.save({
            session
          })

          return {
            alreadyCheckedIn: false,

            restoredFromNoShow,

            lateCheckIn:
              appointment.lateCheckIn,

            token:
              formatToken(
                appointment.tokenNumber
              ),

            checkedInAt,

            payment:
              appointment.payment === true,

            bookedWindow:
              slot.displayRange,

            patientCountChanged:
              restoredFromNoShow
          }
        }
      )

    if (!result.alreadyCheckedIn) {
      notifyQueueUpdate(
        req,
        docId,
        slotDate,

        result.restoredFromNoShow

          ? 'appointment_restored'

          : 'patient_checked_in'
      )
    }

    return res.json({
      success: true,

      message:

        result.alreadyCheckedIn

          ? 'Patient has already checked in'

          : result.restoredFromNoShow

            ? 'Late check-in successful. Patient added to the FCFS queue.'

            : 'Patient checked in successfully',

      ...result
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// START PATIENT CONSULTATION
// ============================================

const startPatient = async (
  appointment,
  queue,
  session,
  doctor,
  earlyConsent,
  adminEmail
) => {
  if (
    typeof adminEmail !== 'string' ||
    !adminEmail.trim()
  ) {
    fail(
      'Admin authentication required',
      401
    )
  }

  if (queue.status !== 'active') {
    fail(
      'Please activate the queue first'
    )
  }

  if (doctor.available !== true) {
    fail(
      'Doctor is currently unavailable'
    )
  }

  if (queue.currentAppointmentId) {
    fail(
      'Another consultation is already in progress',
      409
    )
  }

  if (typeof earlyConsent !== 'boolean') {
    fail(
      'Invalid early consultation consent'
    )
  }

  // Verify compulsory payment and check-in.

  const eligibility =
    getEligibility(appointment)

  if (!eligibility.eligible) {
    fail(
      eligibility.reasons.join('. ')
    )
  }

  // Verify actual next patient.

  const next =
    await findNextPatient(
      queue,
      session
    )

  if (
    !next ||
    String(next._id) !==
      String(appointment._id)
  ) {
    fail(
      'Please select the next eligible patient in FCFS order',
      409
    )
  }

  // Additional concurrent consultation protection.

  const existingConsultation =
    await appointmentModel.exists({
      docId:
        String(queue.docId),

      cancelled: {
        $ne: true
      },

      isCompleted: {
        $ne: true
      },

      queueStatus: 'consulting'
    })
      .session(session)

  if (existingConsultation) {
    fail(
      'Another consultation is already in progress',
      409
    )
  }

  const bookedAt =
    getSlotTimestamp(
      appointment.slotDate,
      appointment.slotTime
    )

  const startedAt =
    new Date()

  const isEarlyConsultation =
    startedAt.getTime() < bookedAt

  if (
    isEarlyConsultation &&
    earlyConsent !== true
  ) {
    fail(
      'Patient consent is required before starting an early consultation'
    )
  }

  appointment.queueStatus =
    'consulting'

  appointment.consultationStartedAt =
    startedAt

  appointment.consultationStartedBy =
    adminEmail

  appointment.consultationCompletedAt =
    null

  appointment.consultationCompletedBy =
    ''

  appointment.consultationDuration =
    null

  // Record early consultation consent.

  appointment.earlyConsultation =
    isEarlyConsultation

  appointment.earlyConsent =
    isEarlyConsultation &&
    earlyConsent === true

  appointment.earlyConsentAt =

    appointment.earlyConsent

      ? startedAt

      : null

  appointment.earlyConsentRecordedBy =

    appointment.earlyConsent

      ? adminEmail

      : ''

  appointment.earlyConsentSource =

    appointment.earlyConsent

      ? 'admin_confirmed'

      : ''

  // Only one active consultation per doctor.

  queue.currentAppointmentId =
    appointment._id

  await appointment.save({
    session
  })

  return formatToken(
    appointment.tokenNumber
  )
}


// ============================================
// START SELECTED CONSULTATION
// ============================================

const startConsultation = async (
  req,
  res
) => {
  try {
    const adminEmail =
      getAdminIdentity(req)

    const {
      docId,
      slotDate,
      appointmentId,
      earlyConsent = false
    } = req.body || {}

    const token =
      await withQueue(
        docId,
        slotDate,

        async (
          queue,
          session,
          doctor
        ) => {

          const appointment =
            await findAppointment(
              appointmentId,
              queue,
              session
            )

          return await startPatient(
            appointment,
            queue,
            session,
            doctor,
            earlyConsent,
            adminEmail
          )
        }
      )

    notifyQueueUpdate(
      req,
      docId,
      slotDate,
      'consultation_started'
    )

    return res.json({
      success: true,

      message:
        'Consultation started successfully',

      currentToken: token
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// COMPLETE CURRENT CONSULTATION
// ============================================

const completeConsultation = async (
  req,
  res
) => {
  try {
    const adminEmail =
      getAdminIdentity(req)

    const {
      docId,
      slotDate,
      appointmentId,
      callNext = false
    } = req.body || {}

    // Never start another consultation
    // without separate confirmation.

    if (callNext !== false) {
      fail(
        'Complete the current consultation first, then confirm the next patient separately'
      )
    }

    const result =
      await withQueue(
        docId,
        slotDate,

        async (queue, session) => {

          if (
            ![
              'active',
              'paused'
            ].includes(queue.status)
          ) {
            fail(
              'Queue must be active or paused'
            )
          }

          const appointment =
            await findAppointment(
              appointmentId,
              queue,
              session
            )

          if (
            String(queue.currentAppointmentId) !==
              String(appointment._id) ||

            getQueueStatus(appointment) !==
              'consulting'
          ) {
            fail(
              'Patient is not currently consulting',
              409
            )
          }

          const completedAt =
            new Date()

          const startedAt =
            appointment.consultationStartedAt

              ? new Date(
                  appointment.consultationStartedAt
                ).getTime()

              : null

          if (
            startedAt === null ||
            !Number.isFinite(startedAt) ||
            startedAt >
              completedAt.getTime()
          ) {
            fail(
              'Invalid consultation start time'
            )
          }

          const duration =
            (
              completedAt.getTime() -
              startedAt
            ) / MINUTE

          // Store actual consultation duration
          // for internal history and analytics.

          appointment.consultationCompletedAt =
            completedAt

          appointment.consultationCompletedBy =
            adminEmail

          appointment.consultationDuration =
            duration

          appointment.queueStatus =
            'completed'

          appointment.isCompleted =
            true

          queue.currentAppointmentId =
            null

          await appointment.save({
            session
          })

          // Recalculate actual hourly traffic.

          const appointments =
            await appointmentModel.find({
              docId:
                String(queue.docId),

              slotDate:
                queue.slotDate
            })
              .select(
                'slotTime queueStatus ' +
                'cancelled isCompleted'
              )
              .session(session)
              .lean()

          const patientCount =
            getHourlyPatientCount(
              appointments,
              appointment.slotTime
            )

          const traffic =
            getTrafficLevel(
              patientCount
            )

          const slot =
            getHourlySlotDetails(
              appointment.slotDate,
              appointment.slotTime
            )

          const next =
            queue.status === 'active'

              ? await findNextPatient(
                  queue,
                  session
                )

              : null

          return {
            completedToken:
              formatToken(
                appointment.tokenNumber
              ),

            consultationDuration:
              Number(
                duration.toFixed(2)
              ),

            nextToken:
              formatToken(
                next?.tokenNumber
              ),

            nextAppointmentId:
              next?._id || null,

            currentToken: null,

            paymentPending:
              appointment.payment !== true,

            patientCountChanged: true,

            slot: {
              slotTime:
                slot?.slotTime ||
                appointment.slotTime,

              displayRange:
                slot?.displayRange ||
                appointment.slotTime,

              patientCount,

              traffic,

              trafficLabel:
                getTrafficLabel(
                  traffic
                )
            }
          }
        }
      )

    // The completed appointment is now excluded
    // from outstanding patient counts.
    //
    // Notify every connected portal.

    notifyQueueUpdate(
      req,
      docId,
      slotDate,
      'consultation_completed'
    )

    return res.json({
      success: true,

      message:
        'Consultation completed successfully',

      ...result
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// CALL NEXT ELIGIBLE PATIENT
// ============================================

const callNextPatient = async (
  req,
  res
) => {
  try {
    const adminEmail =
      getAdminIdentity(req)

    const {
      docId,
      slotDate,
      appointmentId,
      earlyConsent = false
    } = req.body || {}

    if (
      !mongoose.isValidObjectId(
        appointmentId
      )
    ) {
      fail(
        'Please select and confirm the next eligible patient'
      )
    }

    const token =
      await withQueue(
        docId,
        slotDate,

        async (
          queue,
          session,
          doctor
        ) => {

          if (
            queue.status !== 'active'
          ) {
            fail(
              'Queue is not active'
            )
          }

          if (
            queue.currentAppointmentId
          ) {
            fail(
              'Complete the current consultation first',
              409
            )
          }

          const next =
            await findNextPatient(
              queue,
              session
            )

          if (!next) {
            fail(
              'No eligible checked-in and paid patients are currently waiting'
            )
          }

          // Confirm the exact patient.
          // Never start a different patient
          // if queue order has changed.

          if (
            String(next._id) !==
              String(appointmentId)
          ) {
            fail(
              'Queue order has changed. Please refresh and confirm the next patient again.',
              409
            )
          }

          return await startPatient(
            next,
            queue,
            session,
            doctor,
            earlyConsent,
            adminEmail
          )
        }
      )

    notifyQueueUpdate(
      req,
      docId,
      slotDate,
      'consultation_started'
    )

    return res.json({
      success: true,

      message:
        'Next patient consultation started',

      currentToken: token
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// MARK PATIENT AS NO SHOW
// ============================================

const markNoShow = async (
  req,
  res
) => {
  try {
    const adminEmail =
      getAdminIdentity(req)

    const {
      docId,
      slotDate,
      appointmentId
    } = req.body || {}

    const result =
      await withQueue(
        docId,
        slotDate,

        async (queue, session) => {

          if (
            queue.status !== 'active'
          ) {
            fail(
              'The queue must be active to mark a patient absent'
            )
          }

          const appointment =
            await findAppointment(
              appointmentId,
              queue,
              session
            )

          if (
            getQueueStatus(appointment) !==
              'scheduled' ||

            appointment.checkedInAt
          ) {
            fail(
              'Only patients who have not checked in can be marked absent'
            )
          }

          // Hourly window end + grace period
          // + actual clinic delay.

          const noShowDeadline =
            getNoShowDeadline(
              appointment,
              queue.delayMinutes ?? 0
            )

          if (
            !Number.isFinite(noShowDeadline)
          ) {
            fail(
              'Invalid appointment window'
            )
          }

          if (
            Date.now() < noShowDeadline
          ) {
            fail(
              'The hourly appointment window and grace period have not ended'
            )
          }

          appointment.queueStatus =
            'no_show'

          appointment.noShowAt =
            new Date()

          appointment.noShowBy =
            adminEmail

          // Do not cancel or refund automatically.
          // Preserve payment and token history.

          await appointment.save({
            session
          })

          return {
            appointmentId:
              appointment._id,

            status: 'no_show',

            noShowAt:
              appointment.noShowAt,

            patientCountChanged: true
          }
        }
      )

    notifyQueueUpdate(
      req,
      docId,
      slotDate,
      'patient_no_show'
    )

    return res.json({
      success: true,

      message:
        'Patient marked as no show',

      ...result
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// PAUSE OR RESUME DAILY QUEUE
// ============================================

const updateQueueStatus = async (
  req,
  res
) => {
  try {
    getAdminIdentity(req)

    const {
      docId,
      slotDate,
      status
    } = req.body || {}

    if (
      ![
        'active',
        'paused'
      ].includes(status)
    ) {
      fail(
        'Invalid queue status'
      )
    }

    await withQueue(
      docId,
      slotDate,

      async (
        queue,
        session,
        doctor
      ) => {

        if (status === 'paused') {

          if (
            queue.status !== 'active'
          ) {
            fail(
              'Only an active queue can be paused'
            )
          }

          queue.status =
            'paused'

          queue.pausedAt =
            new Date()

        } else {

          if (
            queue.status !== 'paused'
          ) {
            fail(
              'Only a paused queue can be resumed'
            )
          }

          if (
            doctor.available !== true
          ) {
            fail(
              'Doctor is currently unavailable'
            )
          }

          queue.status =
            'active'

          queue.pausedAt =
            null
        }
      }
    )

    notifyQueueUpdate(
      req,
      docId,
      slotDate,

      status === 'paused'

        ? 'queue_paused'

        : 'queue_resumed'
    )

    return res.json({
      success: true,

      message:

        status === 'paused'

          ? 'Queue paused'

          : 'Queue resumed',

      queueStatus: status
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// UPDATE ACTUAL CLINIC DELAY
// ============================================

// Delay is retained for clinic operations
// and no-show decisions.
//
// It is not used to predict patient waiting time.

const updateQueueDelay = async (
  req,
  res
) => {
  try {
    getAdminIdentity(req)

    const {
      docId,
      slotDate,
      delayMinutes
    } = req.body || {}

    if (
      !Number.isInteger(delayMinutes) ||
      delayMinutes < 0 ||
      delayMinutes > 720
    ) {
      fail(
        'Delay must be between 0 and 720 minutes'
      )
    }

    await withQueue(
      docId,
      slotDate,

      async queue => {

        if (
          queue.status === 'completed'
        ) {
          fail(
            'Daily queue is completed'
          )
        }

        queue.delayMinutes =
          delayMinutes
      }
    )

    notifyQueueUpdate(
      req,
      docId,
      slotDate,
      'clinic_delay_updated'
    )

    return res.json({
      success: true,

      message:
        'Clinic delay updated successfully',

      delayMinutes
    })

  } catch (error) {
    return handleError(res, error)
  }
}


// ============================================
// ADMIN CASH PAYMENT CONFIRMATION
// ============================================

const confirmCashPayment = async (
  req,
  res
) => {
  let session

  try {
    const adminEmail =
      getAdminIdentity(req)

    const {
      appointmentId,
      amountReceived
    } = req.body || {}

    if (
      !mongoose.isValidObjectId(
        appointmentId
      )
    ) {
      fail(
        'Invalid appointment ID'
      )
    }

    if (
      typeof amountReceived !== 'number' ||
      !Number.isFinite(amountReceived) ||
      amountReceived < 0
    ) {
      fail(
        'Invalid cash payment amount'
      )
    }

    session =
      await mongoose.startSession()

    let result

    await session.withTransaction(async () => {

      result = null

      const appointment =
        await appointmentModel
          .findById(appointmentId)
          .session(session)

      if (!appointment) {
        fail(
          'Appointment not found',
          404
        )
      }

      const status =
        getQueueStatus(
          appointment
        )

      if (status === 'cancelled') {
        fail(
          'Cannot confirm payment for a cancelled appointment'
        )
      }

      // Never manually confirm online payments.

      if (
        appointment.paymentMethod !==
          'Cash'
      ) {
        fail(
          'Online payments must be verified through Razorpay'
        )
      }

      if (
        !Number.isFinite(
          appointment.amount
        ) ||

        amountReceived !==
          appointment.amount
      ) {
        fail(
          `The full appointment fee of ₹${appointment.amount} must be collected`
        )
      }

      // Existing successful payment
      // confirmation is idempotent.

      if (appointment.payment === true) {
        result = {
          alreadyConfirmed: true,

          appointmentId:
            appointment._id,

          docId:
            String(appointment.docId),

          slotDate:
            appointment.slotDate,

          payment: true,

          paymentMethod: 'Cash',

          cashAmountReceived:
            appointment.cashAmountReceived ??
            null,

          cashPaymentConfirmedAt:
            appointment.cashPaymentConfirmedAt ||
            null
        }

        return
      }

      if (
        ![
          'scheduled',
          'waiting',
          'completed'
        ].includes(status)
      ) {
        fail(
          'Cash payment cannot be confirmed for this appointment status'
        )
      }

      if (
        appointment.razorpayOrderId ||
        appointment.razorpayPaymentId
      ) {
        fail(
          'Existing online payment information requires administrator verification'
        )
      }

      if (
        appointment.refund === true ||

        (
          appointment.refundStatus &&
          appointment.refundStatus !== 'none'
        )
      ) {
        fail(
          'Existing refund information requires administrator verification'
        )
      }

      // Coordinate with consultation operations.

      await queueModel.findOneAndUpdate(
        {
          docId:
            String(appointment.docId),

          slotDate:
            appointment.slotDate
        },
        {
          $inc: {
            __v: 1
          }
        },
        {
          new: true,
          session
        }
      )

      const confirmedAt =
        new Date()

      appointment.payment =
        true

      appointment.cashAmountReceived =
        amountReceived

      appointment.cashPaymentConfirmedAt =
        confirmedAt

      appointment.cashPaymentConfirmedBy =
        adminEmail

      // Payment confirmation does not
      // change consultation status.
      //
      // Completed appointments remain
      // in appointment history.

      await appointment.save({
        session
      })

      result = {
        alreadyConfirmed: false,

        appointmentId:
          appointment._id,

        docId:
          String(appointment.docId),

        slotDate:
          appointment.slotDate,

        payment: true,

        paymentMethod: 'Cash',

        cashAmountReceived:
          appointment.cashAmountReceived,

        cashPaymentConfirmedAt:
          appointment.cashPaymentConfirmedAt,

        appointmentStatus:
          status
      }

    }, {
      readConcern: {
        level: 'snapshot'
      },

      writeConcern: {
        w: 'majority'
      },

      readPreference: 'primary'
    })

    if (!result.alreadyConfirmed) {
      notifyQueueUpdate(
        req,
        result.docId,
        result.slotDate,
        'cash_payment_confirmed'
      )
    }

    return res.json({
      success: true,

      message:

        result.alreadyConfirmed

          ? 'Cash payment is already confirmed'

          : result.appointmentStatus === 'completed'

            ? 'Outstanding cash payment successfully collected'

            : 'Cash payment confirmed successfully',

      ...result
    })

  } catch (error) {
    return handleError(res, error)

  } finally {
    if (session) {
      await session.endSession()
    }
  }
}


// ============================================
// EXPORT SMARTQUEUE CONTROLLERS
// ============================================

export {
  publicQueue,
  patientQueue,
  adminQueue,
  doctorQueue,

  assignPatientToken,

  startQueue,

  checkInPatient,

  startConsultation,

  completeConsultation,

  callNextPatient,

  markNoShow,

  updateQueueStatus,

  updateQueueDelay,

  confirmCashPayment
}