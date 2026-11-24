import jwt from 'jsonwebtoken'

const authAdmin = async (req, res, next) => {

  try {

    const { atoken } = req.headers


    // Validate server configuration
    if (
      !process.env.JWT_SECRET ||
      !process.env.ADMIN_EMAIL
    ) {

      console.error(
        'ADMIN AUTH: Missing environment configuration'
      )

      return res.status(500).json({
        success: false,
        message: 'Authentication service unavailable'
      })

    }


    // Validate admin token
    if (
      typeof atoken !== 'string' ||
      !atoken.trim()
    ) {

      return res.status(401).json({
        success: false,
        message: 'Not Authorized. Login Again'
      })

    }


    // Verify JWT signature and expiration
    const decoded = jwt.verify(

      atoken.trim(),

      process.env.JWT_SECRET,

      {
        algorithms: ['HS256'],
        maxAge: '8h'
      }

    )


    // Validate decoded token
    if (
      !decoded ||
      typeof decoded !== 'object'
    ) {

      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token'
      })

    }


    // Mandatory admin role verification
    if (decoded.role !== 'admin') {

      return res.status(403).json({
        success: false,
        message: 'Admin access required. Please login again.'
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


    // Verify admin identity
    if (
      typeof decoded.email !== 'string' ||
      decoded.email !== process.env.ADMIN_EMAIL
    ) {

      return res.status(403).json({
        success: false,
        message: 'Admin access required'
      })

    }


    // Store authenticated admin information
    req.adminEmail = decoded.email

    req.role = 'admin'


    next()


  } catch (error) {


    // Handle expired tokens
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


    // Handle unexpected errors
    console.error(
      'ADMIN AUTH ERROR:',
      error.name
    )

    return res.status(500).json({
      success: false,
      message: 'Authentication service unavailable'
    })

  }

}

export default authAdmin