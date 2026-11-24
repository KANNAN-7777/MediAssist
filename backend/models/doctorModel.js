import mongoose from 'mongoose'

// ==========================================
// DOCTOR SCHEMA
// ==========================================

const doctorSchema = new mongoose.Schema({

  // ==========================================
  // DOCTOR PERSONAL INFORMATION
  // ==========================================

  name: {
    type: String,
    required: true,
    trim: true
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },

  password: {
    type: String,
    required: true
  },

  image: {
    type: String,
    required: true
  },


  // ==========================================
  // PROFESSIONAL INFORMATION
  // ==========================================

  speciality: {
    type: String,
    required: true,
    trim: true
  },

  degree: {
    type: String,
    required: true,
    trim: true
  },

  experience: {
    type: String,
    required: true,
    trim: true
  },

  about: {
    type: String,
    required: true,
    trim: true
  },


  // ==========================================
  // CONSULTATION INFORMATION
  // ==========================================

  fees: {
    type: Number,
    required: true,
    min: 0,

    validate: {
      validator: value => {
        return (
          Number.isFinite(value) &&
          Number.isSafeInteger(
            Math.round(value * 100)
          ) &&
          Math.abs(
            value * 100 -
            Math.round(value * 100)
          ) < 0.000001
        )
      },

      message: 'Invalid consultation fee'
    }
  },


  // ==========================================
  // CLINIC LOCATION — GET DIRECTIONS
  // ==========================================

  address: {
    type: Object,
    required: true
  },


  // ==========================================
  // DOCTOR AVAILABILITY
  // ==========================================

  available: {
    type: Boolean,
    default: true
  },


  // ==========================================
  // LEGACY APPOINTMENT SLOT MANAGEMENT
  // ==========================================

  // Retained for backward compatibility.
  //
  // IMPORTANT:
  // This field must NOT be used to prevent
  // multiple patients from booking a slot.
  //
  // The appointment collection is now the
  // single source of truth for:
  //
  // - Hourly patient counts
  // - Slot availability
  // - Clinic capacity
  // - Patient traffic classification
  // - Appointment cancellation
  // - Consultation completion
  // - Live queue management
  //
  // This field can be removed in a future
  // database migration after all legacy
  // dependencies have been removed.

  slots_booked: {
    type: Object,
    default: () => ({})
  },


  // ==========================================
  // DOCTOR REGISTRATION DATE
  // ==========================================

  date: {
    type: Number,
    default: Date.now
  }

}, {

  // Automatically maintain creation and
  // modification timestamps.

  timestamps: true,

  // Required for coordinating concurrent
  // booking transactions.

  versionKey: '__v',

  // Prevent conflicting document saves.

  optimisticConcurrency: true

})


// ==========================================
// DATABASE INDEXES
// ==========================================

// Improve doctor speciality and
// availability searches.

doctorSchema.index({
  speciality: 1,
  available: 1
})


// ==========================================
// CREATE DOCTOR MODEL
// ==========================================

const doctorModel =
  mongoose.models.doctor ||
  mongoose.model('doctor', doctorSchema)


// ==========================================
// EXPORT DOCTOR MODEL
// ==========================================

export default doctorModel