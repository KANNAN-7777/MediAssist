# Medi Assist — Product Blueprint (PRODUCT.md)

This document outlines the product requirements, user personas, clinical workflows, and system guarantees for **Medi Assist**.

---

## 1. Product Vision

Medi Assist is a comprehensive modern clinical healthcare system designed to bridge the gap between patients, verified doctors, and hospital administrators. It streamlines outpatient booking, eliminates physical waiting room congestion via a live real-time hospital queue tracker, and provides doctors and clinic administrators with dedicated operational consoles.

---

## 2. Core User Personas & Workflows

### 1. The Patient
- **Discover & Filter**: Browse doctors by clinical specialty (General physician, Gynecologist, Dermatologist, Pediatrician, Neurologist, Gastroenterologist) or search by name.
- **Book Appointment**: Select an available calendar date and interactive time slot chip.
- **Pay Online or at Clinic**: Support for instant digital payment (Razorpay) or clinic cash payment.
- **Live Queue Tracking**: After booking, view live queue status:
  - Real-time token number (`Your Token: #14`, `Currently Serving: #11`).
  - Estimated wait time countdown.
  - Live sound notifications and Socket.IO status updates without refreshing.
- **Manage Appointments**: Cancel with automated refund status tracking and get Google Maps clinic directions.

### 2. The Doctor
- **Dashboard & Roster**: Daily consultation schedule, patient intake statistics, earnings overview.
- **Live Queue Management**: Call next patient token, mark token in-consultation, complete appointment.
- **Patient History**: Access past clinical notes, appointment logs, and prescription uploads.

### 3. The Clinic Administrator
- **Doctor Management**: Onboard new verified doctors with credentials, specialties, fees, and slot configurations.
- **Hospital Queue Oversight**: Full view of active OPD queues across all departments.
- **Financial & Refund Operations**: Process patient cancellations, approve refunds, monitor clinic revenue.

---

## 3. System Guarantees & Constraints

- **Strict API & Socket Compatibility**: Real-time Socket.IO listeners (`queueUpdate`, `patientCalled`, `appointmentStatus`) must remain 100% stable.
- **Zero Double-Booking**: Time slot reservations must be atomic.
- **High Legibility in Clinical Settings**: High contrast ratios, accessible font sizes, clear color-blind safe badges.
