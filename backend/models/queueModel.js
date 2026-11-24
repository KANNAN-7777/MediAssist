import mongoose from 'mongoose'

const queueSchema = new mongoose.Schema({

  // ==========================================
  // DOCTOR AND APPOINTMENT DATE
  // ==========================================

  docId: {
    type: String,
    required: true,
    validate: {
      validator: value =>
        mongoose.isValidObjectId(value),
      message: 'Invalid doctor ID'
    }
  },

  slotDate: {
    type: String,
    required: true,

    validate: {

      validator: value => {

        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return false
        }

        const date = new Date(
          `${value}T00:00:00.000Z`
        )

        return (
          Number.isFinite(date.getTime()) &&
          date.toISOString().slice(0, 10) === value
        )

      },

      message: 'Invalid queue date'

    }
  },


  // ==========================================
  // UNIQUE TOKEN GENERATION
  // ==========================================

  lastToken: {
    type: Number,
    default: 0,
    min: 0,

    validate: {
      validator: value =>
        Number.isSafeInteger(value),
      message: 'Token counter must be an integer'
    }
  },


  // ==========================================
  // CURRENT CONSULTATION
  // ==========================================

  currentAppointmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'appointment',
    default: null
  },


  // ==========================================
  // DAILY QUEUE STATUS
  // ==========================================

  status: {
    type: String,

    enum: [
      'scheduled',
      'active',
      'paused',
      'completed'
    ],

    default: 'scheduled'
  },


  // ==========================================
  // CONSULTATION DURATION SETTINGS
  // ==========================================

  // Used only when historical data is unavailable
  defaultConsultationMinutes: {
    type: Number,
    default: 15,
    min: 1,
    max: 180,

    validate: {
      validator: value =>
        Number.isSafeInteger(value),
      message: 'Invalid default consultation duration'
    }
  },


  // ==========================================
  // PATIENT ARRIVAL SETTINGS
  // ==========================================

  arrivalBufferMinutes: {
    type: Number,
    default: 15,
    min: 0,
    max: 120,

    validate: {
      validator: value =>
        Number.isSafeInteger(value),
      message: 'Invalid arrival buffer'
    }
  },


  // ==========================================
  // ADMIN-ENTERED CONSULTATION DELAY
  // ==========================================

  delayMinutes: {
    type: Number,
    default: 0,
    min: 0,
    max: 720,

    validate: {
      validator: value =>
        Number.isSafeInteger(value),
      message: 'Invalid consultation delay'
    }
  },


  // ==========================================
  // QUEUE TIMING
  // ==========================================

  startedAt: {
    type: Date,
    default: null
  },

  pausedAt: {
    type: Date,
    default: null
  },

  completedAt: {
    type: Date,
    default: null
  }

}, {

  timestamps: true

})


// ==========================================
// DATABASE INDEXES
// ==========================================


// Ensure one daily queue per doctor
queueSchema.index(

  {
    docId: 1,
    slotDate: 1
  },

  {
    unique: true
  }

)


// Improve daily queue status queries
queueSchema.index({

  slotDate: 1,

  status: 1

})


// ==========================================
// CREATE QUEUE MODEL
// ==========================================

const queueModel =

  mongoose.models.queue ||

  mongoose.model(
    'queue',
    queueSchema
  )

export default queueModel