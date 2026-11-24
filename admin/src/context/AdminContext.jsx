import { createContext, useState } from 'react'
import axios from 'axios'
import { toast } from 'react-toastify'

export const AdminContext = createContext()

const AdminContextProvider = (props) => {

  const [aToken, setAToken] = useState(
    localStorage.getItem('aToken') || ''
  )

  const [doctors, setDoctors] = useState([])

  const [appointments, setAppointments] = useState([])

  const [dashData, setDashData] = useState(null)

  const [refunds, setRefunds] = useState([])

  const [refundLoading, setRefundLoading] = useState(false)

  const [refundBusy, setRefundBusy] = useState(null)

  const [refundError, setRefundError] = useState('')

  const backendUrl = import.meta.env.VITE_BACKEND_URL


  // Get all doctors

  const getAllDoctors = async () => {

    try {

      const { data } = await axios.post(
        backendUrl + '/api/admin/all-doctors',
        {},
        {
          headers: {
            atoken: aToken
          }
        }
      )

      if (data.success) {
        setDoctors(data.doctors)
      } else {
        toast.error(data.message)
      }

    } catch (error) {

      toast.error(
        error.response?.data?.message ||
        'Failed to get doctors'
      )

    }

  }


  // Change doctor availability

  const changeAvailable = async (docId) => {

    try {

      const { data } = await axios.post(

        backendUrl + '/api/admin/change-availability',

        { docId },

        {
          headers: {
            atoken: aToken
          }
        }

      )

      if (data.success) {

        setDoctors(prevDoctors =>
          prevDoctors.map(item =>
            item._id === docId
              ? {
                  ...item,
                  available: data.available
                }
              : item
          )
        )

        toast.success(
          data.available
            ? 'Doctor is now available'
            : 'Doctor is now unavailable'
        )

      } else {

        toast.error(data.message)

      }

    } catch (error) {

      toast.error(
        error.response?.data?.message ||
        'Failed to change availability'
      )

    }

  }


  // Get all appointments

  const getAllAppointments = async (silent = false) => {

    try {

      const { data } = await axios.get(

        backendUrl + '/api/admin/appointments',

        {
          headers: {
            atoken: aToken
          }
        }

      )

      if (data.success) {

        setAppointments(data.appointments)

      } else if (!silent) {

        toast.error(data.message)

      }

    } catch (error) {

      if (!silent) {

        toast.error(
          error.response?.data?.message ||
          'Failed to get appointments'
        )

      }

    }

  }


  // Cancel appointment by admin

  const cancelAppointment = async (appointmentId) => {

    try {

      const { data } = await axios.post(

        backendUrl + '/api/admin/cancel-appointment',

        { appointmentId },

        {
          headers: {
            atoken: aToken
          }
        }

      )

      if (data.success) {

        toast.success(data.message)

        await getAllAppointments(true)

        await getRefundRequests(true)

      } else {

        toast.error(data.message)

      }

      return data

    } catch (error) {

      toast.error(
        error.response?.data?.message ||
        'Failed to cancel appointment'
      )

      return {
        success: false
      }

    }

  }


  // Get refund requests

  const getRefundRequests = async (silent = false) => {

    if (!aToken) return

    try {

      if (!silent) {
        setRefundLoading(true)
      }

      const { data } = await axios.get(

        backendUrl + '/api/admin/refunds',

        {
          headers: {
            atoken: aToken
          }
        }

      )

      if (!data.success) {

        throw new Error(
          data.message || 'Failed to load refunds'
        )

      }

      setRefunds(data.refunds || [])

      setRefundError('')

    } catch (error) {

      const message =
        error.response?.data?.message ||
        error.message ||
        'Failed to load refund requests'

      setRefundError(message)

      if (!silent) {
        toast.error(message)
      }

    } finally {

      if (!silent) {
        setRefundLoading(false)
      }

    }

  }


  // Approve refund

  const approveRefund = async (appointmentId) => {

    if (refundBusy) return

    try {

      setRefundBusy(appointmentId)

      const { data } = await axios.post(

        backendUrl + '/api/admin/approve-refund',

        { appointmentId },

        {
          headers: {
            atoken: aToken
          }
        }

      )

      if (data.success) {

        if (data.refundStatus === 'processed') {

          toast.success('Refund successfully processed')

        } else if (data.refundStatus === 'failed') {

          toast.error('Razorpay reported refund failure')

        } else {

          toast.info('Refund submitted to Razorpay')

        }

      } else {

        toast.error(data.message)

      }

      return data

    } catch (error) {

      toast.error(
        error.response?.data?.message ||
        'Refund outcome could not be confirmed'
      )

      return {
        success: false
      }

    } finally {

      await getRefundRequests(true)

      await getAllAppointments(true)

      setRefundBusy(null)

    }

  }


  // Verify actual refund status from Razorpay

  const syncRefund = async (appointmentId) => {

    if (refundBusy) return

    try {

      setRefundBusy(appointmentId)

      const { data } = await axios.post(

        backendUrl + '/api/admin/sync-refund',

        { appointmentId },

        {
          headers: {
            atoken: aToken
          }
        }

      )

      if (data.success) {

        toast.success('Refund status updated')

      } else {

        toast.error(data.message)

      }

    } catch (error) {

      toast.error(
        error.response?.data?.message ||
        'Unable to verify refund'
      )

    } finally {

      await getRefundRequests(true)

      await getAllAppointments(true)

      setRefundBusy(null)

    }

  }


  // Get dashboard data

  const getDashData = async () => {

    try {

      const { data } = await axios.get(

        backendUrl + '/api/admin/dashboard',

        {
          headers: {
            atoken: aToken
          }
        }

      )

      if (data.success) {

        setDashData(data.dashData)

      } else {

        toast.error(data.message)

      }

    } catch (error) {

      toast.error(
        error.response?.data?.message ||
        'Failed to get dashboard data'
      )

    }

  }


  const value = {

    aToken,
    setAToken,

    backendUrl,

    doctors,
    setDoctors,
    getAllDoctors,
    changeAvailable,

    appointments,
    setAppointments,
    getAllAppointments,
    cancelAppointment,

    dashData,
    setDashData,
    getDashData,

    refunds,
    refundLoading,
    refundBusy,
    refundError,
    getRefundRequests,
    approveRefund,
    syncRefund

  }


  return (

    <AdminContext.Provider value={value}>

      {props.children}

    </AdminContext.Provider>

  )

}

export default AdminContextProvider