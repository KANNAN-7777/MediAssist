import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

import doctorModel from '../models/doctorModel.js'
import appointmentModel from '../models/appointmentModel.js'

import cancelAppointmentService from '../services/cancellationService.js'
import mongoose from 'mongoose'

import {
  isValidDate
} from '../services/queueService.js'

// API to get all doctors
// ==========================================
// REAL-TIME QUEUE NOTIFICATION
// ==========================================

const notifyQueueUpdate = (
  req,
  docId,
  slotDate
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

    io.to(
      `queue:${doctorId}:${slotDate}`
    ).emit('queue:updated', {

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


// ==========================================
// DOCTOR AVAILABILITY NOTIFICATION
// ==========================================

const notifyDoctorAvailability = (
  req,
  docId
) => {

  try {

    const io = req.app.get('io')

    if (!io) return

    const doctorId = String(
      new mongoose.Types.ObjectId(docId)
    )

    const prefix =
      `queue:${doctorId}:`

    const rooms =
      io.sockets.adapter.rooms

    for (const room of rooms.keys()) {

      if (!room.startsWith(prefix)) {
        continue
      }

      const slotDate =
        room.slice(prefix.length)

      if (!isValidDate(slotDate)) {
        continue
      }

      notifyQueueUpdate(
        req,
        doctorId,
        slotDate
      )

    }

  } catch (error) {

    console.error(
      'AVAILABILITY NOTIFICATION ERROR:',
      error.name
    )

  }

}
// API to get all doctors

const getDoctors = async (req, res) => {
  try {
    const doctors = await doctorModel
      .find({})
      .select('-password')

    return res.json({
      success: true,
      doctors
    })

  } catch (error) {
    console.error(
      'GET DOCTORS ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve doctors'
    })
  }
}
// API to change doctor availability by admin
// API to change doctor availability by admin

const changeAvailable = async (req, res) => {

  try {

    const { docId } = req.body || {}

    if (
      typeof docId !== 'string' ||
      !mongoose.isValidObjectId(docId)
    ) {

      return res.json({
        success: false,
        message: 'Invalid doctor ID'
      })

    }

    const doctor =
      await doctorModel.findById(docId)

    if (!doctor) {

      return res.json({
        success: false,
        message: 'Doctor not found'
      })

    }

    doctor.available = !doctor.available

    await doctor.save()

    // Notify all connected interfaces.

    notifyDoctorAvailability(
      req,
      doctor._id
    )

    return res.json({

      success: true,

      message: 'Availability changed successfully',

      available: doctor.available

    })

  } catch (error) {

    console.error(
      'CHANGE AVAILABILITY ERROR:',
      error.name
    )

    if (error.name === 'VersionError') {

      return res.json({
        success: false,
        message: 'Doctor information changed. Please refresh.'
      })

    }

    return res.status(500).json({

      success: false,

      message: 'Unable to change availability'

    })

  }

}

// API to get doctors for frontend
const doctorList = async (req, res) => {
  try {

    const doctors = await doctorModel
  .find({})
  .select('-password -email -slots_booked -__v')

    return res.json({
      success: true,
      doctors
    })

  } catch (error) {

    console.error(
      'DOCTOR LIST ERROR:',
      error
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve doctors'
    })

  }
}


// API for doctor login
// API for doctor login
const loginDoctor = async (req, res) => {

  try {

    const { email, password } = req.body || {}


    // Validate server configuration
    if (!process.env.JWT_SECRET) {

      console.error(
        'DOCTOR LOGIN: JWT_SECRET is missing'
      )

      return res.status(500).json({
        success: false,
        message: 'Authentication service unavailable'
      })

    }


    // Validate login credentials
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email.trim() ||
      !password
    ) {

      return res.json({
        success: false,
        message: 'Email and password are required'
      })

    }


    // Normalize email
    const cleanEmail = email
      .trim()
      .toLowerCase()


    // Find doctor
    const doctor = await doctorModel.findOne({
      email: cleanEmail
    })


    if (!doctor) {

      return res.json({
        success: false,
        message: 'Invalid credentials'
      })

    }


    // Verify password
    const isMatch = await bcrypt.compare(
      password,
      doctor.password
    )


    if (!isMatch) {

      return res.json({
        success: false,
        message: 'Invalid credentials'
      })

    }


    // Generate secure role-based JWT
    const token = jwt.sign(

      {
        id: doctor._id.toString(),

        role: 'doctor'
      },

      process.env.JWT_SECRET,

      {
        algorithm: 'HS256',

        expiresIn: '24h'
      }

    )


    return res.json({

      success: true,

      message: 'Login successful',

      token

    })


  } catch (error) {

    console.error(
      'DOCTOR LOGIN ERROR:',
      error.name
    )

    return res.status(500).json({

      success: false,

      message: 'Unable to login'

    })

  }

}


// API to get doctor appointments
const doctorAppointments = async (req, res) => {
  try {

    const doctorId = req.doctorId

    if (!doctorId) {

      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })

    }

    // Retrieve only the logged-in doctor's appointments
    // Includes SmartQueue token and consultation fields
    const appointments = await appointmentModel
      .find({
        docId: doctorId
      })
      .sort({
        date: -1
      })

    return res.json({
      success: true,
      appointments
    })

  } catch (error) {

    console.error(
      'DOCTOR APPOINTMENTS ERROR:',
      error
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve appointments'
    })

  }
}


// API to cancel appointment by doctor
// Uses shared SmartQueue cancellation service
// API to cancel appointment by doctor

const cancelAppointmentDoctor = async (
  req,
  res
) => {

  try {

    const doctorId = req.doctorId

    const {
      appointmentId
    } = req.body || {}

    if (
      !doctorId ||
      !mongoose.isValidObjectId(doctorId)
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

    // Shared cancellation service handles
    // ownership, queue status and refunds.

    const result =
      await cancelAppointmentService({

        appointmentId,

        cancelledBy: 'doctor',

        actorId: doctorId

      })

    // Notify connected interfaces only
    // after successful cancellation.

    notifyQueueUpdate(

      req,

      result.queueUpdate?.docId ||
        result.appointment?.docId,

      result.queueUpdate?.slotDate ||
        result.appointment?.slotDate

    )

    return res.json({

      success: true,

      message: result.message,

      refundStatus:
        result.appointment?.refundStatus,

      slot:
        result.slot || null

    })

  } catch (error) {

    console.error(
      'DOCTOR CANCELLATION ERROR:',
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
        'Unable to cancel appointment. Please refresh and verify its status.'

    })

  }

}

// API to get logged-in doctor profile
const doctorProfile = async (req, res) => {
  try {

    const doctorId = req.doctorId

    if (!doctorId) {

      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })

    }

    const doctor = await doctorModel
      .findById(doctorId)
      .select('-password')

    if (!doctor) {

      return res.json({
        success: false,
        message: 'Doctor not found'
      })

    }

    return res.json({
      success: true,
      doctor
    })

  } catch (error) {

    console.error(
      'DOCTOR PROFILE ERROR:',
      error
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve doctor profile'
    })

  }
}


// API to change availability by logged-in doctor
// API to change availability by logged-in doctor

const changeAvailabilityDoctor = async (
  req,
  res
) => {

  try {

    const doctorId = req.doctorId

    if (
      !doctorId ||
      !mongoose.isValidObjectId(doctorId)
    ) {

      return res.status(401).json({

        success: false,

        message: 'Not Authorized'

      })

    }

    const doctor =
      await doctorModel.findById(doctorId)

    if (!doctor) {

      return res.json({

        success: false,

        message: 'Doctor not found'

      })

    }

    doctor.available = !doctor.available

    await doctor.save()

    // Synchronize patient and admin portals.

    notifyDoctorAvailability(
      req,
      doctor._id
    )

    return res.json({

      success: true,

      message: doctor.available

        ? 'You are now available'

        : 'You are now unavailable',

      available: doctor.available

    })

  } catch (error) {

    console.error(
      'DOCTOR AVAILABILITY ERROR:',
      error.name
    )

    if (error.name === 'VersionError') {

      return res.json({

        success: false,

        message:
          'Doctor information changed. Please refresh.'

      })

    }

    return res.status(500).json({

      success: false,

      message:
        'Unable to change availability'

    })

  }

}


// API to update logged-in doctor profile
const updateDoctorProfile = async (req, res) => {
  try {

    const doctorId = req.doctorId

    if (!doctorId) {

      return res.status(401).json({
        success: false,
        message: 'Not Authorized'
      })

    }

    const {
      name,
      degree,
      speciality,
      experience,
      fees,
      address,
      about
    } = req.body

    if (
      !name ||
      !degree ||
      !speciality ||
      !experience ||
      fees === undefined ||
      fees === null ||
      fees === '' ||
      !about
    ) {

      return res.json({
        success: false,
        message: 'Please fill all required details'
      })

    }

  // Validate consultation fee

const feeText = String(fees).trim()

const numericFees = Number(feeText)

const amountInPaise = Math.round(
  numericFees * 100
)

if (
  !/^\d+(\.\d{1,2})?$/.test(feeText) ||
  !Number.isFinite(numericFees) ||
  numericFees <= 0 ||
  !Number.isSafeInteger(amountInPaise) ||
  amountInPaise <= 0
) {

  return res.json({

    success: false,

    message:
      'Please enter a valid consultation fee with a maximum of two decimal places'

  })

}

    const doctor = await doctorModel.findById(
      doctorId
    )

    if (!doctor) {

      return res.json({
        success: false,
        message: 'Doctor not found'
      })

    }

    // Update doctor information
    doctor.name = name
    doctor.degree = degree
    doctor.speciality = speciality
    doctor.experience = experience
    doctor.fees = numericFees
    doctor.about = about


    // Update address and preserve Get Directions coordinates
    if (
      address &&
      typeof address === 'object' &&
      !Array.isArray(address)
    ) {

      const existingAddress = doctor.address || {}

      const updatedAddress = {
        ...existingAddress,

        line1:
          address.line1 ??
          existingAddress.line1 ??
          '',

        line2:
          address.line2 ??
          existingAddress.line2 ??
          ''
      }

      const hasLatitude =
        address.latitude !== undefined

      const hasLongitude =
        address.longitude !== undefined

      // Validate coordinates if supplied
      if (hasLatitude || hasLongitude) {

        if (
          !hasLatitude ||
          !hasLongitude ||
          address.latitude === null ||
          address.longitude === null ||
          address.latitude === '' ||
          address.longitude === ''
        ) {

          return res.json({
            success: false,
            message: 'Both latitude and longitude are required'
          })

        }

        const latitude = Number(
          address.latitude
        )

        const longitude = Number(
          address.longitude
        )

        if (
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {

          return res.json({
            success: false,
            message: 'Invalid location coordinates'
          })

        }

        updatedAddress.latitude = latitude
        updatedAddress.longitude = longitude

      } else {

        // If the address changes without new coordinates,
        // remove old coordinates to avoid incorrect directions.
        const addressChanged =
          updatedAddress.line1 !==
            (existingAddress.line1 || '') ||
          updatedAddress.line2 !==
            (existingAddress.line2 || '')

        if (addressChanged) {

          delete updatedAddress.latitude
          delete updatedAddress.longitude
          delete updatedAddress.lat
          delete updatedAddress.lng

        }

      }

      doctor.address = updatedAddress

    }

    await doctor.save()


    // Get updated doctor information
    const updatedDoctor = await doctorModel
      .findById(doctorId)
      .select('-password')


    // Synchronize doctor information in existing appointments
    // Preserve booked appointment amount and SmartQueue fields
    await appointmentModel.updateMany(
      {
        docId: doctorId
      },
      {
        $set: {
          docData: {
            _id: updatedDoctor._id,
            name: updatedDoctor.name,
            image: updatedDoctor.image,
            speciality: updatedDoctor.speciality,
            degree: updatedDoctor.degree,
            experience: updatedDoctor.experience,
            fees: updatedDoctor.fees,
            address: updatedDoctor.address
          }
        }
      }
    )
notifyDoctorAvailability(
  req,
  doctorId
)
    return res.json({
      success: true,
      message: 'Profile updated successfully',
      doctor: updatedDoctor
    })

  } catch (error) {

    console.error(
      'UPDATE DOCTOR PROFILE ERROR:',
      error
    )

    return res.status(500).json({
      success: false,
      message: 'Unable to update doctor profile'
    })

  }
}


// Export existing doctor APIs
export {
  getDoctors,
  changeAvailable,
  doctorList,
  loginDoctor,
  doctorAppointments,
  cancelAppointmentDoctor,
  doctorProfile,
  changeAvailabilityDoctor,
  updateDoctorProfile
}