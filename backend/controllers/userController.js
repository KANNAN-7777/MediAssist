import validator from 'validator'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import mongoose from 'mongoose'
import razorpay from 'razorpay'
import { v2 as cloudinary } from 'cloudinary'

import userModel from '../models/userModel.js'
import appointmentModel from '../models/appointmentModel.js'
import doctorModel from '../models/doctorModel.js'
import queueModel from '../models/queueModel.js'

import cancelAppointmentService from '../services/cancellationService.js'
import confirmCapturedPayment from '../services/paymentService.js'

import {
  getToday,
  isValidDate,
  getMaximumBookingDate,
  isValidHourlySlot,
  getHourlySlotDetails,
  getHourlySlotStart,
  getHourlyPatientCount,
  getSlotCapacity,
  getTrafficLevel,
  getTrafficLabel,
  getQueueStatus,
  isActiveAppointment
} from '../services/queueService.js'


// ============================================
// RAZORPAY CONFIGURATION
// ============================================

const razorpayInstance = new razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
})


// ============================================
// CUSTOM BOOKING ERROR
// ============================================

class BookingError extends Error {
  constructor(message) {
    super(message)
    this.name = 'BookingError'
  }
}


// ============================================
// GENERATE PATIENT AUTHENTICATION TOKEN
// ============================================

const generatePatientToken = userId => {
  if (!process.env.JWT_SECRET) {
    throw new Error('Authentication configuration unavailable')
  }

  return jwt.sign(
    {
      id: String(userId),
      role: 'patient'
    },
    process.env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: '7d'
    }
  )
}


// ============================================
// REAL-TIME QUEUE UPDATE
// ============================================

// Socket.IO will be attached to the Express app
// during the upcoming server integration.
//
// Only doctor ID and date are broadcast.
// Clients fetch the latest actual counts from MongoDB.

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

    const room =
      `queue:${doctorId}:${slotDate}`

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
// USER REGISTRATION
// ============================================

const registerUser = async (req, res) => {
  try {
    const {
      name,
      email,
      password
    } = req.body || {}

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Authentication service unavailable'
      })
    }

    if (
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.json({
        success: false,
        message: 'Missing Details'
      })
    }

    const cleanEmail =
      email.trim().toLowerCase()

    if (!validator.isEmail(cleanEmail)) {
      return res.json({
        success: false,
        message: 'Please enter a valid email'
      })
    }

    if (password.length < 8) {
      return res.json({
        success: false,
        message:
          'Password must contain at least 8 characters'
      })
    }

    if (Buffer.byteLength(password, 'utf8') > 72) {
      return res.json({
        success: false,
        message: 'Password is too long'
      })
    }

    const existingUser =
      await userModel.findOne({
        email: cleanEmail
      })

    if (existingUser) {
      return res.json({
        success: false,
        message: 'User already exists'
      })
    }

    const hashedPassword =
      await bcrypt.hash(password, 10)

    const user = await userModel.create({
      name: name.trim(),
      email: cleanEmail,
      password: hashedPassword
    })

    const token = generatePatientToken(
      user._id
    )

    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token
    })

  } catch (error) {
    console.error(
      'REGISTER ERROR:',
      error.name
    )

    if (error.code === 11000) {
      return res.json({
        success: false,
        message: 'User already exists'
      })
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to register. Please try again.'
    })
  }
}


// ============================================
// USER LOGIN
// ============================================

const loginUser = async (req, res) => {
  try {
    const {
      email,
      password
    } = req.body || {}

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Authentication service unavailable'
      })
    }

    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password ||
      Buffer.byteLength(password, 'utf8') > 72
    ) {
      return res.json({
        success: false,
        message: 'Invalid email or password'
      })
    }

    const cleanEmail =
      email.trim().toLowerCase()

    const user = await userModel.findOne({
      email: cleanEmail
    })

    if (!user) {
      return res.json({
        success: false,
        message: 'Invalid email or password'
      })
    }

    const isMatch = await bcrypt.compare(
      password,
      user.password
    )

    if (!isMatch) {
      return res.json({
        success: false,
        message: 'Invalid email or password'
      })
    }

    const token = generatePatientToken(
      user._id
    )

    return res.json({
      success: true,
      message: 'Login successful',
      token
    })

  } catch (error) {
    console.error(
      'LOGIN ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to login. Please try again.'
    })
  }
}


// ============================================
// GET USER PROFILE
// ============================================

const getProfile = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })
    }

    const userData = await userModel
      .findById(req.userId)
      .select('-password')
      .lean()

    if (!userData) {
      return res.json({
        success: false,
        message: 'User not found'
      })
    }

    return res.json({
      success: true,
      userData
    })

  } catch (error) {
    console.error(
      'PROFILE ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to load user profile'
    })
  }
}


// ============================================
// UPDATE USER PROFILE
// ============================================

const updateProfile = async (req, res) => {
  try {
    const {
      name,
      phone,
      address,
      dob,
      gender
    } = req.body || {}

    const userId = req.userId
    const imageFile = req.file

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })
    }

    if (
      typeof name !== 'string' ||
      typeof phone !== 'string' ||
      !name.trim() ||
      !phone.trim()
    ) {
      return res.json({
        success: false,
        message: 'Name and phone are required'
      })
    }

    let parsedAddress = {
      line1: '',
      line2: ''
    }

    if (address) {
      try {
        const value =
          typeof address === 'string'
            ? JSON.parse(address)
            : address

        if (
          !value ||
          typeof value !== 'object' ||
          Array.isArray(value)
        ) {
          throw new Error('Invalid address')
        }

        parsedAddress = {
          line1:
            typeof value.line1 === 'string'
              ? value.line1.trim()
              : '',

          line2:
            typeof value.line2 === 'string'
              ? value.line2.trim()
              : ''
        }

      } catch {
        return res.json({
          success: false,
          message: 'Invalid address format'
        })
      }
    }

    const updateData = {
      name: name.trim(),
      phone: phone.trim(),
      address: parsedAddress,
      dob: dob || 'Not Selected',
      gender: gender || 'Not Selected'
    }

    if (imageFile) {
      const imageUpload =
        await cloudinary.uploader.upload(
          imageFile.path,
          {
            resource_type: 'image'
          }
        )

      updateData.image =
        imageUpload.secure_url
    }

    const updatedUser =
      await userModel.findByIdAndUpdate(
        userId,
        updateData,
        {
          new: true,
          runValidators: true
        }
      )

    if (!updatedUser) {
      return res.json({
        success: false,
        message: 'User not found'
      })
    }

    return res.json({
      success: true,
      message: 'Profile updated successfully'
    })

  } catch (error) {
    console.error(
      'UPDATE PROFILE ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to update profile'
    })
  }
}


// ============================================
// VALIDATE HOURLY APPOINTMENT WINDOW
// ============================================

const validateBookingWindow = (
  slotDate,
  slotTime
) => {
  if (!isValidDate(slotDate)) {
    throw new BookingError(
      'Invalid appointment date'
    )
  }

  const today = getToday()

  if (slotDate < today) {
    throw new BookingError(
      'Past dates cannot be booked'
    )
  }

  if (
    slotDate > getMaximumBookingDate()
  ) {
    throw new BookingError(
      'Appointments can only be booked within the next 7 days'
    )
  }

  // Only one-hour appointment windows.
  // Examples: 10:00, 11:00, 12:00, 16:00.
  if (!isValidHourlySlot(slotTime)) {
    throw new BookingError(
      'Please select a valid hourly consultation window'
    )
  }

  const slot = getHourlySlotDetails(
    slotDate,
    slotTime
  )

  if (!slot) {
    throw new BookingError(
      'Invalid consultation window'
    )
  }

  if (slot.startTimestamp <= Date.now()) {
    throw new BookingError(
      'This appointment window has already started'
    )
  }

  return slot
}


// ============================================
// PATIENT SNAPSHOT
// ============================================

const createPatientSnapshot = user => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  image: user.image,
  phone: user.phone,
  address: user.address,
  dob: user.dob,
  gender: user.gender
})


// ============================================
// DOCTOR SNAPSHOT
// ============================================

const createDoctorSnapshot = doctor => ({
  _id: doctor._id,
  name: doctor.name,
  image: doctor.image,
  speciality: doctor.speciality,
  degree: doctor.degree,
  experience: doctor.experience,
  about: doctor.about,
  fees: doctor.fees,
  address: doctor.address
})


// ============================================
// BOOK HOURLY APPOINTMENT
// MULTIPLE PATIENTS + ATOMIC CAPACITY VALIDATION
// ============================================

const bookAppointment = async (req, res) => {
  let session

  try {
    const userId = req.userId

    const {
      docId,
      slotDate,
      slotTime,
      paymentMethod
    } = req.body || {}

    // Authentication validation
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })
    }

    // Required booking information
    if (
      !docId ||
      !slotDate ||
      !slotTime ||
      !paymentMethod
    ) {
      throw new BookingError(
        'Missing appointment details'
      )
    }

    // Validate identifiers
    if (
      typeof docId !== 'string' ||
      !mongoose.isValidObjectId(docId) ||
      !mongoose.isValidObjectId(userId)
    ) {
      throw new BookingError(
        'Invalid user or doctor ID'
      )
    }

    // Validate payment method
    if (
      !['Online', 'Cash'].includes(
        paymentMethod
      )
    ) {
      throw new BookingError(
        'Invalid payment method'
      )
    }

    // Use shared hourly slot configuration
    const slot = validateBookingWindow(
      slotDate,
      slotTime
    )

    // Normalize MongoDB identifiers
    const doctorId = String(
      new mongoose.Types.ObjectId(docId)
    )

    const patientId = String(
      new mongoose.Types.ObjectId(userId)
    )

    // Standardized 24-hour format
    // Example: 4:00 PM becomes 16:00
    const normalizedSlotTime =
      slot.slotTime

    const capacity = getSlotCapacity()

    let bookedAppointment = null
    let bookingStatistics = null

    session = await mongoose.startSession()

    // ========================================
    // DATABASE TRANSACTION
    // ========================================

    await session.withTransaction(async () => {

      // Revalidate inside transaction.
      // Important when MongoDB retries a transaction.
      validateBookingWindow(
        slotDate,
        normalizedSlotTime
      )

      // Verify patient account
      const user = await userModel
        .findById(patientId)
        .select('-password')
        .session(session)
        .lean()

      if (!user) {
        throw new BookingError(
          'User not found'
        )
      }

      // ======================================
      // ATOMIC DOCTOR LOCK
      // ======================================

      // This write coordinates simultaneous
      // booking requests for the same doctor.
      //
      // Unlike the old slots_booked system,
      // it does not mark the slot unavailable.

      const doctor =
        await doctorModel.findOneAndUpdate(
          {
            _id: doctorId,
            available: true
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
          .select('-password')
          .lean()

      if (!doctor) {
        throw new BookingError(
          'Doctor not found or currently unavailable'
        )
      }

      // ======================================
      // DAILY QUEUE LOCK
      // ======================================

      // Create the doctor's daily queue when
      // the first patient books.
      //
      // Shared lock coordinates booking,
      // check-in, consultation and cancellation.

      const dailyQueue =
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

      if (!dailyQueue) {
        throw new BookingError(
          'Unable to initialize consultation queue'
        )
      }

      if (dailyQueue.status === 'completed') {
        throw new BookingError(
          'Consultations are completed for this date'
        )
      }

      // ======================================
      // READ CURRENT APPOINTMENTS
      // ======================================

      // MongoDB is the single source of truth.
      // Do not depend on doctor.slots_booked.

      const existingAppointments =
        await appointmentModel
          .find({
            docId: doctorId,
            slotDate,
            cancelled: {
              $ne: true
            }
          })
          .select(
            'userId slotTime queueStatus ' +
            'cancelled isCompleted'
          )
          .session(session)
          .lean()

      // ======================================
      // CHECK QUEUE CONSISTENCY
      // ======================================

      const consultingPatients =
        existingAppointments.filter(
          item =>
            getQueueStatus(item) === 'consulting'
        )

      const queueConsistent =
        consultingPatients.length === 0

          ? !dailyQueue.currentAppointmentId

          : consultingPatients.length === 1 &&
            String(consultingPatients[0]._id) ===
            String(dailyQueue.currentAppointmentId)

      if (!queueConsistent) {
        throw new BookingError(
          'The consultation queue requires administrator verification'
        )
      }

      // ======================================
      // PREVENT DUPLICATE PATIENT BOOKING
      // ======================================

      // Different patients may book the same slot.
      // The same patient cannot accidentally
      // book the same doctor and window twice.

      const selectedSlotStart =
        getHourlySlotStart(
          normalizedSlotTime
        )

      const duplicateBooking =
        existingAppointments.some(item => {
          return (
            String(item.userId) === patientId &&
            isActiveAppointment(item) &&
            getHourlySlotStart(item.slotTime) ===
              selectedSlotStart
          )
        })

      if (duplicateBooking) {
        throw new BookingError(
          'You already have an appointment for this consultation window'
        )
      }

      // ======================================
      // CALCULATE CURRENT PATIENT COUNT
      // ======================================

      const currentPatientCount =
        getHourlyPatientCount(
          existingAppointments,
          normalizedSlotTime
        )

      // Capacity is independent of traffic level.
      //
      // High traffic does not prevent booking
      // unless the configured capacity is reached.

      if (currentPatientCount >= capacity) {
        throw new BookingError(
          'This consultation window has reached clinic capacity. Please select another window.'
        )
      }

      // ======================================
      // VALIDATE CONSULTATION FEE
      // ======================================

      const amount = Number(doctor.fees)

      const amountInPaise = Math.round(
        amount * 100
      )

      if (
        !Number.isFinite(amount) ||
        amount < 0 ||
        !Number.isSafeInteger(amountInPaise) ||
        Math.abs(
          amount * 100 - amountInPaise
        ) > 0.000001 ||
        (
          paymentMethod === 'Online' &&
          amountInPaise <= 0
        )
      ) {
        throw new BookingError(
          'Invalid consultation fee'
        )
      }

      // Recheck booking window immediately
      // before creating the appointment.
      validateBookingWindow(
        slotDate,
        normalizedSlotTime
      )

      // ======================================
      // CREATE APPOINTMENT
      // ======================================

      const createdAppointments =
        await appointmentModel.create(
          [
            {
              userId: patientId,
              docId: doctorId,

              slotDate,
              slotTime: normalizedSlotTime,

              userData:
                createPatientSnapshot(user),

              docData:
                createDoctorSnapshot(doctor),

              amount,
              date: Date.now(),

              // Appointment lifecycle
              cancelled: false,
              isCompleted: false,

              // Payment lifecycle
              payment: false,
              paymentMethod,

              razorpayOrderId: '',
              razorpayPaymentId: '',

              cashPaymentConfirmedAt: null,
              cashPaymentConfirmedBy: '',
              cashAmountReceived: null,

              // Refund lifecycle
              refund: false,
              refundId: '',
              refundStatus: 'none',

              // SmartQueue lifecycle
              tokenNumber: null,
              queueStatus: 'scheduled',

              tokenAssignedAt: null,
              checkedInAt: null,
              checkedInBy: '',

              noShowAt: null,
              noShowBy: '',

              lateCheckIn: false,
              restoredFromNoShow: false,
              restoredAt: null,
              restoredBy: '',

              consultationStartedAt: null,
              consultationCompletedAt: null,
              consultationDuration: null,

              earlyConsultation: false,
              earlyConsent: false
            }
          ],
          {
            session
          }
        )

      bookedAppointment =
        createdAppointments[0]

      // ======================================
      // NEW HOURLY SLOT STATISTICS
      // ======================================

      const updatedPatientCount =
        currentPatientCount + 1

      const traffic = getTrafficLevel(
        updatedPatientCount
      )

      bookingStatistics = {
        docId: doctorId,
        slotDate,

        slotTime: normalizedSlotTime,
        endTime: slot.endTime,

        displayRange:
          slot.displayRange,

        previousPatientCount:
          currentPatientCount,

        patientCount:
          updatedPatientCount,

        traffic,

        trafficLabel:
          getTrafficLabel(traffic),

        capacity,

        remainingCapacity: Math.max(
          0,
          capacity - updatedPatientCount
        ),

        isFull:
          updatedPatientCount >= capacity,

        available:
          updatedPatientCount < capacity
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

    // ========================================
    // TRANSACTION SUCCESS
    // ========================================

    // Broadcast only after MongoDB commits.
    // Never broadcast an unsuccessful booking.

    notifyQueueUpdate(
      req,
      doctorId,
      slotDate,
      'appointment_booked'
    )

    return res.json({
      success: true,

      message: 'Appointment booked successfully',

      appointmentId:
        bookedAppointment._id,

      queueStatus:
        bookedAppointment.queueStatus,

      tokenAssigned: false,

      payment:
        bookedAppointment.payment,

      paymentMethod:
        bookedAppointment.paymentMethod,

      slot: bookingStatistics,

      lastUpdated:
        new Date().toISOString()
    })

  } catch (error) {
    if (error instanceof BookingError) {
      return res.json({
        success: false,
        message: error.message
      })
    }

    if (error.code === 11000) {
      return res.json({
        success: false,
        message:
          'Booking conflict. Please refresh and check your appointments before retrying.'
      })
    }

    console.error(
      'BOOK APPOINTMENT ERROR:',
      error.message
    )

    return res.status(500).json({
      success: false,
      message:
        'Unable to confirm booking. Please check My Appointments before retrying.'
    })

  } finally {
    if (session) {
      await session.endSession()
    }
  }
}


// ============================================
// GET PATIENT APPOINTMENTS
// ============================================

const listAppointment = async (req, res) => {
  try {
    const userId = req.userId

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })
    }

    const appointments =
      await appointmentModel.find({
        userId: String(userId)
      })
        .sort({
          date: -1,
          _id: -1
        })
        .lean()

    // Add hourly window information without
    // modifying existing legacy appointments.


const formattedAppointments =
  appointments.map(item => {

    const slot = getHourlySlotDetails(
      item.slotDate,
      item.slotTime
    )

    const {
      consultationDuration,
      ...patientAppointment
    } = item

    return {

      ...patientAppointment,

      slotStartTime:
        slot?.slotTime || item.slotTime,

      slotEndTime:
        slot?.endTime || null,

      bookedWindow:
        slot?.displayRange ||
        item.slotTime

    }

  })
    return res.json({
      success: true,

      appointments:
        formattedAppointments,

      lastUpdated:
        new Date().toISOString()
    })

  } catch (error) {
    console.error(
      'LIST APPOINTMENTS ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to load appointments'
    })
  }
}


// ============================================
// CANCEL PATIENT APPOINTMENT
// ============================================

// ============================================
// CANCEL PATIENT APPOINTMENT
// ============================================

const cancelAppointment = async (req, res) => {

  try {

    const userId = req.userId

    const {
      appointmentId
    } = req.body || {}

    if (
      !userId ||
      !mongoose.isValidObjectId(userId)
    ) {

      return res.status(401).json({

        success: false,

        message: 'Not Authorized'

      })

    }

    if (
      typeof appointmentId !== 'string' ||
      !mongoose.isValidObjectId(appointmentId)
    ) {

      return res.json({

        success: false,

        message: 'Invalid appointment ID'

      })

    }

    // Shared cancellation service.

    const result =
      await cancelAppointmentService({

        appointmentId,

        cancelledBy: 'patient',

        actorId: userId

      })

    const appointment =
      result.appointment

    // Update connected portals after
    // successful database cancellation.

    notifyQueueUpdate(

      req,

      appointment.docId,

      appointment.slotDate,

      'appointment_cancelled'

    )

    return res.json({

      success: true,

      message: result.message,

      appointmentId:
        appointment._id,

      refundStatus:
        appointment.refundStatus,

      slot:
        result.slot || null,

      lastUpdated:
        new Date().toISOString()

    })

  } catch (error) {

    console.error(
      'PATIENT CANCELLATION ERROR:',
      error.name
    )

    if (
      Number.isInteger(error.status) &&
      error.status >= 400 &&
      error.status < 500
    ) {

      return res.json({

        success: false,

        message: error.message

      })

    }

    return res.status(500).json({

      success: false,

      message:
        'Unable to confirm cancellation. Please refresh and verify your appointment status.'

    })

  }

}


// ============================================
// ONLINE PAYMENT ELIGIBILITY
// ============================================

const getPaymentError = appointment => {
  if (
    getQueueStatus(appointment) ===
      'cancelled'
  ) {
    return 'Appointment is cancelled'
  }

  if (
    appointment.paymentMethod !== 'Online'
  ) {
    return 'This appointment uses cash payment'
  }

  if (appointment.payment === true) {
    return 'Appointment is already paid'
  }

  if (
    appointment.razorpayPaymentId ||
    appointment.refund === true ||
    (
      appointment.refundStatus &&
      appointment.refundStatus !== 'none'
    )
  ) {
    return 'Existing payment or refund requires verification'
  }

  const status =
    getQueueStatus(appointment)

  if (status === 'no_show') {
    return 'Please contact the hospital for Late Check-In'
  }

  if (status === 'consulting') {
    return 'Please contact the hospital regarding your outstanding payment'
  }

  if (
    ![
      'scheduled',
      'waiting',
      'completed'
    ].includes(status)
  ) {
    return 'Appointment is not eligible for payment'
  }

  // Completed unpaid appointments
  // can settle outstanding online fees.

  return null
}


// ============================================
// CREATE RAZORPAY PAYMENT ORDER
// ============================================

const paymentRazorpay = async (req, res) => {
  try {
    const userId = req.userId

    const {
      appointmentId
    } = req.body || {}

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })
    }

    if (
      !mongoose.isValidObjectId(
        appointmentId
      )
    ) {
      return res.json({
        success: false,
        message: 'Invalid appointment ID'
      })
    }

    // Restrict payment to patient's appointment
    const appointment =
      await appointmentModel.findOne({
        _id: appointmentId,
        userId: String(userId)
      })

    if (!appointment) {
      return res.json({
        success: false,
        message: 'Appointment not found'
      })
    }

    const paymentError =
      getPaymentError(appointment)

    if (paymentError) {
      return res.json({
        success: false,
        message: paymentError
      })
    }

    // Server determines the payment amount.
    // Never trust an amount sent by frontend.

    const amount = Math.round(
      Number(appointment.amount) * 100
    )

    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      return res.json({
        success: false,
        message: 'Invalid payment amount'
      })
    }

    // ========================================
    // VALIDATE EXISTING RAZORPAY ORDER
    // ========================================

    const validateOrder = (
      order,
      item
    ) => {
      if (
        !order ||
        order.id !== item.razorpayOrderId ||
        order.amount !== amount ||
        order.currency !== 'INR' ||
        order.receipt !== String(item._id)
      ) {
        throw new Error(
          'Existing payment order requires verification'
        )
      }
    }

    // ========================================
    // REUSE EXISTING PAYMENT ORDER
    // ========================================

    const reuseOrder = async item => {
      const error =
        getPaymentError(item)

      if (error) {
        return res.json({
          success: false,
          message: error
        })
      }

      const order =
        await razorpayInstance.orders.fetch(
          item.razorpayOrderId
        )

      validateOrder(order, item)

      // Prevent duplicate payment.
      if (
        order.status === 'paid' ||
        Number(order.amount_paid) > 0
      ) {
        return res.json({
          success: false,
          message:
            'Payment already received. Please do not pay again until verification is completed.'
        })
      }

      if (
        ![
          'created',
          'attempted'
        ].includes(order.status)
      ) {
        return res.json({
          success: false,
          message:
            'Payment order requires verification'
        })
      }

      // Check latest appointment status
      const latest =
        await appointmentModel.findOne({
          _id: item._id,
          userId: String(userId)
        })

      if (!latest) {
        return res.json({
          success: false,
          message: 'Appointment not found'
        })
      }

      const latestError =
        getPaymentError(latest)

      if (
        latestError ||
        latest.razorpayOrderId !== order.id ||
        latest.amount !== item.amount
      ) {
        return res.json({
          success: false,

          message:
            latestError ||
            'Appointment information has changed. Please refresh.'
        })
      }

      return res.json({
        success: true,
        order,

        isOutstandingPayment:
          getQueueStatus(latest) ===
            'completed'
      })
    }

    if (appointment.razorpayOrderId) {
      return await reuseOrder(
        appointment
      )
    }

    // ========================================
    // CREATE NEW RAZORPAY ORDER
    // ========================================

    const order =
      await razorpayInstance.orders.create({
        amount,
        currency: 'INR',
        receipt: String(appointment._id),
        partial_payment: false
      })

    if (
      !order?.id ||
      order.amount !== amount ||
      order.currency !== 'INR' ||
      order.receipt !== String(appointment._id)
    ) {
      throw new Error(
        'Invalid Razorpay order response'
      )
    }

    // ========================================
    // ATOMIC ORDER PERSISTENCE
    // ========================================

    const updated =
      await appointmentModel.findOneAndUpdate(
        {
          _id: appointmentId,

          userId: String(userId),

          cancelled: {
            $ne: true
          },

          payment: {
            $ne: true
          },

          paymentMethod: 'Online',

          amount: appointment.amount,

          queueStatus: {
            $nin: [
              'cancelled',
              'consulting',
              'no_show'
            ]
          },

          razorpayPaymentId: {
            $in: ['', null]
          },

          razorpayOrderId: {
            $in: ['', null]
          },

          refund: {
            $ne: true
          },

          refundStatus: {
            $in: ['none', null]
          }
        },
        {
          $set: {
            razorpayOrderId: order.id
          }
        },
        {
          new: true,
          runValidators: true
        }
      )

    // Handle simultaneous payment requests
    if (!updated) {
      const latest =
        await appointmentModel.findOne({
          _id: appointmentId,
          userId: String(userId)
        })

      if (!latest) {
        return res.json({
          success: false,
          message: 'Appointment not found'
        })
      }

      const latestError =
        getPaymentError(latest)

      if (latestError) {
        return res.json({
          success: false,
          message: latestError
        })
      }

      if (
        latest.razorpayOrderId &&
        latest.amount === appointment.amount
      ) {
        return await reuseOrder(
          latest
        )
      }

      return res.json({
        success: false,
        message:
          'Appointment information has changed. Please refresh and try again.'
      })
    }

    return res.json({
      success: true,
      order,

      isOutstandingPayment:
        getQueueStatus(updated) ===
          'completed'
    })

  } catch (error) {
    console.error(
      'RAZORPAY ORDER ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,

      message:
        'Unable to create payment order. If you have already paid, please do not pay again until verification.'
    })
  }
}


// ============================================
// VERIFY RAZORPAY PAYMENT
// ============================================

const verifyRazorpay = async (req, res) => {
  try {
    const userId = req.userId

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body || {}

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })
    }

    // Validate Razorpay callback information
    if (
      typeof razorpay_order_id !== 'string' ||
      typeof razorpay_payment_id !== 'string' ||
      !razorpay_order_id.startsWith('order_') ||
      !razorpay_payment_id.startsWith('pay_') ||
      typeof razorpay_signature !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(
        razorpay_signature
      )
    ) {
      return res.json({
        success: false,
        message:
          'Payment details are missing or invalid'
      })
    }

    if (!process.env.RAZORPAY_KEY_SECRET) {
      throw new Error(
        'Razorpay configuration unavailable'
      )
    }

    // Verify stored order ownership
    const appointment =
      await appointmentModel.findOne({
        userId: String(userId),
        razorpayOrderId: razorpay_order_id,
        paymentMethod: 'Online'
      })

    if (!appointment) {
      return res.json({
        success: false,
        message: 'Payment order not found'
      })
    }

    // Generate signature from server-side order ID
    const expectedSignature = crypto
      .createHmac(
        'sha256',
        process.env.RAZORPAY_KEY_SECRET
      )
      .update(
        appointment.razorpayOrderId +
        '|' +
        razorpay_payment_id
      )
      .digest('hex')

    const validSignature =
      crypto.timingSafeEqual(
        Buffer.from(
          expectedSignature,
          'hex'
        ),
        Buffer.from(
          razorpay_signature,
          'hex'
        )
      )

    if (!validSignature) {
      return res.json({
        success: false,
        message: 'Payment verification failed'
      })
    }

    // Confirm actual captured payment from Razorpay
    const result =
      await confirmCapturedPayment({
        orderId:
          appointment.razorpayOrderId,

        paymentId:
          razorpay_payment_id,

        userId:
          String(userId)
      })

    const status =
      getQueueStatus(result)

    const isOutstandingPayment =
      status === 'completed'

    // Payment confirmation changes eligibility,
    // not the total number of booked patients.

    notifyQueueUpdate(
      req,
      result.docId,
      result.slotDate,
      'payment_confirmed'
    )

    return res.json({
      success: true,

      message:

        status === 'cancelled'

          ? 'Payment verified. Cancelled appointment payment recorded.'

          : isOutstandingPayment

            ? 'Outstanding consultation payment verified successfully'

            : 'Payment verified successfully',

      appointmentId:
        result._id,

      payment: true,

      queueStatus:
        status,

      isOutstandingPayment,

      refundStatus:
        result.refundStatus
    })

  } catch (error) {
    console.error(
      'PAYMENT VERIFICATION ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,

      message:
        'Payment could not be confirmed. Please do not pay again until verified.'
    })
  }
}


// ============================================
// EXPORT CONTROLLERS
// ============================================

export {
  registerUser,
  loginUser,
  getProfile,
  updateProfile,
  bookAppointment,
  listAppointment,
  cancelAppointment,
  paymentRazorpay,
  verifyRazorpay
}