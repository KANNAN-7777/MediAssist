import React, { useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import DoctorCard from './DoctorCard'
import { SparklesIcon, ArrowRightIcon } from '@heroicons/react/24/outline'

const TopDoctors = () => {
  const navigate = useNavigate()
  const { doctors, currencySymbol } = useContext(AppContext)

  const handleDoctorClick = (doctor) => {
    if (!doctor?.available) return
    navigate(`/appointment/${doctor._id}`)
    window.scrollTo(0, 0)
  }

  const handleViewAll = () => {
    navigate('/doctors')
    window.scrollTo(0, 0)
  }

  return (
    <section className="my-14 sm:my-20">

      {/* Header */}
      <div className="text-center max-w-2xl mx-auto px-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#eefafc] border border-[#d2eef2] text-[#0d8a9d] text-xs font-semibold">
          <SparklesIcon className="w-3.5 h-3.5 text-[#0d8a9d]" />
          <span>Verified Specialists</span>
        </div>

        <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-[#061822] tracking-tight">
          Top Rated Doctors Available Today
        </h2>

        <p className="mt-2 text-xs sm:text-sm text-[#58717d] leading-relaxed">
          Book immediate outpatient appointments with top-rated medical professionals across disciplines.
        </p>
      </div>

      {/* Doctor Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-10">
        {doctors.slice(0, 8).map((doctor) => (
          <DoctorCard
            key={doctor._id}
            doctor={doctor}
            currencySymbol={currencySymbol || '$'}
            onClick={() => handleDoctorClick(doctor)}
          />
        ))}
      </div>

      {/* View All Button */}
      <div className="mt-10 text-center">
        <button
          type="button"
          onClick={handleViewAll}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#e2eaed] hover:border-[#0d8a9d] text-[#061822] hover:text-[#0d8a9d] text-xs font-bold shadow-[0_2px_8px_rgba(8,35,48,0.04)] hover:shadow-[0_8px_20px_rgba(13,138,157,0.1)] transition-all duration-200 active:scale-[0.98]"
        >
          <span>Browse All Available Specialists</span>
          <ArrowRightIcon className="w-3.5 h-3.5" />
        </button>
      </div>

    </section>
  )
}

export default TopDoctors
