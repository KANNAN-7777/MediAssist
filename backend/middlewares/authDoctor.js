import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

import doctorModel from '../models/doctorModel.js'

const authDoctor = async (req, res, next) => {

  try {

    const { dtoken } = req.headers


    // Validate server configuration
    if (!process.env.JWT_SECRET) {

      console.error(
        'DOCTOR AUTH: JWT_SECRET is missing'
      )

      return res.status(500).json({
        success: false,
        message: 'Authentication service unavailable'
      })

    }


    // Validate authentication token
    if (
      typeof dtoken !== 'string' ||
      !dtoken.trim()
    ) {

      return res.status(401).json({
        success: false,
        message: 'Not Authorized. Login Again'
      })

    }


    // Verify JWT signature and expiration
    const decoded = jwt.verify(

      dtoken.trim(),

      process.env.JWT_SECRET,

      {
        algorithms: ['HS256'],
        maxAge: '24h'
      }

    )


    // Validate JWT payload
    if (
      !decoded ||
      typeof decoded !== 'object'
    ) {

      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token'
      })

    }


    // Mandatory doctor role verification
    if (decoded.role !== 'doctor') {

      return res.status(403).json({
        success: false,
        message: 'Doctor access required. Please login again.'
      })

    }


    // Mandatory token expiration validation
    if (
      !Number.isSafeInteger(decoded.exp) ||
      !Number.isSafeInteger(decoded.iat) ||
      decoded.exp <= decoded.iat ||
      decoded.iat > Math.floor(Date.now() / 1000)
    ) {

      return res.status(401).json({
        success: false,
        message: 'Invalid session. Please login again.'
      })

    }


    // Validate doctor ID
    if (
      typeof decoded.id !== 'string' ||
      !mongoose.isValidObjectId(decoded.id)
    ) {

      return res.status(401).json({
        success: false,
        message: 'Invalid doctor ID'
      })

    }


    // Verify doctor exists in database
    const doctor = await doctorModel

      .findById(decoded.id)

      .select('_id')

      .lean()


    if (!doctor) {

      return res.status(401).json({
        success: false,
        message: 'Doctor not found'
      })

    }


    // Store authenticated doctor identity
    req.doctorId = doctor._id.toString()

    req.role = 'doctor'


    next()


  } catch (error) {


    // Handle expired token
    if (error.name === 'TokenExpiredError') {

      return res.status(401).json({
        success: false,
        message: 'Session expired. Please login again'
      })

    }


    // Handle invalid JWT
    if (
      error.name === 'JsonWebTokenError' ||
      error.name === 'NotBeforeError'
    ) {

      return res.status(401).json({
        success: false,
        message: 'Not Authorized. Login Again'
      })

    }


    // Handle unexpected server errors
    console.error(
      'DOCTOR AUTH ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Authentication service unavailable'
    })

  }

}

export default authDoctor