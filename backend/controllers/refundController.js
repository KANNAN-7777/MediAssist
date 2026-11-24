import crypto from 'crypto'
import mongoose from 'mongoose'
import razorpay from 'razorpay'
import appointmentModel from '../models/appointmentModel.js'
import confirmCapturedPayment from '../services/paymentService.js'
import { isValidDate } from '../services/queueService.js'
const razorpayInstance = new razorpay({

  key_id: process.env.RAZORPAY_KEY_ID,

  key_secret: process.env.RAZORPAY_KEY_SECRET

})
// ==========================================
// REAL-TIME QUEUE NOTIFICATION
// ==========================================

const notifyQueueUpdate = (req, appointment) => {
  try {

    const io = req.app.get('io')

    if (!io || !appointment) return

    if (
      !mongoose.isValidObjectId(appointment.docId) ||
      !isValidDate(appointment.slotDate)
    ) {
      return
    }

    const doctorId = String(
      new mongoose.Types.ObjectId(
        appointment.docId
      )
    )

    const slotDate = appointment.slotDate

    io.to(
      `queue:${doctorId}:${slotDate}`
    ).emit('queue:updated', {

      docId: doctorId,

      slotDate,

      event: 'queue_changed',

      updatedAt: new Date().toISOString()

    })

  } catch (error) {

    console.error(
      'QUEUE NOTIFICATION ERROR:',
      error.name
    )

  }
}


// Update actual Razorpay refund status

const updateRefundStatus = async (
  appointment,
  refundData
) => {

  if (
    refundData.payment_id !==
    appointment.razorpayPaymentId
  ) {
    throw new Error('Refund payment ID mismatch')
  }

  if (
    refundData.amount !==
    Math.round(appointment.refundAmount * 100)
  ) {
    throw new Error('Refund amount mismatch')
  }

  const statusMap = {

    pending: 'processing',

    processed: 'processed',

    failed: 'failed'

  }

  const status = statusMap[refundData.status]

  if (!status) {
    throw new Error('Unknown Razorpay refund status')
  }

  const updates = {

    refundId: refundData.id,

    refundStatus: status,

    refund: status === 'processed',

    refundError: ''

  }

  if (status === 'processed') {

    updates.refundDate = new Date()

  }

  if (status === 'failed') {

    updates.refundError =
      'Razorpay could not process the refund'

  }

  // Do not overwrite a successfully processed refund
  // with an older pending or failed notification.

  await appointmentModel.updateOne(

    {
      _id: appointment._id,

      refundStatus: {
        $ne: 'processed'
      },

      $or: [

        { refundId: refundData.id },

        { refundId: '' }

      ]
    },

    {
      $set: updates
    }

  )

}


// Get all refund requests for admin

const getRefundRequests = async (req, res) => {

  try {

    const refunds = await appointmentModel

      .find({

        cancelled: true,

        $or: [

          {
            refundStatus: {
              $in: [
                'initiated',
                'processing',
                'processed',
                'failed',
                'review_required'
              ]
            }
          },

          {
            refundId: {
              $exists: true,
              $ne: ''
            }
          },

          {
            paymentMethod: 'Online',
            payment: true
          }

        ]

      })

      .sort({
        refundRequestedAt: -1,
        date: -1
      })

    return res.json({

      success: true,

      refunds

    })

  } catch (error) {

    console.log('REFUND LIST ERROR:', error)

    return res.status(500).json({

      success: false,

      message: 'Unable to retrieve refund requests'

    })

  }

}


// Admin approve refund

const approveRefund = async (req, res) => {

  let appointment = null

  try {

    const { appointmentId } = req.body

    if (!mongoose.isValidObjectId(appointmentId)) {

      return res.status(400).json({

        success: false,

        message: 'Invalid appointment ID'

      })

    }

    const existing = await appointmentModel
      .findById(appointmentId)

    if (!existing) {

      return res.status(404).json({

        success: false,

        message: 'Appointment not found'

      })

    }

    if (

      !existing.cancelled ||

      !existing.payment ||

      existing.paymentMethod !== 'Online' ||

      !existing.razorpayPaymentId ||

      existing.refund ||

      existing.refundId ||

      existing.refundStatus !== 'initiated'

    ) {

      return res.status(409).json({

        success: false,

        message: 'Appointment is not eligible for approval'

      })

    }

    // Verify original payment with Razorpay

    const payment = await razorpayInstance.payments.fetch(
      existing.razorpayPaymentId
    )

    const amount = Math.round(
      existing.amount * 100
    )

    if (

      payment.status !== 'captured' ||

      payment.currency !== 'INR' ||

      payment.amount !== amount ||

      Number(payment.amount_refunded || 0) !== 0 ||

      amount <= 0

    ) {

      await appointmentModel.updateOne(

        {
          _id: appointmentId,

          refundStatus: 'initiated'

        },

        {
          $set: {

            refundStatus: 'review_required',

            refundError:
              'Payment or previous refund requires verification'

          }
        }

      )

      return res.status(409).json({

        success: false,

        message: 'Payment requires manual review'

      })

    }

    const idempotencyKey =
      `mediassist-${appointmentId}`

    // Atomic approval prevents simultaneous approvals

    appointment = await appointmentModel.findOneAndUpdate(

      {

        _id: appointmentId,

        cancelled: true,

        payment: true,

        refundStatus: 'initiated',

        refund: false,

        refundId: '',

        razorpayPaymentId: existing.razorpayPaymentId

      },

      {

        $set: {

          refundStatus: 'processing',

          refundApprovedAt: new Date(),

          refundAmount: amount / 100,

          refundIdempotencyKey: idempotencyKey,

          refundError: ''

        }

      },

      {
        new: true
      }

    )

    if (!appointment) {

      return res.status(409).json({

        success: false,

        message: 'Refund has already been approved or updated'

      })

    }

    const credentials = Buffer.from(

      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`

    ).toString('base64')

    const response = await fetch(

      `https://api.razorpay.com/v1/payments/${appointment.razorpayPaymentId}/refund`,

      {

        method: 'POST',

        headers: {

          Authorization: `Basic ${credentials}`,

          'Content-Type': 'application/json',

          'X-Refund-Idempotency': idempotencyKey

        },

        body: JSON.stringify({

          amount,

          speed: 'normal',

          receipt: appointmentId,

          notes: {

            appointmentId

          }

        })

      }

    )

    const refundData = await response.json()

    if (!response.ok) {

      throw new Error(
        refundData.error?.description ||
        'Refund submission could not be confirmed'
      )

    }

    await updateRefundStatus(
      appointment,
      refundData
    )
    notifyQueueUpdate(
  req,
  appointment
)

    return res.json({

      success: true,

      message:

        refundData.status === 'processed'

          ? 'Refund successfully processed'

          : refundData.status === 'failed'

            ? 'Razorpay reported a failed refund'

            : 'Refund submitted to Razorpay',

      refundId: refundData.id,

      refundStatus: refundData.status

    })

  } catch (error) {

    console.log('REFUND APPROVAL ERROR:', error.message)

    if (appointment) {

      // The request might have reached Razorpay.
      // Do not automatically allow another refund.

      await appointmentModel.updateOne(

        {

          _id: appointment._id,

          refundStatus: 'processing',

          refundId: ''

        },

        {

          $set: {

            refundStatus: 'review_required',

            refundError: 'Refund outcome requires verification'

          }

        }

      )

    }

    return res.status(502).json({

      success: false,

      message: 'Unable to confirm refund. Verify in Razorpay before retrying.'

    })

  }

}


// Synchronize an existing refund with Razorpay

const syncRefund = async (req, res) => {

  try {

    const { appointmentId } = req.body

    if (!mongoose.isValidObjectId(appointmentId)) {

      return res.status(400).json({

        success: false,

        message: 'Invalid appointment ID'

      })

    }

    const appointment = await appointmentModel
      .findById(appointmentId)

    if (

      !appointment ||

      !appointment.cancelled ||

      !appointment.razorpayPaymentId

    ) {

      return res.json({

        success: false,

        message: 'Refund information not found'

      })

    }

    let refundData

    if (appointment.refundId) {

      refundData = await razorpayInstance.payments.fetchRefund(

        appointment.razorpayPaymentId,

        appointment.refundId

      )

    } else {

      const result = await razorpayInstance.payments.fetchMultipleRefund(

        appointment.razorpayPaymentId

      )

      refundData = result.items?.find(

        item =>

          item.receipt === appointmentId ||

          item.notes?.appointmentId === appointmentId

      )

    }

    if (!refundData) {

      return res.json({

        success: false,

        message: 'No matching refund found. Manual review required.'

      })

    }

    // Existing legacy records may not have refundAmount.

    if (!appointment.refundAmount) {

      if (
        refundData.amount !==
        Math.round(appointment.amount * 100)
      ) {
        throw new Error('Legacy refund amount requires review')
      }

      appointment.refundAmount =
        refundData.amount / 100

      await appointment.save()

    }

    await updateRefundStatus(

      appointment,

      refundData

    )
    notifyQueueUpdate(
  req,
  appointment
)
    
    

    return res.json({

      success: true,

      message: 'Refund status synchronized',

      refundStatus: refundData.status

    })

  } catch (error) {

    console.log('REFUND SYNC ERROR:', error.message)

    return res.json({

      success: false,

      message: 'Unable to verify refund status'

    })

  }

}


// Receive Razorpay refund webhooks

const refundWebhook = async (req, res) => {

  

  try {

    const secret =
      process.env.RAZORPAY_WEBHOOK_SECRET

    if (!secret) {

      return res.sendStatus(500)

    }

    const signature =
      req.headers['x-razorpay-signature']

    if (

      typeof signature !== 'string' ||

      !/^[a-f0-9]{64}$/i.test(signature) ||

      !Buffer.isBuffer(req.body)

    ) {

      return res.sendStatus(400)

    }

    const expectedSignature = crypto

      .createHmac('sha256', secret)

      .update(req.body)

      .digest('hex')

    const isValid = crypto.timingSafeEqual(

      Buffer.from(signature, 'hex'),

      Buffer.from(expectedSignature, 'hex')

    )

    if (!isValid) {

      return res.sendStatus(400)

    }

    const event = JSON.parse(
      req.body.toString()
    )

    // Handle captured payments

// Handle captured payments

if (event.event === 'payment.captured') {

  const payment =
    event.payload?.payment?.entity

  if (
    typeof payment?.id !== 'string' ||
    typeof payment?.order_id !== 'string' ||
    !payment.id.startsWith('pay_') ||
    !payment.order_id.startsWith('order_')
  ) {
    return res.sendStatus(400)
  }

  const appointment =
    await appointmentModel.findOne({

      razorpayOrderId: payment.order_id

    })

  if (!appointment) {

    console.warn(
      'Captured payment requires reconciliation:',
      payment.id
    )

    return res.sendStatus(500)
  }

  // Confirm actual captured payment.

  const updatedAppointment =
    await confirmCapturedPayment({

      orderId: payment.order_id,

      paymentId: payment.id

    })

  // Notify only after successful commit.

  notifyQueueUpdate(
    req,
    updatedAppointment
  )

  return res.sendStatus(200)

}
    if (

      ![
        'refund.created',
        'refund.processed',
        'refund.failed'
      ].includes(event.event)

    ) {

      return res.sendStatus(200)

    }

    const refundData =
      event.payload?.refund?.entity

    if (!refundData?.id) {

      return res.sendStatus(400)

    }

    const appointment =
      await appointmentModel.findOne({

        razorpayPaymentId:
          refundData.payment_id,

        cancelled: true,

        $or: [

          {
            refundId: refundData.id
          },

          {
            refundApprovedAt: {
              $ne: null
            },

            refundId: ''

          }

        ]

      })

    if (appointment) {

      // Fetch the latest provider status instead of
      // relying on potentially out-of-order events.

      const verifiedRefund =
        await razorpayInstance.payments.fetchRefund(

          refundData.payment_id,

          refundData.id

        )

      if (

        appointment.refundId === verifiedRefund.id ||

        verifiedRefund.receipt === String(appointment._id) ||

        verifiedRefund.notes?.appointmentId === String(appointment._id)

      ) {

        if (!appointment.refundAmount) {

          if (
            verifiedRefund.amount !==
            Math.round(appointment.amount * 100)
          ) {

            return res.sendStatus(409)

          }

          appointment.refundAmount =
            verifiedRefund.amount / 100

          await appointment.save()

        }

        await updateRefundStatus(
  appointment,
  verifiedRefund
)

notifyQueueUpdate(
  req,
  appointment
)

      }

    }

    return res.sendStatus(200)

  } catch (error) {

    console.log('REFUND WEBHOOK ERROR:', error.message)

    return res.sendStatus(500)

  }

}


export {

  getRefundRequests,

  approveRefund,

  syncRefund,

  refundWebhook

}