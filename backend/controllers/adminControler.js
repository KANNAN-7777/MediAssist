import validator from 'validator'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { v2 as cloudinary } from 'cloudinary'
import mongoose from 'mongoose'

import {
  isValidDate
} from '../services/queueService.js'
import cancelAppointmentService from '../services/cancellationService.js'

import doctorModel from '../models/doctorModel.js'
import appointmentModel from '../models/appointmentModel.js'
import userModel from '../models/userModel.js'

// ==========================================
// REAL-TIME QUEUE NOTIFICATIONS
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
      error.message
    )

  }

}


// ==========================================
// NOTIFY DOCTOR AVAILABILITY CHANGE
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

    const prefix = `queue:${doctorId}:`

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
      error.message
    )

  }

}
// ==========================================
// API TO ADD DOCTOR
// ==========================================

const addDoctor = async (req, res) => {

  try {

    const {
      name,
      email,
      password,
      speciality,
      degree,
      experience,
      about,
      fees,
      address
    } = req.body || {}

    const imageFile = req.file


    // Validate required fields

    const requiredFields = [
      name,
      email,
      password,
      speciality,
      degree,
      experience,
      about,
      address
    ]

    if (
      requiredFields.some(
        value => typeof value !== 'string' || !value.trim()
      ) ||
      fees === undefined
    ) {

      return res.json({
        success: false,
        message: 'Missing Details'
      })

    }


    // Validate doctor image

    if (!imageFile) {

      return res.json({
        success: false,
        message: 'Image is required'
      })

    }


    // Validate email

    const cleanEmail = email.trim().toLowerCase()

    if (!validator.isEmail(cleanEmail)) {

      return res.json({
        success: false,
        message: 'Please enter a valid email'
      })

    }


    // Validate password

    if (password.length < 8) {

      return res.json({
        success: false,
        message: 'Password must contain at least 8 characters'
      })

    }


    // Validate consultation fees


// Validate consultation fees

const feeText = String(fees).trim()

const consultationFees = Number(feeText)

const amountInPaise = Math.round(
  consultationFees * 100
)

if (
  !/^\d+(\.\d{1,2})?$/.test(feeText) ||
  !Number.isFinite(consultationFees) ||
  consultationFees <= 0 ||
  !Number.isSafeInteger(amountInPaise) ||
  amountInPaise <= 0
) {
  return res.json({
    success: false,
    message: 'Please enter valid consultation fees with a maximum of two decimal places'
  })
}

    // ==========================================
    // CLINIC LOCATION VALIDATION
    // ==========================================

    let clinicAddress

    try {

      const parsedAddress = JSON.parse(address)

      if (
        !parsedAddress ||
        typeof parsedAddress.line1 !== 'string' ||
        typeof parsedAddress.line2 !== 'string' ||
        !parsedAddress.line1.trim() ||
        !parsedAddress.line2.trim()
      ) {

        return res.json({
          success: false,
          message: 'Please enter a valid clinic address'
        })

      }


      // Store clinic address

      clinicAddress = {

        line1: parsedAddress.line1.trim(),

        line2: parsedAddress.line2.trim()

      }


      // Retrieve GPS coordinates

      const latitude = parsedAddress.latitude

      const longitude = parsedAddress.longitude


      // Check whether coordinates are provided

      const coordinatesProvided =
        latitude !== undefined ||
        longitude !== undefined


      // Validate optional coordinates

      if (coordinatesProvided) {

        if (
          typeof latitude !== 'number' ||
          typeof longitude !== 'number' ||
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          Math.abs(latitude) > 90 ||
          Math.abs(longitude) > 180
        ) {

          return res.json({
            success: false,
            message: 'Invalid clinic coordinates'
          })

        }


        // Store exact clinic location

        clinicAddress.latitude = latitude

        clinicAddress.longitude = longitude

      }

    } catch (error) {

      return res.json({
        success: false,
        message: 'Invalid clinic address format'
      })

    }


    // Check whether doctor already exists

    const existingDoctor = await doctorModel.findOne({

      email: cleanEmail

    })

    if (existingDoctor) {

      return res.json({
        success: false,
        message: 'Doctor with this email already exists'
      })

    }


    // Hash doctor password

    const hashedPassword = await bcrypt.hash(

      password,

      10

    )


    // Upload doctor image to Cloudinary

    const imageUpload = await cloudinary.uploader.upload(

      imageFile.path

    )

    const imageUrl = imageUpload.secure_url


    // Prepare doctor information

    const doctorData = {

      name: name.trim(),

      email: cleanEmail,

      password: hashedPassword,

      image: imageUrl,

      speciality: speciality.trim(),

      degree: degree.trim(),

      experience: experience.trim(),

      about: about.trim(),

      fees: consultationFees,

      address: clinicAddress,

      available: true,

      slots_booked: {},

      date: Date.now()

    }


    // Save doctor in MongoDB

    const newDoctor = new doctorModel(doctorData)

    await newDoctor.save()


    return res.json({

      success: true,

      message: 'Doctor added successfully'

    })


  } catch (error) {

    console.error(
      'ADD DOCTOR ERROR:',
      error.name,
      error.code
    )


    // Duplicate email error

    if (error.code === 11000) {

      return res.json({

        success: false,

        message: 'Doctor with this email already exists'

      })

    }


    return res.status(500).json({

      success: false,

      message: 'Unable to add doctor. Please try again.'

    })

  }

}



// ==========================================
// API TO LOGIN ADMIN
// ==========================================

// ==========================================
// API TO LOGIN ADMIN
// ==========================================

const loginAdmin = async (req, res) => {

  try {

    const { email, password } = req.body || {}


    // Validate server configuration
    if (
      !process.env.ADMIN_EMAIL ||
      !process.env.ADMIN_PASSWORD ||
      !process.env.JWT_SECRET
    ) {

      console.error(
        'ADMIN LOGIN: Missing environment configuration'
      )

      return res.status(500).json({
        success: false,
        message: 'Authentication service unavailable'
      })

    }


    // Validate login details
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


    // Verify admin credentials
    const isValid =

      email.trim() === process.env.ADMIN_EMAIL &&

      password === process.env.ADMIN_PASSWORD


    if (!isValid) {

      return res.json({
        success: false,
        message: 'Invalid credentials'
      })

    }


    // Generate secure role-based JWT
    const token = jwt.sign(

      {
        email: process.env.ADMIN_EMAIL,

        role: 'admin'
      },

      process.env.JWT_SECRET,

      {
        algorithm: 'HS256',

        expiresIn: '8h'
      }

    )


    return res.json({

      success: true,

      message: 'Admin login successful',

      token

    })


  } catch (error) {

    console.error(
      'ADMIN LOGIN ERROR:',
      error.name
    )

    return res.status(500).json({

      success: false,

      message: 'Unable to login. Please try again.'

    })

  }

}



// ==========================================
// API TO GET ALL DOCTORS
// ==========================================

const allDoctors = async (req, res) => {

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
      'ALL DOCTORS ERROR:',
      error.name
    )


    return res.status(500).json({

      success: false,

      message: 'Unable to retrieve doctors'

    })

  }

}


// ==========================================
// API TO CHANGE DOCTOR AVAILABILITY
// ==========================================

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

    // Update doctor availability.

    doctor.available = !doctor.available

    await doctor.save()

    // Notify connected users only after
    // the database update succeeds.

    notifyDoctorAvailability(
      req,
      doctor._id
    )

    return res.json({

      success: true,

      message: doctor.available

        ? 'Doctor is now available'

        : 'Doctor is now unavailable',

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

        message:
          'Doctor information has changed. Please refresh and try again.'

      })

    }

    return res.status(500).json({

      success: false,

      message:
        'Unable to update doctor availability'

    })

  }

}



// ==========================================
// API TO GET ALL APPOINTMENTS FOR ADMIN
// ==========================================

const appointmentsAdmin = async (req, res) => {

  try {

    const appointments = await appointmentModel

      .find({})

      .sort({ date: -1 })


    return res.json({

      success: true,

      appointments

    })


  } catch (error) {

    console.error(
      'ADMIN APPOINTMENTS ERROR:',
      error.name
    )


    return res.status(500).json({

      success: false,

      message: 'Unable to retrieve appointments'

    })

  }

}



// ==========================================
// API TO CANCEL APPOINTMENT BY ADMIN
// ==========================================

const cancelAppointmentAdmin = async (
  req,
  res
) => {

  try {

    const {
      appointmentId
    } = req.body || {}

    if (
      typeof appointmentId !== 'string' ||
      !mongoose.isValidObjectId(
        appointmentId
      )
    ) {

      return res.json({

        success: false,

        message: 'Invalid appointment ID'

      })

    }

    // Use the existing transaction-protected
    // cancellation and refund service.

    const result =
      await cancelAppointmentService({

        appointmentId,

        cancelledBy: 'admin'

      })

    // Cancellation has successfully committed.
    // Retrieve notification information.

    const docId =
      result.queueUpdate?.docId ||
      result.appointment?.docId

    const slotDate =
      result.queueUpdate?.slotDate ||
      result.appointment?.slotDate

    // Notify patient, admin and doctor portals.

    notifyQueueUpdate(

      req,

      docId,

      slotDate

    )

    return res.json({

      success: true,

      message: result.message,

      refundStatus:
        result.appointment?.refundStatus,

      slot:
        result.slot || null,

      lastUpdated:
        new Date().toISOString()

    })

  } catch (error) {

    console.error(

      'ADMIN CANCELLATION ERROR:',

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


// ==========================================
// API TO GET ADMIN DASHBOARD DATA
// ==========================================

const adminDashboard = async (req, res) => {

  try {

    const doctors = await doctorModel.find({})

    const users = await userModel.find({})

    const appointments = await appointmentModel.find({})


    // Cancelled appointments

    const cancelledAppointments = appointments.filter(

      item => item.cancelled

    )


    // Refund-related appointments
    // Preserves the existing dashboard count

    const refunds = appointments.filter(

      item => item.cancelled && item.payment

    )


    // Latest appointments

    const latestAppointments = [...appointments]

      .sort((a, b) => b.date - a.date)

      .slice(0, 5)


    // Dashboard information

    const dashData = {

      doctors: doctors.length,

      users: users.length,

      appointments: appointments.length,

      cancelledAppointments: cancelledAppointments.length,

      refunds: refunds.length,

      latestAppointments

    }


    return res.json({

      success: true,

      dashData

    })


  } catch (error) {

    console.error(

      'ADMIN DASHBOARD ERROR:',

      error.name

    )


    return res.status(500).json({

      success: false,

      message: 'Unable to retrieve dashboard data'

    })

  }

}



// ==========================================
// EXPORT CONTROLLERS
// ==========================================

export {

  addDoctor,

  loginAdmin,

  allDoctors,

  changeAvailable,

  appointmentsAdmin,

  cancelAppointmentAdmin,

  adminDashboard

}