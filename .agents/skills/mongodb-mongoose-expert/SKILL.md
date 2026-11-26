---
name: mongodb-mongoose-expert
description: >-
  Expert MongoDB and Mongoose 9 data modeling, indexing, aggregation pipelines,
  and atomic queue concurrency guidelines for Medi Assist.
---

# MongoDB & Mongoose 9 Expert — Medi Assist

This skill guides MongoDB schema design, query optimization, compound indexing, and transaction handling in `backend/models/` and `backend/controllers/`.

---

## 1. Schema Conventions & Concurrency Safety

### A. Preventing Double-Booking Race Conditions
When multiple patients attempt to book the same doctor slot simultaneously, use atomic conditional updates (`findOneAndUpdate`) rather than `findOne` followed by `save`:
```javascript
// Atomic slot claim
const doctor = await doctorModel.findOneAndUpdate(
  {
    _id: docId,
    available: true,
    [`slots_booked.${slotDate}`]: { $ne: slotTime }
  },
  {
    $push: { [`slots_booked.${slotDate}`]: slotTime }
  },
  { new: true }
)

if (!doctor) {
  return res.status(409).json({
    success: false,
    message: 'Selected slot was just booked by another patient. Please choose another slot.'
  })
}
```

### B. Compound Indexing Architecture
Ensure the following compound indexes are defined in Mongoose schemas for peak read/write throughput:
```javascript
// appointmentModel.js
appointmentSchema.index({ docId: 1, slotDate: 1, slotTime: 1 })
appointmentSchema.index({ userId: 1, date: -1 })
appointmentSchema.index({ docId: 1, isCompleted: 1, cancelled: 1 })

// queueModel.js
queueSchema.index({ docId: 1, date: 1 }, { unique: true })
queueSchema.index({ 'patients.appointmentId': 1 })

// doctorModel.js
doctorSchema.index({ speciality: 1, available: 1 })
```

### C. Aggregation Pipelines for Doctor & Admin Dashboards
Use multi-stage aggregation for dashboard statistics instead of loading raw documents into memory:
```javascript
// Calculate total revenue, completed appointments, and unique patients
const stats = await appointmentModel.aggregate([
  { $match: { docId: new mongoose.Types.ObjectId(docId), cancelled: false } },
  {
    $group: {
      _id: null,
      totalEarnings: { $sum: '$amount' },
      totalAppointments: { $sum: 1 },
      completedCount: { $sum: { $cond: ['$isCompleted', 1, 0] } },
      uniquePatients: { $addToSet: '$userId' }
    }
  },
  {
    $project: {
      _id: 0,
      totalEarnings: 1,
      totalAppointments: 1,
      completedCount: 1,
      patientCount: { $size: '$uniquePatients' }
    }
  }
])
```
