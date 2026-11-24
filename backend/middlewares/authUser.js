import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

import userModel from '../models/userModel.js'

const authUser = async (req, res, next) => {

  try {

    const token = req.headers.token


    // Validate server configuration
    if (!process.env.JWT_SECRET) {

      console.error(
        'USER AUTH: JWT_SECRET is missing'
      )

      return res.status(500).json({
        success: false,
        message: 'Authentication service unavailable'
      })

    }


    // Validate patient token
    if (
      typeof token !== 'string' ||
      !token.trim()
    ) {

      return res.status(401).json({
        success: false,
        message: 'Not Authorized. Login Again'
      })

    }


    // Verify JWT signature and expiration
    const decoded = jwt.verify(

      token.trim(),

      process.env.JWT_SECRET,

      {
        algorithms: ['HS256'],
        maxAge: '7d'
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


    // Mandatory patient role verification
    if (decoded.role !== 'patient') {

      return res.status(403).json({
        success: false,
        message: 'Patient access required. Please login again.'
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


    // Validate patient ID
    if (
      typeof decoded.id !== 'string' ||
      !mongoose.isValidObjectId(decoded.id)
    ) {

      return res.status(401).json({
        success: false,
        message: 'Invalid user ID'
      })

    }


    // Verify patient exists in database
    const user = await userModel

      .findById(decoded.id)

      .select('_id')

      .lean()


    if (!user) {

      return res.status(401).json({
        success: false,
        message: 'User not found'
      })

    }


    // Store authenticated patient identity
    req.userId = user._id.toString()

    req.role = 'patient'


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
      'USER AUTH ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Authentication service unavailable'
    })

  }

}

export default authUser