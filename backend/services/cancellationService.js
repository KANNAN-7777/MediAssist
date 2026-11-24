import mongoose from 'mongoose'

import appointmentModel from '../models/appointmentModel.js'
import queueModel from '../models/queueModel.js'

import {
  getQueueStatus,
  isValidDate,
  isActiveAppointment,
  getHourlySlotDetails,
  getHourlyPatientCount,
  getSlotCapacity,
  getTrafficLevel,
  getTrafficLabel
} from './queueService.js'


// ============================================
// CUSTOM CANCELLATION ERROR
// ============================================

class CancellationError extends Error {
  constructor(message, status = 400) {
    super(message)

    this.name = 'CancellationError'
    this.status = status
  }
}


// ============================================
// APPOINTMENT CANCELLATION SERVICE
// ============================================

const cancelAppointmentService = async ({
  appointmentId,
  cancelledBy,
  actorId
}) => {

  // ==========================================
  // VALIDATE APPOINTMENT ID
  // ==========================================

  if (
    !appointmentId ||
    !mongoose.isValidObjectId(appointmentId)
  ) {
    throw new CancellationError(
      'Invalid appointment ID'
    )
  }


  // ==========================================
  // VALIDATE CANCELLATION ROLE
  // ==========================================

  if (
    !['patient', 'doctor', 'admin'].includes(
      cancelledBy
    )
  ) {
    throw new CancellationError(
      'Invalid cancellation role'
    )
  }

  if (
    cancelledBy !== 'admin' &&
    (
      !actorId ||
      !mongoose.isValidObjectId(actorId)
    )
  ) {
    throw new CancellationError(
      'Not Authorized',
      401
    )
  }

  // Admin authentication must already be
  // verified by the admin route middleware.


  // ==========================================
  // START DATABASE TRANSACTION
  // ==========================================

  const session = await mongoose.startSession()

  let result = null

  try {

    await session.withTransaction(async () => {

      // Reset result if MongoDB retries
      // the transaction.

      result = null


      // ======================================
      // FIND APPOINTMENT
      // ======================================

      const appointment = await appointmentModel
        .findById(appointmentId)
        .session(session)

      if (!appointment) {
        throw new CancellationError(
          'Appointment not found',
          404
        )
      }


      // ======================================
      // PATIENT AUTHORIZATION
      // ======================================

      if (
        cancelledBy === 'patient' &&
        String(appointment.userId) !==
          String(actorId)
      ) {
        throw new CancellationError(
          'Not Authorized',
          403
        )
      }


      // ======================================
      // DOCTOR AUTHORIZATION
      // ======================================

      if (
        cancelledBy === 'doctor' &&
        String(appointment.docId) !==
          String(actorId)
      ) {
        throw new CancellationError(
          'Not Authorized',
          403
        )
      }


      // ======================================
      // VALIDATE APPOINTMENT DATE
      // ======================================

      if (!isValidDate(appointment.slotDate)) {
        throw new CancellationError(
          'Invalid appointment date'
        )
      }


      // ======================================
      // GET CURRENT APPOINTMENT STATUS
      // ======================================

      const currentStatus =
        getQueueStatus(appointment)


      // ======================================
      // PREVENT DUPLICATE CANCELLATION
      // ======================================

      if (currentStatus === 'cancelled') {

        throw new CancellationError(
          'Appointment already cancelled',
          409
        )

      }


      // ======================================
      // PROTECT COMPLETED APPOINTMENTS
      // ======================================

      if (currentStatus === 'completed') {

        throw new CancellationError(
          'Completed appointment cannot be cancelled',
          409
        )

      }


      // ======================================
      // PROTECT ACTIVE CONSULTATION
      // ======================================

      if (currentStatus === 'consulting') {

        throw new CancellationError(
          'Cancellation is not allowed during an active consultation',
          409
        )

      }


      // Only scheduled, waiting and no-show
      // appointments can be cancelled.

      if (
        ![
          'scheduled',
          'waiting',
          'no_show'
        ].includes(currentStatus)
      ) {

        throw new CancellationError(
          'Appointment cannot be cancelled in its current state',
          409
        )

      }


      // ======================================
      // LOCK DAILY CONSULTATION QUEUE
      // ======================================

      // Coordinates cancellation with:
      //
      // - New appointment bookings
      // - Token assignment
      // - Patient check-in
      // - Payment confirmation
      // - Consultation start
      // - Consultation completion
      // - No-show restoration

      const queue = await queueModel
        .findOneAndUpdate(
          {
            docId: String(appointment.docId),

            slotDate: appointment.slotDate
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


      // Additional consultation protection.

      if (
        queue?.currentAppointmentId &&
        String(queue.currentAppointmentId) ===
          String(appointment._id)
      ) {

        throw new CancellationError(
          'This patient is currently being consulted',
          409
        )

      }


      // ======================================
      // CAPTURE PREVIOUS APPOINTMENT STATE
      // ======================================

      const wasActiveAppointment =
        isActiveAppointment(appointment)

      const slotDetails =
        getHourlySlotDetails(
          appointment.slotDate,
          appointment.slotTime
        )

      const cancellationTime = new Date()


      // ======================================
      // UPDATE CANCELLATION DETAILS
      // ======================================

      appointment.cancelled = true

      appointment.cancelledBy =
        cancelledBy

      appointment.cancelledAt =
        cancellationTime

      appointment.queueStatus =
        'cancelled'


      // Preserve existing information:
      //
      // - Assigned token
      // - Original booking time
      // - Check-in timestamp
      // - Payment history
      // - No-show history
      // - Refund history
      //
      // Cancelled tokens are never reused.


      let message =
        'Appointment cancelled successfully'


      // ======================================
      // ONLINE PAYMENT REFUND MANAGEMENT
      // ======================================

      const isPaidOnline =
        appointment.paymentMethod === 'Online' &&
        appointment.payment === true

      const refundStatus =
        appointment.refundStatus || 'none'


      if (
        isPaidOnline &&
        refundStatus === 'none'
      ) {

        appointment.refundRequestedAt =
          cancellationTime


        // Validate the stored consultation fee.

        const amount = Number(
          appointment.amount
        )

        const amountInPaise =
          Math.round(amount * 100)

        const validRefundAmount =
          Number.isFinite(amount) &&
          amount > 0 &&
          Number.isSafeInteger(amountInPaise) &&
          Math.abs(
            amount * 100 - amountInPaise
          ) < 0.000001


        const validPaymentId =
          typeof appointment.razorpayPaymentId
            === 'string' &&

          appointment.razorpayPaymentId
            .startsWith('pay_')


        const existingRefundEvidence =
          appointment.refund === true ||
          Boolean(appointment.refundId)


        // ====================================
        // INVALID PAYMENT OR REFUND DETAILS
        // ====================================

        if (
          !validRefundAmount ||
          !validPaymentId ||
          existingRefundEvidence
        ) {

          appointment.refundStatus =
            'review_required'

          appointment.refundError =
            'Payment or refund details require manual verification'

          if (
            validRefundAmount &&
            !existingRefundEvidence
          ) {

            appointment.refundAmount =
              amount

          }

          message =
            'Appointment cancelled. Refund requires admin review.'

        } else {

          // ==================================
          // CREATE REFUND REQUEST
          // ==================================

          // Refund requires admin approval.
          // Do not contact Razorpay here.

          appointment.refundAmount =
            amount

          appointment.refundStatus =
            'initiated'

          appointment.refundError = ''

          message =
            'Appointment cancelled and refund request initiated'

        }

      } else if (isPaidOnline) {

        // Preserve an existing refund request
        // or completed refund.

        message =
          'Appointment cancelled. Existing refund status preserved.'

      }


      // ======================================
      // CASH PAYMENT HANDLING
      // ======================================

      if (
        appointment.paymentMethod === 'Cash' &&
        appointment.payment === true
      ) {

        // Cash refunds must be handled by
        // authorized hospital staff.

        // Do not reset payment status or
        // erase cash payment audit records.

        message =
          'Appointment cancelled. Please contact the hospital reception regarding your cash payment.'

      }


      // ======================================
      // SAVE CANCELLED APPOINTMENT
      // ======================================

      await appointment.save({
        session
      })


      // ======================================
      // HOURLY SLOT PATIENT COUNT
      // ======================================

      let slotStatistics = null

      if (slotDetails) {

        const appointments =
          await appointmentModel.find({

            docId:
              String(appointment.docId),

            slotDate:
              appointment.slotDate

          })
            .select(
              'slotTime queueStatus ' +
              'cancelled isCompleted'
            )
            .session(session)
            .lean()


        // Cancelled, completed and no-show
        // appointments are excluded automatically.

        const patientCount =
          getHourlyPatientCount(
            appointments,
            slotDetails.slotTime
          )


        const traffic =
          getTrafficLevel(patientCount)

        const capacity =
          getSlotCapacity()


        // A no-show appointment is already
        // excluded from the outstanding count.
        //
        // Cancelling it must not reduce the
        // patient count a second time.

        const previousPatientCount =
          patientCount +
          (wasActiveAppointment ? 1 : 0)


        slotStatistics = {

          docId:
            String(appointment.docId),

          slotDate:
            appointment.slotDate,

          slotTime:
            slotDetails.slotTime,

          endTime:
            slotDetails.endTime,

          displayRange:
            slotDetails.displayRange,

          previousPatientCount,

          patientCount,

          patientCountChanged:
            wasActiveAppointment,

          traffic,

          trafficLabel:
            getTrafficLabel(traffic),

          capacity,

          remainingCapacity:
            Math.max(
              0,
              capacity - patientCount
            ),

          isFull:
            patientCount >= capacity

        }

      }


      // ======================================
      // NO LEGACY SLOT RESERVATION
      // ======================================

      // We no longer update:
      //
      // doctor.slots_booked
      //
      // Multiple patients can book the
      // same hourly consultation window.
      //
      // Appointment records determine the
      // current patient count and capacity.


      // ======================================
      // PREPARE SUCCESS RESPONSE
      // ======================================

      result = {

        success: true,

        message,

        appointment:
          appointment.toObject(),

        slot:
          slotStatistics,

        queueUpdate: {

          docId:
            String(appointment.docId),

          slotDate:
            appointment.slotDate,

          event:
            'appointment_cancelled'

        },

        lastUpdated:
          new Date().toISOString()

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
    // RETURN AFTER SUCCESSFUL COMMIT
    // ========================================

    // Real-time notifications must be
    // emitted only after the transaction
    // has successfully committed.

    return result

  } finally {

    await session.endSession()

  }

}


// ============================================
// EXPORT CANCELLATION SERVICE
// ============================================

export {
  cancelAppointmentService
}

export default cancelAppointmentService