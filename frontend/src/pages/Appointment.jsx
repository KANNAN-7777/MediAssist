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

  return new Date(`${value}T00:00:00Z`)
    .toLocaleDateString('en-IN', {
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

  const [selectedDate, setSelectedDate] =
    useState(getToday)

  const [slotTime, setSlotTime] =
    useState('')

  const [paymentMethod, setPaymentMethod] =
    useState('Online')

  const [availability, setAvailability] =
    useState(null)

  const [booking, setBooking] =
    useState(false)

  const [today, setToday] =
    useState(getToday)

  const bookingLock = useRef(false)

  const mounted = useRef(false)

  const sessionKey =
    `${docID}|${token}|${backendUrl}`

  const activeSession = useRef(sessionKey)

  activeSession.current = sessionKey

  const dates = getBookingDates()

  const docInfo = doctors?.find(
    doctor => String(doctor._id) === String(docID)
  )


  // ==========================================
  // COMPONENT LIFECYCLE
  // ==========================================

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
    }
  }, [])


  // Reset selection when doctor changes.

  useEffect(() => {
    setSelectedDate(getToday())
    setSlotTime('')
    setAvailability(null)
    setPaymentMethod('Online')
  }, [docID])


  // Refresh date options when the day changes.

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


  // ==========================================
  // DATE SELECTION
  // ==========================================

  const handleDateChange = date => {
    if (bookingLock.current) return

    if (date === selectedDate) return

    setSelectedDate(date)

    setSlotTime('')

    setAvailability(null)
  }


  // ==========================================
  // SLOT SELECTION
  // ==========================================

const handleSelectTime = time => {

  if (bookingLock.current) return

  if (time === slotTime) return

  setSlotTime(time)

  setAvailability(null)
}


  // ==========================================
  // LIVE AVAILABILITY
  // ==========================================

  const handleAvailabilityChange = data => {
    if (
      String(data.docId) !== String(docID) ||
      data.slotDate !== selectedDate
    ) {
      return
    }

    setAvailability(data)
  }


  const handleSlotUnavailable = message => {
    if (bookingLock.current) return

    setSlotTime('')

    setAvailability(null)

    toast.info(
      message ||
      'Please select another consultation window.'
    )
  }


  const canBook =
    Boolean(slotTime) &&
    availability?.ready === true &&
    availability?.available === true &&
    availability?.slotTime === slotTime &&
    availability?.slotDate === selectedDate &&
    String(availability?.docId) === String(docID) &&
    dates.some(item => item.date === selectedDate) &&
    !booking


  // ==========================================
  // BOOK APPOINTMENT
  // ==========================================

  const bookAppointment = async () => {

    // Prevent repeated button clicks.

    if (bookingLock.current) return

    if (!token) {
      toast.info('Please log in to book an appointment')
      navigate('/login')
      return
    }

    if (!docInfo || !backendUrl) {
      toast.error('Doctor information unavailable')
      return
    }

    if (!canBook) {
      toast.info('Please select an available window')
      return
    }

    if (!['Online', 'Cash'].includes(paymentMethod)) {
      toast.error('Invalid payment method')
      return
    }

    const bookingSession = sessionKey

    const isCurrentSession = () =>
      mounted.current &&
      activeSession.current === bookingSession

    bookingLock.current = true

    setBooking(true)

    let bookingSubmitted = false

    try {

      // Recheck authoritative availability
      // immediately before submitting.

      const { data: liveQueue } = await axios.get(
        `${backendUrl}/api/queue/public/${encodeURIComponent(docID)}/${encodeURIComponent(selectedDate)}`,
        {
          timeout: 15000
        }
      )

      if (!isCurrentSession()) return

      if (
        !liveQueue.success ||
        String(liveQueue.doctorId) !== String(docID) ||
        liveQueue.slotDate !== selectedDate ||
        liveQueue.slotInterval !== 60 ||
        !Array.isArray(liveQueue.availableSlots)
      ) {
        throw new Error('Unable to verify appointment availability')
      }

      const selectedSlot = liveQueue.availableSlots.find(
        item => item.slotTime === slotTime
      )

      const startTimestamp =
        new Date(selectedSlot?.startAt).getTime()

      const stillAvailable =
        liveQueue.doctorAvailable === true &&
        liveQueue.queueConsistent === true &&
        selectedSlot?.available === true &&
        Number.isSafeInteger(selectedSlot.patientCount) &&
        selectedSlot.patientCount >= 0 &&
        Number.isFinite(startTimestamp) &&
        startTimestamp > Date.now()

      if (!stillAvailable) {
        setSlotTime('')

        setAvailability(null)

        toast.info(
          'This window is no longer available. Please select another.'
        )

        return
      }

      // The backend performs final transactional
      // validation to protect simultaneous bookings.

      bookingSubmitted = true

      const { data } = await axios.post(
        `${backendUrl}/api/user/book-appointment`,
        {
          docId: docID,

          slotDate: selectedDate,

          slotTime: selectedSlot.slotTime,

          paymentMethod
        },
        {
          headers: {
            token
          },

          timeout: 20000
        }
      )

      if (!isCurrentSession()) return

      if (!data.success) {
        toast.error(
          data.message || 'Unable to book appointment'
        )

        return
      }

      toast.success('Appointment booked successfully')

      setSlotTime('')

      setAvailability(null)

      // Existing My Appointments page handles
      // Razorpay payment and appointment tracking.

      navigate('/myappointment')

    } catch (error) {

      if (!isCurrentSession()) return

      const uncertainBooking =
        bookingSubmitted &&
        (
          !error.response ||
          error.response.status >= 500
        )

      if (uncertainBooking) {
        toast.warning(
          'Booking confirmation unavailable. Check My Appointments before trying again.'
        )

        navigate('/myappointment')

        return
      }

      toast.error(
        error.response?.data?.message ||
        error.message ||
        'Unable to book appointment'
      )

    } finally {

      bookingLock.current = false

      if (mounted.current) {
        setBooking(false)
      }
    }
  }


  // ==========================================
  // DOCTOR LOADING STATE
  // ==========================================

  if (!docInfo) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">

        <div className="text-center">

          <p className="text-sm text-[#6c8188]">
            {doctors?.length
              ? 'Doctor information not found.'
              : 'Loading doctor information...'}
          </p>

          <button
            type="button"
            onClick={() => navigate('/doctors')}
            className="mt-4 text-sm font-semibold text-[#087f91]"
          >
            View Doctors
          </button>

        </div>

      </div>
    )
  }


  // ==========================================
  // MINIMAL APPOINTMENT INTERFACE
  // ==========================================

  return (

    <section className="mx-auto max-w-6xl py-6 sm:py-10">

      <h1 className="mb-5 text-2xl font-bold text-[#082b3a]">
        Book Appointment
      </h1>


      <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">


        {/* DOCTOR INFORMATION */}

        <aside className="space-y-4">

          <div className="overflow-hidden rounded-2xl border border-[#dceff2] bg-white">

            <div className="flex items-center gap-4 p-4 lg:block">

              <img
                src={docInfo.image}
                alt={docInfo.name}
                className="h-24 w-24 rounded-xl bg-[#e8f8fa] object-cover object-top lg:h-64 lg:w-full"
              />

              <div className="min-w-0 lg:mt-4">

                <h2 className="text-lg font-bold text-[#082b3a]">
                  {docInfo.name}
                </h2>

                <p className="mt-1 text-sm text-[#6c8188]">
                  {docInfo.speciality}
                </p>

                <p className="mt-1 text-xs text-[#6c8188]">
                  {docInfo.degree}
                </p>

                <p className="mt-1 text-xs font-medium text-[#087f91]">
                  {docInfo.experience}
                </p>

              </div>

            </div>


            <div className="border-t border-[#dceff2] p-4">

              <p className="text-xs text-[#6c8188]">
                Consultation fee
              </p>

              <p className="mt-1 text-2xl font-bold text-[#082b3a]">
                {currencySymbol}{docInfo.fees}
              </p>

            </div>


            {/* Optional doctor biography */}

            {docInfo.about && (

              <details className="border-t border-[#dceff2] p-4">

                <summary className="cursor-pointer text-sm font-semibold text-[#087f91]">
                  About Doctor
                </summary>

                <p className="mt-3 text-sm leading-6 text-[#6c8188]">
                  {docInfo.about}
                </p>

              </details>

            )}

          </div>


          {/* CLINIC DIRECTIONS */}

          <GetDirections
            address={docInfo.address}
            variant="premium"
            className="min-w-0"
          />

        </aside>


        {/* APPOINTMENT BOOKING */}

        <main className="min-w-0 rounded-2xl border border-[#dceff2] bg-white p-4 sm:p-6">

          


          {/* DATE SELECTION */}

          <div>

            <h3 className="mb-3 text-sm font-semibold text-[#082b3a]">
              Select Date
            </h3>

            <div className="flex gap-2 overflow-x-auto pb-2">

              {dates.map(item => {

                const selected =
                  selectedDate === item.date

                return (

                  <button
                    key={item.date}
                    type="button"
                    disabled={booking}
                    aria-pressed={selected}
                    onClick={() =>
                      handleDateChange(item.date)
                    }
                    className={`min-w-[66px] shrink-0 rounded-xl border px-3 py-3 text-center transition disabled:opacity-60 ${
                      selected
                        ? 'border-[#087f91] bg-[#087f91] text-white'
                        : 'border-[#dceff2] bg-white text-[#082b3a] hover:border-[#087f91]'
                    }`}
                  >

                    <p className="text-xs font-medium">
                      {item.day}
                    </p>

                    <p className="mt-1 text-xl font-bold">
                      {item.dayNumber}
                    </p>

                    <p className={`text-[11px] ${
                      selected
                        ? 'text-white/80'
                        : 'text-[#6c8188]'
                    }`}>
                      {item.month}
                    </p>

                  </button>

                )
              })}

            </div>

          </div>


          {/* SMARTQUEUE */}

          <div className="mt-6">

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


          {/* PAYMENT METHOD */}

          <fieldset
            disabled={booking}
            className="mt-6 border-t border-[#dceff2] pt-5"
          >

            <legend className="sr-only">
              Payment method
            </legend>

            <h3 className="text-sm font-semibold text-[#082b3a]">
              Payment Method
            </h3>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">

              {[

                {
                  value: 'Online',
                  label: 'Pay Online',
                  description: 'Razorpay'
                },

                {
                  value: 'Cash',
                  label: 'Pay by Cash',
                  description: 'At the clinic'
                }

              ].map(item => (

                <label
                  key={item.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                    paymentMethod === item.value
                      ? 'border-[#087f91] bg-[#f0fafb]'
                      : 'border-[#dceff2] bg-white'
                  }`}
                >

                  <input
                    type="radio"
                    name="paymentMethod"
                    value={item.value}
                    checked={paymentMethod === item.value}
                    onChange={e =>
                      setPaymentMethod(e.target.value)
                    }
                    className="accent-[#087f91]"
                  />

                  <div>

                    <p className="text-sm font-semibold text-[#082b3a]">
                      {item.label}
                    </p>

                    <p className="mt-1 text-xs text-[#6c8188]">
                      {item.description}
                    </p>

                  </div>

                </label>

              ))}

            </div>

          </fieldset>


          {/* BOOKING SUMMARY */}

{/* Compact booking summary */}

{slotTime && (

  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#dceff2] pt-4">

    <div>

      <p className="text-xs font-medium text-[#082b3a]">
        {formatDate(selectedDate)}
      </p>

      <p className="mt-1 text-xs text-[#087f91]">
        {formatSlot(slotTime)}
      </p>

    </div>

    <p className="text-lg font-bold text-[#082b3a]">
      {currencySymbol}{docInfo.fees}
    </p>

  </div>

)}


          {/* PRIMARY BOOKING BUTTON */}

          <button
            type="button"
            onClick={bookAppointment}
            disabled={booking || !canBook}
            className="mt-4 w-full rounded-xl bg-[#087f91] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#066b7a] disabled:cursor-not-allowed disabled:opacity-50"
          >

            {booking
              ? 'Booking Appointment...'
              : 'Book Appointment'}

          </button>


          <p className="mt-3 text-center text-xs leading-5 text-[#6c8188]">

            {paymentMethod === 'Online'
              ? 'Complete your payment from My Appointments.'
              : 'Pay at the clinic before consultation.'}

          </p>

        </main>

      </div>


      {/* RELATED DOCTORS */}

      <div className="mt-12">

        <RelatedDoctors
          docId={docID}
          speciality={docInfo.speciality}
        />

      </div>

    </section>
  )
}

export default Appointment