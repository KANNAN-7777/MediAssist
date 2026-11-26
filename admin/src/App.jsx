import {
  useContext,
  useEffect,
  useState,
  useCallback
} from 'react'

import {
  Routes,
  Route,
  Navigate,
  Outlet
} from 'react-router-dom'

import Landing from './pages/Landing'
import Login from './pages/Login'
import ToastProvider from './components/ToastProvider'

import { AdminContext } from './context/AdminContext'
import { DoctorContext } from './context/DoctorContext'

import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'


// ==========================================
// ADMIN PAGES
// ==========================================

import Dashboard from './pages/Admin/Dashboard'
import DoctorsList from './pages/Admin/DoctorsList'
import AllApointments from './pages/Admin/AllApointments'
import AddDoctor from './pages/Admin/AddDoctor'
import RefundRequests from './pages/Admin/RefundRequests'
import LiveQueue from './pages/Admin/LiveQueue'


// ==========================================
// DOCTOR PAGES
// ==========================================

import DoctorDashboard from './pages/Doctor/DoctorDashboard'
import DoctorAppointments from './pages/Doctor/DoctorAppointments'
import DoctorProfile from './pages/Doctor/DoctorProfile'
import DoctorLiveQueue from './pages/Doctor/DoctorLiveQueue'
import PatientHistory from './pages/Doctor/PatientHistory'


// ==========================================
// SHARED PREMIUM WORKSPACE
// ==========================================

const WorkspaceLayout = ({ role }) => {

  const [collapsed, setCollapsed] = useState(false)

  const [mobileOpen, setMobileOpen] = useState(false)

  const isDoctor = role === 'doctor'


  // ========================================
  // DESKTOP SIDEBAR TOGGLE
  // ========================================

  const toggleSidebar = useCallback(() => {

    setCollapsed(previous => !previous)

  }, [])


  // ========================================
  // OPEN MOBILE SIDEBAR
  // ========================================

  const openMobile = useCallback(() => {

    setMobileOpen(true)

  }, [])


  // ========================================
  // CLOSE MOBILE SIDEBAR
  // ========================================

  const closeMobile = useCallback(() => {

    setMobileOpen(false)

  }, [])


  // ========================================
  // WORKSPACE USER INTERFACE
  // ========================================

  return (

    <div className={

      isDoctor

        ? 'medi-doctor-layout min-h-screen bg-[#f4f8fa] text-[#062c3b]'

        : 'min-h-screen bg-[#f3fbfd] text-[#082b3a]'

    }>


      {/* ==================================
          PREMIUM NAVBAR
      ================================== */}

      <Navbar

        role={role}

        collapsed={collapsed}

        onToggleSidebar={toggleSidebar}

        onOpenMobile={openMobile}

        mobileOpen={mobileOpen}

      />


      {/* ==================================
          MAIN WORKSPACE
      ================================== */}

      <div className="flex min-h-[calc(100dvh-60px)] w-full items-start">


        {/* PREMIUM SIDEBAR */}

        <Sidebar

          role={role}

          collapsed={collapsed}

          mobileOpen={mobileOpen}

          onCloseMobile={closeMobile}

        />


        {/* ==================================
            PAGE CONTENT
        ================================== */}

        <main className="min-w-0 flex-1">

          <div className={

            isDoctor

              ? 'mx-auto w-full max-w-[1800px]'

              : 'mx-auto w-full max-w-[1600px] p-3 sm:p-4 lg:p-5'

          }>

            <Outlet />

          </div>

        </main>

      </div>

    </div>

  )

}


// ==========================================
// ADMIN AUTHENTICATED LAYOUT
// ==========================================

const AdminLayout = () => {

  const { aToken } = useContext(AdminContext)

  if (!aToken) {

    return <Navigate to="/admin-login" replace />

  }

  return (

    <WorkspaceLayout role="admin" />

  )

}


// ==========================================
// DOCTOR AUTHENTICATED LAYOUT
// ==========================================

const DoctorLayout = () => {

  const {

    dToken,

    getDoctorProfile

  } = useContext(DoctorContext)


  // ========================================
  // LOAD AUTHENTICATED DOCTOR PROFILE
  // ========================================

  useEffect(() => {

    if (

      dToken &&

      typeof getDoctorProfile === 'function'

    ) {

      void getDoctorProfile()

    }

  }, [dToken])


  // ========================================
  // AUTHENTICATION CHECK
  // ========================================

  if (!dToken) {

    return <Navigate to="/doctor-login" replace />

  }


  return (

    <WorkspaceLayout role="doctor" />

  )

}


// ==========================================
// MAIN APPLICATION
// ==========================================

const App = () => {

  return (

    <>

      <ToastProvider />


      <Routes>


        {/* ==================================
            PUBLIC ROUTES
        ================================== */}

        <Route

          path="/"

          element={<Landing />}

        />


        <Route

          path="/admin-login"

          element={<Login role="Admin" />}

        />


        <Route

          path="/doctor-login"

          element={<Login role="Doctor" />}

        />


        {/* ==================================
            PROTECTED ADMIN ROUTES
        ================================== */}

        <Route element={<AdminLayout />}>


          {/* ADMIN DASHBOARD */}

          <Route

            path="/admin-dashboard"

            element={<Dashboard />}

          />


          {/* ALL APPOINTMENTS */}

          <Route

            path="/all-appointments"

            element={<AllApointments />}

          />


          {/* ADMIN LIVE QUEUE */}

          <Route

            path="/live-queue"

            element={<LiveQueue />}

          />


          {/* REFUND REQUESTS */}

          <Route

            path="/refund-requests"

            element={<RefundRequests />}

          />


          {/* ADD DOCTOR */}

          <Route

            path="/add-doctor"

            element={<AddDoctor />}

          />


          {/* DOCTOR LIST */}

          <Route

            path="/doctor-list"

            element={<DoctorsList />}

          />


        </Route>


        {/* ==================================
            PROTECTED DOCTOR ROUTES
        ================================== */}

        <Route element={<DoctorLayout />}>


          {/* DOCTOR DASHBOARD */}

          <Route

            path="/doctor-dashboard"

            element={<DoctorDashboard />}

          />


          {/* DOCTOR APPOINTMENTS */}

          <Route

            path="/doctor-appointments"

            element={<DoctorAppointments />}

          />


          {/* DOCTOR LIVE QUEUE */}

          <Route

            path="/doctor-live-queue"

            element={<DoctorLiveQueue />}

          />


          {/* PATIENT HISTORY */}

          <Route

            path="/patient-history"

            element={<PatientHistory />}

          />


          {/* DOCTOR PROFILE */}

          <Route

            path="/doctor-profile"

            element={<DoctorProfile />}

          />


          {/* Daily Collections route will
              be added in Step 21.3.9 */}


        </Route>


        {/* ==================================
            FALLBACK ROUTE
        ================================== */}

        <Route

          path="*"

          element={<Navigate to="/" replace />}

        />


      </Routes>

    </>

  )

}

export default App