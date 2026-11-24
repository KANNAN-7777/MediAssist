import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema({

  // ==========================================
  // APPOINTMENT DETAILS
  // ==========================================

  userId: {
    type: String,
    required: true
  },

  docId: {
    type: String,
    required: true
  },

  slotDate: {
    type: String,
    required: true
  },

  slotTime: {
    type: String,
    required: true
  },

  userData: {
    type: Object,
    required: true
  },

  docData: {
    type: Object,
    required: true
  },

  amount: {
    type: Number,
    required: true,
    min: 0
  },

  date: {
    type: Number,
    required: true
  },


  // ==========================================
  // CANCELLATION DETAILS
  // ==========================================

  cancelled: {
    type: Boolean,
    default: false
  },

  cancelledBy: {
    type: String,
    enum: ['', 'patient', 'doctor', 'admin'],
    default: ''
  },

  cancelledAt: {
    type: Date,
    default: null
  },


  // ==========================================
  // PAYMENT DETAILS
  // ==========================================

  payment: {
    type: Boolean,
    default: false
  },

  paymentMethod: {
    type: String,
    enum: ['Online', 'Cash'],
    default: 'Online'
  },

  razorpayOrderId: {
    type: String,
    default: ''
  },

  razorpayPaymentId: {
    type: String,
    default: ''
  },


  // ==========================================
  // CASH PAYMENT CONFIRMATION
  // ==========================================

  cashPaymentConfirmedAt: {
    type: Date,
    default: null
  },

  cashPaymentConfirmedBy: {
    type: String,
    default: '',
    trim: true
  },

  cashAmountReceived: {
    type: Number,
    min: 0,
    default: null,

    validate: {
      validator: value =>
        value === null ||
        Number.isFinite(value),

      message: 'Invalid cash payment amount'
    }
  },


  // ==========================================
  // REFUND MANAGEMENT
  // ==========================================

  refund: {
    type: Boolean,
    default: false
  },

  refundId: {
    type: String,
    default: ''
  },

  refundStatus: {
    type: String,

    enum: [
      'none',
      'initiated',
      'processing',
      'processed',
      'failed',
      'review_required'
    ],

    default: 'none'
  },

  refundAmount: {
    type: Number,
    min: 0,
    default: 0
  },

  refundRequestedAt: {
    type: Date,
    default: null
  },

  refundApprovedAt: {
    type: Date,
    default: null
  },

  refundDate: {
    type: Date,
    default: null
  },

  refundError: {
    type: String,
    default: ''
  },

  refundIdempotencyKey: {
    type: String,
    default: ''
  },


  // ==========================================
  // APPOINTMENT COMPLETION
  // ==========================================

  isCompleted: {
    type: Boolean,
    default: false
  },


  // ==========================================
  // SMARTQUEUE TOKEN MANAGEMENT
  // ==========================================

  tokenNumber: {

    type: Number,

    min: 1,

    validate: {

      validator: value =>
        value === null ||
        Number.isSafeInteger(value),

      message: 'Token number must be an integer'

    },

    default: null

  },


  // ==========================================
  // SMARTQUEUE STATUS
  // ==========================================

  queueStatus: {

    type: String,

    enum: [
      'scheduled',
      'waiting',
      'consulting',
      'completed',
      'no_show',
      'cancelled'
    ],

    default: 'scheduled'

  },

  tokenAssignedAt: {
    type: Date,
    default: null
  },

  checkedInAt: {
    type: Date,
    default: null
  },

  checkedInBy: {
    type: String,
    default: '',
    trim: true
  },


  // ==========================================
  // NO-SHOW MANAGEMENT
  // ==========================================

  noShowAt: {
    type: Date,
    default: null
  },

  noShowBy: {
    type: String,
    default: '',
    trim: true
  },


  // ==========================================
  // LATE CHECK-IN MANAGEMENT
  // ==========================================

  restoredFromNoShow: {
    type: Boolean,
    default: false
  },

  restoredAt: {
    type: Date,
    default: null
  },

  restoredBy: {
    type: String,
    default: '',
    trim: true
  },

  lateCheckIn: {
    type: Boolean,
    default: false
  },


  // ==========================================
  // EARLY CONSULTATION CONSENT
  // ==========================================

  earlyConsultation: {
    type: Boolean,
    default: false
  },

  earlyConsent: {
    type: Boolean,
    default: false
  },

  earlyConsentAt: {
    type: Date,
    default: null
  },

  earlyConsentRecordedBy: {
    type: String,
    default: '',
    trim: true
  },

  earlyConsentSource: {
    type: String,

    enum: [
      '',
      'admin_confirmed'
    ],

    default: ''
  },


  // ==========================================
  // ACTUAL CONSULTATION TIMING
  // ==========================================

  consultationStartedAt: {
    type: Date,
    default: null
  },

  consultationCompletedAt: {
    type: Date,
    default: null
  },

  consultationStartedBy: {
    type: String,
    default: '',
    trim: true
  },

  consultationCompletedBy: {
    type: String,
    default: '',
    trim: true
  },

  // Actual consultation duration in minutes
  consultationDuration: {

    type: Number,

    min: 0,

    default: null,

    validate: {

      validator: value =>
        value === null ||
        Number.isFinite(value),

      message: 'Invalid consultation duration'

    }

  }

})


// ==========================================
// DATABASE INDEXES
// ==========================================


// 1. Improve refund management queries
appointmentSchema.index({

  cancelled: 1,

  refundStatus: 1

})


// 2. Prevent duplicate daily consultation tokens
appointmentSchema.index(

  {

    docId: 1,

    slotDate: 1,

    tokenNumber: 1

  },

  {

    unique: true,

    partialFilterExpression: {

      tokenNumber: {
        $type: 'number'
      }

    }

  }

)


// 3. Improve daily live queue queries
appointmentSchema.index({

  docId: 1,

  slotDate: 1,

  queueStatus: 1

})


// 4. Improve historical consultation duration queries
appointmentSchema.index({

  docId: 1,

  consultationCompletedAt: -1

})


// 5. Prevent multiple active consultations
// for the same doctor across all dates
appointmentSchema.index(

  {

    docId: 1

  },

  {

    name: 'unique_active_doctor_consultation',

    unique: true,

    partialFilterExpression: {

      queueStatus: 'consulting'

    }

  }

)


// 6. Improve patient appointment history queries
appointmentSchema.index({

  userId: 1,

  date: -1

})


// 7. Improve doctor appointment history queries
appointmentSchema.index({

  docId: 1,

  date: -1

})


// 8. Improve appointment booking validation
appointmentSchema.index({

  docId: 1,

  slotDate: 1,

  cancelled: 1,

  slotTime: 1

})


// 9. Improve Razorpay order lookup
appointmentSchema.index({

  razorpayOrderId: 1

})

appointmentSchema.index(
  {
    razorpayPaymentId: 1
  },
  {
    unique: true,

    partialFilterExpression: {
      razorpayPaymentId: {
        $type: 'string',
        $gt: ''
      }
    },

    name: 'unique_razorpay_payment_id'
  }
)



// 11. Improve refund lookup
appointmentSchema.index({

  refundId: 1

})


// 12. Improve admin appointment sorting
appointmentSchema.index({

  date: -1

})


// 13. Improve FCFS eligible patient queries
appointmentSchema.index({

  docId: 1,

  slotDate: 1,

  queueStatus: 1,

  payment: 1,

  checkedInAt: 1,

  tokenNumber: 1

})


// 14. Improve outstanding payment queries
appointmentSchema.index({

  payment: 1,

  paymentMethod: 1,

  isCompleted: 1,

  cancelled: 1

})


// ==========================================
// CREATE APPOINTMENT MODEL
// ==========================================

const appointmentModel =

  mongoose.models.appointment ||

  mongoose.model(
    'appointment',
    appointmentSchema
  )

export default appointmentModel