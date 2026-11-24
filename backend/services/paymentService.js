import mongoose from 'mongoose'
import razorpay from 'razorpay'
import appointmentModel from '../models/appointmentModel.js'
import queueModel from '../models/queueModel.js'


// Razorpay instance
const razorpayInstance = new razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
})


// ============================================
// VERIFY AND CONFIRM CAPTURED PAYMENT
// ============================================

const confirmCapturedPayment = async ({
  orderId,
  paymentId,
  userId
}) => {

  // Validate Razorpay identifiers
  if (
    typeof orderId !== 'string' ||
    !orderId.startsWith('order_') ||
    typeof paymentId !== 'string' ||
    !paymentId.startsWith('pay_')
  ) {
    throw new Error('Invalid payment identifiers')
  }


  // Fetch actual payment information from Razorpay
  const [order, payment] = await Promise.all([
    razorpayInstance.orders.fetch(orderId),
    razorpayInstance.payments.fetch(paymentId)
  ])


  // Validate Razorpay order and captured payment
  if (
    order.id !== orderId ||
    payment.id !== paymentId ||
    payment.order_id !== order.id ||
    payment.status !== 'captured' ||
    order.currency !== 'INR' ||
    payment.currency !== 'INR'
  ) {
    throw new Error(
      'Payment has not been verified as captured'
    )
  }


  // Validate payment amount
  if (
    !Number.isSafeInteger(payment.amount) ||
    payment.amount <= 0
  ) {
    throw new Error('Invalid captured payment amount')
  }


  // ============================================
  // DATABASE TRANSACTION
  // ============================================

  return mongoose.connection.transaction(async session => {

    const filter = {
      razorpayOrderId: orderId
    }


    // Restrict patient requests to their own appointments.
    // Verified webhook requests may omit userId.
    if (userId) {
      filter.userId = String(userId)
    }


    const appointment = await appointmentModel
      .findOne(filter)
      .session(session)


    if (!appointment) {
      throw new Error('Payment appointment not found')
    }


    // Convert appointment fee from rupees to paise
    const expectedAmount = Math.round(
      appointment.amount * 100
    )


    if (
      !Number.isSafeInteger(expectedAmount) ||
      expectedAmount <= 0
    ) {
      throw new Error('Invalid appointment amount')
    }


    // Validate payment against stored appointment
    if (
      appointment.paymentMethod !== 'Online' ||
      order.receipt !== String(appointment._id) ||
      order.amount !== expectedAmount ||
      payment.amount !== expectedAmount
    ) {
      throw new Error(
        'Payment details do not match appointment'
      )
    }


    // ============================================
    // PREVENT DUPLICATE PAYMENT CONFIRMATION
    // ============================================

    if (appointment.payment === true) {

      if (
        appointment.razorpayPaymentId !== paymentId
      ) {
        throw new Error(
          'Different payment requires manual review'
        )
      }

      // Same payment is already verified
      return appointment

    }


    // Prevent overwriting an existing payment ID
    if (
      appointment.razorpayPaymentId &&
      appointment.razorpayPaymentId !== paymentId
    ) {
      throw new Error(
        'Existing payment requires manual verification'
      )
    }


    // Check whether payment belongs to another appointment
    const duplicatePayment = await appointmentModel.exists({

      _id: {
        $ne: appointment._id
      },

      razorpayPaymentId: paymentId

    }).session(session)


    if (duplicatePayment) {
      throw new Error(
        'Payment is already associated with another appointment'
      )
    }


    // Determine cancellation status
    const isCancelled =
      appointment.cancelled === true ||
      appointment.queueStatus === 'cancelled'


    // Detect payments that have already been refunded
    const refundedAmount = Number(
      payment.amount_refunded ?? 0
    )


    if (
      !Number.isSafeInteger(refundedAmount) ||
      refundedAmount < 0 ||
      refundedAmount > payment.amount
    ) {
      throw new Error(
        'Invalid payment refund information'
      )
    }


    // Active or completed appointments with previously
    // refunded payments require manual reconciliation
    if (
      !isCancelled &&
      refundedAmount > 0
    ) {
      throw new Error(
        'Payment has already been refunded. Administrator verification required.'
      )
    }


    // ============================================
    // SYNCHRONIZE WITH SMARTQUEUE
    // ============================================

    // Lock existing daily queue so payment confirmation
    // is coordinated with consultation operations.
    await queueModel.findOneAndUpdate(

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
        session,
        new: true
      }

    )


    // ============================================
    // CONFIRM ONLINE PAYMENT
    // ============================================

    appointment.payment = true

    appointment.razorpayPaymentId = paymentId


    // IMPORTANT:
    // Do not modify appointment.isCompleted
    // Do not modify appointment.queueStatus
    // Do not modify appointment.tokenNumber
    // Do not modify appointment.checkedInAt
    // Do not modify consultation timing information
    //
    // Completed appointments must remain completed.


    // ============================================
    // PAYMENT CAPTURED AFTER CANCELLATION
    // ============================================

    if (isCancelled) {

      const refundStatus =
        appointment.refundStatus || 'none'


      // Preserve existing refund operations
      if (
        !appointment.refundId &&
        appointment.refund !== true &&
        refundStatus === 'none'
      ) {

        if (refundedAmount === 0) {

          // Create a pending refund request
          appointment.refundStatus = 'initiated'

          appointment.refundAmount =
            payment.amount / 100

          appointment.refundRequestedAt =
            new Date()

        } else {

          // Existing Razorpay refund must be reconciled
          appointment.refundStatus =
            'review_required'

        }

      }

    }


    // Save verified payment information
    await appointment.save({ session })


    return appointment

  })

}

export default confirmCapturedPayment