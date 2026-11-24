import express from 'express'

// Authentication middleware
import authAdmin from '../middlewares/authAdmin.js'
import authDoctor from '../middlewares/authDoctor.js'
import authUser from '../middlewares/authUser.js'

// SmartQueue controllers
import {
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
} from '../controllers/queueController.js'

const queueRouter = express.Router()


// ============================================
// PREVENT CACHING OF QUEUE INFORMATION
// ============================================

queueRouter.use((req, res, next) => {

  res.set('Cache-Control', 'no-store')

  next()

})


// ============================================
// PUBLIC QUEUE
// ============================================

// View queue information before booking
queueRouter.get(
  '/public/:docId/:slotDate',
  publicQueue
)


// ============================================
// PATIENT QUEUE
// ============================================

// Patient authentication
queueRouter.use(
  '/patient',
  authUser
)

// Personalized appointment tracking
queueRouter.get(
  '/patient/:appointmentId',
  patientQueue
)


// ============================================
// DOCTOR QUEUE — READ ONLY
// ============================================

// Doctor authentication
queueRouter.use(
  '/doctor',
  authDoctor
)

// Doctor can view only their own queue
queueRouter.get(
  '/doctor/:slotDate',
  doctorQueue
)


// ============================================
// ADMIN QUEUE — FULL MANAGEMENT
// ============================================

// Protect ALL admin queue endpoints
queueRouter.use(
  '/admin',
  authAdmin
)

// View selected doctor's daily queue
queueRouter.get(
  '/admin/:docId/:slotDate',
  adminQueue
)

// Assign unique consultation token
queueRouter.post(
  '/admin/assign-token',
  assignPatientToken
)

// Start daily consultation queue
queueRouter.post(
  '/admin/start-queue',
  startQueue
)

// Confirm normal arrival or late arrival
queueRouter.post(
  '/admin/check-in',
  checkInPatient
)

// Confirm cash payment
queueRouter.post(
  '/admin/confirm-cash-payment',
  confirmCashPayment
)

// Start consultation with consent validation
queueRouter.post(
  '/admin/start-consultation',
  startConsultation
)

// Complete consultation and record duration
queueRouter.post(
  '/admin/complete-consultation',
  completeConsultation
)

// Start confirmed next eligible patient
queueRouter.post(
  '/admin/call-next',
  callNextPatient
)

// Mark absent patient
queueRouter.post(
  '/admin/no-show',
  markNoShow
)

// Pause or resume queue
queueRouter.post(
  '/admin/update-status',
  updateQueueStatus
)

// Adjust additional consultation delay
queueRouter.post(
  '/admin/update-delay',
  updateQueueDelay
)


// ============================================
// INVALID QUEUE ENDPOINT
// ============================================

queueRouter.use((req, res) => {

  return res.status(404).json({

    success: false,

    message: 'SmartQueue endpoint not found'

  })

})

export default queueRouter