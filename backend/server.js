import 'dotenv/config'

import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'

import { createServer } from 'node:http'
import { Server } from 'socket.io'

import connectDB from './config/mongodb.js'
import connectCloudinary from './config/cloudinary.js'

import adminRouter from './routes/adminRoute.js'
import doctorRouter from './routes/doctorRoute.js'
import userRouter from './routes/userRoute.js'
import queueRouter from './routes/queueRoute.js'

import { refundWebhook } from './controllers/refundController.js'

import {
  isValidDate
} from './services/queueService.js'


// ============================================
// EXPRESS APPLICATION
// ============================================

const app = express()

const port = Number(
  process.env.PORT || 4000
)


// ============================================
// CORS CONFIGURATION
// ============================================

// Additional deployed frontend URLs can be
// configured through the environment variable.

const allowedOrigins = new Set([

  'http://localhost:5173',

  'http://localhost:5174',

  'http://127.0.0.1:5173',

  'http://127.0.0.1:5174',

  'https://medi-assist-gabm.vercel.app',

  ...(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)

])

const isAllowedOrigin = origin => {

  // Allow server-to-server requests,
  // including Razorpay webhooks.

  if (!origin) return true

  return allowedOrigins.has(origin)

}

const corsOptions = {

  origin: (origin, callback) => {

    if (isAllowedOrigin(origin)) {

      return callback(null, true)

    }

    return callback(null, false)

  },

  methods: [
    'GET',
    'POST',
    'PUT',
    'PATCH',
    'DELETE',
    'OPTIONS'
  ]

}

app.use(cors(corsOptions))


// ============================================
// CREATE SHARED HTTP SERVER
// ============================================

// Express REST APIs and Socket.IO use
// the same backend server and port.

const httpServer = createServer(app)


// ============================================
// SOCKET.IO REAL-TIME SERVER
// ============================================

const io = new Server(httpServer, {

  cors: corsOptions,

  // Support WebSocket communication and
  // HTTP polling fallback.

  transports: [
    'websocket',
    'polling'
  ],

  // Restrict browser connection origins.

  allowRequest: (req, callback) => {

    callback(
      null,
      isAllowedOrigin(req.headers.origin)
    )

  },

  // Limit individual incoming messages.

  maxHttpBufferSize: 16 * 1024,

  pingInterval: 25000,

  pingTimeout: 20000,

  connectTimeout: 30000,

  serveClient: false

})


// ============================================
// MAKE SOCKET.IO AVAILABLE TO CONTROLLERS
// ============================================

// Controllers can access Socket.IO using:
//
// const io = req.app.get('io')
//
// This matches the notification function
// in userController.js from Step 19.2.

app.set('io', io)


// ============================================
// SMARTQUEUE ROOM CONFIGURATION
// ============================================

const MAX_ROOMS_PER_SOCKET = 20

const MAX_SUBSCRIPTION_EVENTS = 60

const SUBSCRIPTION_WINDOW = 60000


// Validate and normalize queue room details.

const getQueueRoomDetails = payload => {

  if (
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload)
  ) {

    return null

  }

  const { docId, slotDate } = payload

  if (
    typeof docId !== 'string' ||
    !mongoose.isValidObjectId(docId)
  ) {

    return null

  }

  if (!isValidDate(slotDate)) {

    return null

  }

  const doctorId = String(
    new mongoose.Types.ObjectId(docId)
  )

  return {

    docId: doctorId,

    slotDate,

    room: `queue:${doctorId}:${slotDate}`

  }

}


// ============================================
// SOCKET ACKNOWLEDGEMENT HELPER
// ============================================

const acknowledge = (callback, response) => {

  if (typeof callback === 'function') {

    callback(response)

  }

}


// ============================================
// SUBSCRIPTION RATE LIMIT
// ============================================

const allowSubscriptionEvent = socket => {

  const now = Date.now()

  const state = socket.data.subscriptionRate

  if (
    !state ||
    now - state.startedAt >= SUBSCRIPTION_WINDOW
  ) {

    socket.data.subscriptionRate = {

      startedAt: now,

      count: 1

    }

    return true

  }

  if (state.count >= MAX_SUBSCRIPTION_EVENTS) {

    return false

  }

  state.count++

  return true

}


// ============================================
// SOCKET.IO CONNECTION HANDLING
// ============================================

io.on('connection', socket => {

  socket.data.queueRooms = new Set()

  socket.data.subscriptionRate = {

    startedAt: Date.now(),

    count: 0

  }


  // ==========================================
  // CONNECTION CONFIRMATION
  // ==========================================

  socket.emit('queue:connected', {

    success: true,

    message: 'SmartQueue real-time service connected',

    connectedAt: new Date().toISOString()

  })


  // ==========================================
  // JOIN A DOCTOR'S QUEUE ROOM
  // ==========================================

  socket.on(
    'queue:subscribe',

    async (payload, callback) => {

      try {

        // Protect against excessive subscriptions.

        if (!allowSubscriptionEvent(socket)) {

          return acknowledge(callback, {

            success: false,

            message: 'Too many subscription requests'

          })

        }


        // Validate doctor ID and appointment date.

        const details =
          getQueueRoomDetails(payload)

        if (!details) {

          return acknowledge(callback, {

            success: false,

            message: 'Invalid doctor or appointment date'

          })

        }


        const {
          docId,
          slotDate,
          room
        } = details


        // Avoid duplicate room subscriptions.

        if (socket.data.queueRooms.has(room)) {

          return acknowledge(callback, {

            success: true,

            docId,

            slotDate,

            message: 'Already subscribed'

          })

        }


        // Prevent excessive room memberships.

        if (
          socket.data.queueRooms.size >=
          MAX_ROOMS_PER_SOCKET
        ) {

          return acknowledge(callback, {

            success: false,

            message: 'Maximum queue subscriptions reached'

          })

        }


        // Join the specific doctor and date.
        //
        // Users viewing different doctors or
        // different dates receive separate updates.

        socket.data.queueRooms.add(room)

        try {

          await socket.join(room)

        } catch (error) {

          socket.data.queueRooms.delete(room)

          throw error

        }


        return acknowledge(callback, {

          success: true,

          docId,

          slotDate,

          message: 'Subscribed to live patient traffic',

          subscribedAt: new Date().toISOString()

        })

      } catch (error) {

        console.error(

          'QUEUE SUBSCRIPTION ERROR:',

          error.message

        )

        return acknowledge(callback, {

          success: false,

          message: 'Unable to subscribe to live queue'

        })

      }

    }

  )


  // ==========================================
  // LEAVE A DOCTOR'S QUEUE ROOM
  // ==========================================

  socket.on(
    'queue:unsubscribe',

    async (payload, callback) => {

      try {

        if (!allowSubscriptionEvent(socket)) {

          return acknowledge(callback, {

            success: false,

            message: 'Too many subscription requests'

          })

        }

        const details =
          getQueueRoomDetails(payload)

        if (!details) {

          return acknowledge(callback, {

            success: false,

            message: 'Invalid queue details'

          })

        }

        await socket.leave(details.room)

        socket.data.queueRooms.delete(
          details.room
        )

        return acknowledge(callback, {

          success: true,

          message: 'Unsubscribed from live queue'

        })

      } catch (error) {

        console.error(

          'QUEUE UNSUBSCRIPTION ERROR:',

          error.message

        )

        return acknowledge(callback, {

          success: false,

          message: 'Unable to unsubscribe'

        })

      }

    }

  )


  // ==========================================
  // SOCKET ERROR HANDLING
  // ==========================================

  socket.on('error', error => {

    console.error(

      'SOCKET CONNECTION ERROR:',

      error.message

    )

  })


  // ==========================================
  // DISCONNECTION HANDLING
  // ==========================================

  socket.on('disconnect', () => {

    // Socket.IO automatically removes
    // disconnected sockets from their rooms.

    socket.data.queueRooms.clear()

  })

})


// ============================================
// RAZORPAY WEBHOOK
// ============================================

// IMPORTANT:
// Register the raw-body webhook before
// express.json().
//
// Razorpay signature verification requires
// the original request body.

app.post(

  '/api/refunds/webhook',

  express.raw({
    type: 'application/json'
  }),

  refundWebhook

)


// ============================================
// EXPRESS JSON MIDDLEWARE
// ============================================

app.use(express.json())


// ============================================
// HEALTH CHECK
// ============================================

app.get('/', (req, res) => {

  res.send('API WORKING')

})


app.get('/api/health', (req, res) => {

  const databaseConnected =
    mongoose.connection.readyState === 1

  res.status(

    databaseConnected ? 200 : 503

  ).json({

    success: databaseConnected,

    service: 'MediAssist API',

    database:
      databaseConnected
        ? 'connected'
        : 'unavailable',

    realtimeService: 'enabled',

    timestamp:
      new Date().toISOString()

  })

})


// ============================================
// EXISTING API ROUTES
// ============================================

app.use('/api/admin', adminRouter)

app.use('/api/doctor', doctorRouter)

app.use('/api/user', userRouter)


// ============================================
// SMARTQUEUE API ROUTES
// ============================================

app.use('/api/queue', queueRouter)


// ============================================
// UNKNOWN API ROUTE
// ============================================

app.use('/api', (req, res) => {

  return res.status(404).json({

    success: false,

    message: 'API endpoint not found'

  })

})


// ============================================
// GLOBAL EXPRESS ERROR HANDLER
// ============================================

app.use((error, req, res, next) => {

  console.error(

    'API ERROR:',

    error.name,

    error.message

  )

  if (res.headersSent) {

    return next(error)

  }

  if (error.type === 'entity.parse.failed') {

    return res.status(400).json({

      success: false,

      message: 'Invalid JSON request'

    })

  }

  if (error.type === 'entity.too.large') {

    return res.status(413).json({

      success: false,

      message: 'Request payload is too large'

    })

  }

  return res.status(500).json({

    success: false,

    message: 'Internal server error'

  })

})


// ============================================
// GRACEFUL SERVER SHUTDOWN
// ============================================

let shuttingDown = false

const shutdown = async signal => {

  if (shuttingDown) return

  shuttingDown = true

  console.log(

    `${signal} received. Shutting down server.`

  )

  const forceShutdown = setTimeout(() => {

    console.error('Forced server shutdown')

    process.exit(1)

  }, 10000)

  forceShutdown.unref()

  try {

    // Close Socket.IO connections and
    // the underlying HTTP server.

    await new Promise(resolve => {

      io.close(resolve)

    })

    // Close database connections.

    await mongoose.disconnect()

    clearTimeout(forceShutdown)

    console.log('Server shutdown completed')

    process.exit(0)

  } catch (error) {

    console.error(

      'SERVER SHUTDOWN ERROR:',

      error.message

    )

    process.exit(1)

  }

}

process.on('SIGINT', () => {

  void shutdown('SIGINT')

})

process.on('SIGTERM', () => {

  void shutdown('SIGTERM')

})


// ============================================
// HTTP SERVER ERROR HANDLER
// ============================================

httpServer.on('error', error => {

  console.error(

    'HTTP SERVER ERROR:',

    error.message

  )

  process.exit(1)

})


// ============================================
// START MEDIASSIST SERVER
// ============================================

const startServer = async () => {

  try {

    // Validate port configuration.

    if (
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535
    ) {

      throw new Error(
        'Invalid server port'
      )

    }


    // Connect to MongoDB.

    await connectDB()


    // Connect to Cloudinary.

    await connectCloudinary()


    // IMPORTANT:
    // Use httpServer.listen(), not app.listen().
    //
    // Express and Socket.IO must run
    // on the same HTTP server.

    httpServer.listen(port, '0.0.0.0', () => {

      console.log('====================================')

      console.log('MediAssist Backend Started')

      console.log(`Server Port: ${port}`)

      console.log('MongoDB: Connected')

      console.log('Cloudinary: Initialized')

      console.log('Socket.IO: Enabled')

      console.log('SmartQueue: Real-Time Service Ready')

      console.log('====================================')

    })

  } catch (error) {

    console.error(

      'SERVER START ERROR:',

      error.message

    )

    process.exit(1)

  }

}

startServer()