---
name: express-backend-expert
description: >-
  Specialized architectural guidance for Express 5, Node.js ESM, JWT authentication,
  Socket.IO real-time event rooms, Razorpay payments, and Cloudinary uploads in Medi Assist.
---

# Express 5 & Node.js Backend Expert — Medi Assist

This skill guides backend development, debugging, and enhancement in the `backend/` directory of Medi Assist.

---

## 1. Stack & Architecture

- **Runtime**: Node.js with native ECMAScript Modules (`"type": "module"` in `package.json`).
- **Framework**: Express 5 (`express: ^5.2.1`). In Express 5, asynchronous errors are caught automatically without wrapping in `try/catch` or calling `next(err)`.
- **Real-Time Engine**: Socket.IO (`socket.io: ^4.8.4`) with room-based broadcast subscriptions.
- **File Uploads**: `multer` with memory/disk buffer streaming to Cloudinary v2.
- **Payments**: Razorpay Node SDK with cryptographic HMAC SHA256 signature verification.

---

## 2. Critical Patterns

### A. JWT Authentication Middleware
Ensure tokens are extracted safely from either `Authorization: Bearer <token>` or custom headers (`atoken`, `dtoken`, `token`):
```javascript
export const authUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    const token = (authHeader && authHeader.startsWith('Bearer '))
      ? authHeader.split(' ')[1]
      : req.headers.token

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' })
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    req.userId = decoded.id
    next()
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired session. Please log in again.' })
  }
}
```

### B. Socket.IO Room Scoping for Live OPD Queues
Never broadcast doctor queue events to `io.emit()` globally. Always isolate events to room channels:
```javascript
io.on('connection', (socket) => {
  // Client joins specific doctor queue channel
  socket.on('joinQueueRoom', ({ docId, date }) => {
    const roomKey = `queue_${docId}_${date}`
    socket.join(roomKey)
  })

  // Leave room on navigation
  socket.on('leaveQueueRoom', ({ docId, date }) => {
    const roomKey = `queue_${docId}_${date}`
    socket.leave(roomKey)
  })
})

// Broadcasting when doctor advances queue
export const broadcastQueueUpdate = (io, docId, date, queueData) => {
  const roomKey = `queue_${docId}_${date}`
  io.to(roomKey).emit('queueUpdated', queueData)
}
```

### C. Razorpay Signature Verification
Always verify payment authenticity with cryptographic timing-safe comparison:
```javascript
import crypto from 'node:crypto'

export const verifyRazorpaySignature = (orderId, paymentId, razorpaySignature) => {
  const generatedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')

  return crypto.timingSafeEqual(
    Buffer.from(generatedSignature, 'utf-8'),
    Buffer.from(razorpaySignature, 'utf-8')
  )
}
```
