import {
  useContext,
  useEffect,
  useRef,
  useState
} from 'react'

import { useNavigate, useParams } from 'react-router-dom'
import axios from 'axios'
import { toast } from 'react-toastify'

import GetDirections from '../components/GetDirections'
import { AppContext } from '../context/AppContext'
import RelatedDoctors from '../components/RelatedDoctors'
import SmartQueue from '../components/SmartQueue'
import {
  CalendarDaysIcon,
  ClockIcon,
  CheckBadgeIcon,
  ShieldCheckIcon,
  CreditCardIcon,
  BanknotesIcon,
  MapPinIcon,
  InformationCircleIcon
} from '@heroicons/react/24/outline'

// ============================================
// DATE AND TIME HELPERS
// ============================================

const TIMEZONE = 'Asia/Kolkata'

const getToday = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())

  const get = type =>
    parts.find(part => part.type === type)?.value

  return `${get('year')}-${get('month')}-${get('day')}`
}

const getBookingDates = () => {
  const today = getToday()

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T00:00:00Z`)
    date.setUTCDate(date.getUTCDate() + index)

    return {
      date: date.toISOString().slice(0, 10),
      day: index === 0
        ? 'Today'
        : date.toLocaleDateString('en-IN', {
            weekday: 'short',
            timeZone: 'UTC'
          }),
      dayNumber: date.getUTCDate(),
      month: date.toLocaleDateString('en-IN', {
        month: 'short',
        timeZone: 'UTC'
      })
    }
  })
}

const formatSlot = time => {
  if (!time) return 'Select a window'
  const match = time.match(/^(\d{2}):(\d{2})$/)
  if (!match) return time

  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return time

  const format = value => {
    const period = value >= 12 ? 'PM' : 'AM'
    return `${value % 12 || 12}:${match[2]} ${period}`
  }

  return `${format(hour)} – ${format((hour + 1) % 24)}`
}

const formatDate = value => {
  if (!value) return ''
  return new Date(`${value}T00:00:00Z`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

// ============================================
// APPOINTMENT COMPONENT
// ============================================

const Appointment = () => {
  const { docID } = useParams()
  const navigate = useNavigate()

  const {
    doctors,
    currencySymbol,
    backendUrl,
    token
  } = useContext(AppContext)

  const [selectedDate, setSelectedDate] = useState(getToday)
  const [slotTime, setSlotTime] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('Online')
  const [availability, setAvailability] = useState(null)
  const [booking, setBooking] = useState(false)
  const [today, setToday] = useState(getToday)

  const bookingLock = useRef(false)
  const mounted = useRef(false)

  const dates = getBookingDates()
  const docInfo = doctors?.find(
    doctor => String(doctor._id) === String(docID)
  )

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    setSelectedDate(getToday())
    setSlotTime('')
    setAvailability(null)
    setPaymentMethod('Online')
  }, [docID])

  useEffect(() => {
    const interval = setInterval(() => {
      setToday(getToday())
    }, 15000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    const validDate = getBookingDates().some(
      item => item.date === selectedDate
    )
    if (!validDate) {
      setSelectedDate(today)
      setSlotTime('')
      setAvailability(null)
    }
  }, [today, selectedDate])

  const handleDateChange = (date) => {
    setSelectedDate(date)
    setSlotTime('')
    setAvailability(null)
  }

  const handleSelectTime = (time) => {
    setSlotTime(time)
  }

  const handleSlotUnavailable = () => {
    setSlotTime('')
  }

  const handleAvailabilityChange = (data) => {
    setAvailability(data)
  }

  const canBook = slotTime && (!availability || availability.available !== false)

  const bookAppointment = async () => {
    if (!token) {
      toast.warn('Please log in to schedule an appointment')
      return navigate('/login')
    }

    if (!slotTime) {
      toast.warn('Please select an appointment time window')
      return
    }

    if (bookingLock.current) return
    bookingLock.current = true
    setBooking(true)

    try {
      const { data } = await axios.post(
        `${backendUrl}/api/user/book-appointment`,
        {
          docId: docID,
          slotDate: selectedDate,
          slotTime,
          paymentMethod
        },
        { headers: { token } }
      )

      if (data.success) {
        toast.success(data.message || 'Appointment scheduled successfully!')
        navigate('/my-appointments')
      } else {
        toast.error(data.message || 'Failed to book appointment')
      }
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Error booking appointment')
    } finally {
      bookingLock.current = false
      if (mounted.current) setBooking(false)
    }
  }

  if (!docInfo) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <p className="text-sm text-[#58717d]">
            {doctors?.length ? 'Doctor information not found.' : 'Loading doctor details...'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/doctors')}
            className="mt-4 px-4 py-2 rounded-xl bg-[#0d8a9d] text-white text-xs font-bold"
          >
            Browse Specialists
          </button>
        </div>
      </div>
    )
  }

  return (
    <section className="mx-auto max-w-6xl py-6 sm:py-8">

      {/* Breadcrumb & Header */}
      <div className="mb-6">
        <button
          type="button"
          onClick={() => navigate('/doctors')}
          className="text-xs font-semibold text-[#0d8a9d] hover:underline mb-1"
        >
          ← Back to all specialists
        </button>
        <h1 className="text-2xl font-extrabold text-[#061822] tracking-tight">
          Book Consultation & Queue Slot
        </h1>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">

        {/* Doctor Identity & Credentials Card */}
        <aside className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-[#e2eaed] bg-white shadow-sm">
            <div className="p-5">
              <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#f0f5f7]">
                <img
                  src={docInfo.image}
                  alt={docInfo.name}
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md text-[11px] font-bold text-[#0d9468] shadow-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0d9468] animate-pulse" />
                  <span>Verified Doctor</span>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center gap-1 text-xs font-bold text-[#0d8a9d] uppercase">
                  <span>{docInfo.speciality}</span>
                  <CheckBadgeIcon className="w-4 h-4 text-[#0d8a9d]" />
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#061822]">
                  {docInfo.name}
                </h2>
                <p className="text-xs text-[#58717d] mt-0.5">
                  {docInfo.degree} • {docInfo.experience}
                </p>
              </div>
            </div>

            {/* Fee Strip */}
            <div className="border-t border-[#edf3f5] p-4 bg-[#fafcfd] flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#58717d] tracking-wider">
                  Consultation Fee
                </span>
                <p className="text-xl font-extrabold text-[#061822] tabular-nums">
                  {currencySymbol}{docInfo.fees}
                </p>
              </div>
              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#0d9468]">
                <ShieldCheckIcon className="w-4 h-4" />
                <span>Verified Fee</span>
              </div>
            </div>

            {/* About Doctor */}
            {docInfo.about && (
              <div className="border-t border-[#edf3f5] p-4">
                <h4 className="text-xs font-bold text-[#061822] uppercase tracking-wide">
                  Clinical Bio
                </h4>
                <p className="mt-2 text-xs text-[#58717d] leading-relaxed">
                  {docInfo.about}
                </p>
              </div>
            )}
          </div>

          {/* Clinic Directions */}
          <GetDirections
            address={docInfo.address}
            variant="premium"
            className="min-w-0"
          />
        </aside>

        {/* Appointment Scheduling Form */}
        <main className="min-w-0 rounded-2xl border border-[#e2eaed] bg-white p-5 sm:p-7 shadow-sm">

          {/* 1. Date Selection */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <CalendarDaysIcon className="w-4 h-4 text-[#0d8a9d]" />
              <h3 className="text-sm font-bold text-[#061822]">
                1. Select Consultation Date
              </h3>
            </div>

            <div className="flex gap-2.5 overflow-x-auto pb-2 scrollbar-hide">
              {dates.map(item => {
                const selected = selectedDate === item.date
                return (
                  <button
                    key={item.date}
                    type="button"
                    disabled={booking}
                    onClick={() => handleDateChange(item.date)}
                    className={`min-w-[70px] shrink-0 rounded-xl border p-3 text-center transition-all ${
                      selected
                        ? 'border-[#0d8a9d] bg-[#0d8a9d] text-white shadow-sm'
                        : 'border-[#e2eaed] bg-white text-[#061822] hover:border-[#0d8a9d] hover:bg-[#eefafc]/50'
                    }`}
                  >
                    <p className={`text-[11px] font-semibold ${selected ? 'text-white/80' : 'text-[#58717d]'}`}>
                      {item.day}
                    </p>
                    <p className="text-lg font-extrabold tabular-nums my-0.5">
                      {item.dayNumber}
                    </p>
                    <p className={`text-[10px] font-medium ${selected ? 'text-white/80' : 'text-[#58717d]'}`}>
                      {item.month}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 2. Time Slot & Live Queue Slot Picker */}
          <div className="mt-8 pt-6 border-t border-[#edf3f5]">
            <div className="flex items-center gap-2 mb-3">
              <ClockIcon className="w-4 h-4 text-[#0d8a9d]" />
              <h3 className="text-sm font-bold text-[#061822]">
                2. Select OPD Time Window & Queue Slot
              </h3>
            </div>

            <SmartQueue
              key={`${docID}-${selectedDate}`}
              docId={docID}
              slotDate={selectedDate}
              backendUrl={backendUrl}
              selectedTime={slotTime}
              onSelectTime={handleSelectTime}
              onSlotUnavailable={handleSlotUnavailable}
              onAvailabilityChange={handleAvailabilityChange}
              disabled={booking}
            />
          </div>

          {/* 3. Payment Method */}
          <div className="mt-8 pt-6 border-t border-[#edf3f5]">
            <h3 className="text-sm font-bold text-[#061822] mb-3">
              3. Choose Payment Method
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-center gap-3.5 rounded-xl border p-3.5 transition-all ${
                  paymentMethod === 'Online'
                    ? 'border-[#0d8a9d] bg-[#eefafc] shadow-sm'
                    : 'border-[#e2eaed] bg-white hover:border-[#cbd8de]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="Online"
                  checked={paymentMethod === 'Online'}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="accent-[#0d8a9d] w-4 h-4"
                />
                <CreditCardIcon className="w-5 h-5 text-[#0d8a9d]" />
                <div>
                  <p className="text-xs font-bold text-[#061822]">Pay Online (Razorpay)</p>
                  <p className="text-[11px] text-[#58717d]">UPI, Cards, NetBanking</p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-center gap-3.5 rounded-xl border p-3.5 transition-all ${
                  paymentMethod === 'Cash'
                    ? 'border-[#0d8a9d] bg-[#eefafc] shadow-sm'
                    : 'border-[#e2eaed] bg-white hover:border-[#cbd8de]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="Cash"
                  checked={paymentMethod === 'Cash'}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="accent-[#0d8a9d] w-4 h-4"
                />
                <BanknotesIcon className="w-5 h-5 text-[#0d8a9d]" />
                <div>
                  <p className="text-xs font-bold text-[#061822]">Pay at Clinic</p>
                  <p className="text-[11px] text-[#58717d]">Cash or Card at desk</p>
                </div>
              </label>
            </div>
          </div>

          {/* Booking Summary Box */}
          {slotTime && (
            <div className="mt-6 rounded-xl bg-[#fafcfd] border border-[#e2eaed] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#58717d]">Selected Schedule:</p>
                <p className="text-xs font-bold text-[#061822]">
                  {formatDate(selectedDate)} • {formatSlot(slotTime)}
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#58717d] uppercase font-bold">Total Due:</span>
                <p className="text-lg font-extrabold text-[#061822] tabular-nums">
                  {currencySymbol}{docInfo.fees}
                </p>
              </div>
            </div>
          )}

          {/* Booking CTA Button */}
          <button
            type="button"
            onClick={bookAppointment}
            disabled={booking || !canBook}
            className="mt-6 w-full rounded-xl bg-[#0d8a9d] py-3.5 text-xs sm:text-sm font-bold text-white shadow-[0_2px_8px_rgba(13,138,157,0.25)] hover:bg-[#086d7c] transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]"
          >
            {booking ? 'Scheduling Consultation...' : 'Confirm & Schedule Appointment'}
          </button>

          <p className="mt-3 text-center text-[11px] text-[#58717d]">
            {paymentMethod === 'Online'
              ? 'Complete your digital payment securely from My Appointments.'
              : 'Please arrive 10 minutes before your slot to pay at the clinic counter.'}
          </p>

        </main>
      </div>

      {/* Related Doctors */}
      <div className="mt-14">
        <RelatedDoctors docId={docID} speciality={docInfo.speciality} />
      </div>

    </section>
  )
}

export default Appointment
