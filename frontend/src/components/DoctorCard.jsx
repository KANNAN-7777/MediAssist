import React from 'react'
import { motion } from 'motion/react'
import {
  CheckBadgeIcon,
  CalendarDaysIcon,
  ClockIcon,
  MapPinIcon
} from '@heroicons/react/20/solid'

const DoctorCard = ({
  doctor,
  currencySymbol = '$',
  onClick
}) => {
  const isAvailable = doctor?.available !== false

  return (
    <motion.article
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 400, damping: 26 }}
      onClick={() => {
        if (isAvailable && onClick) onClick()
      }}
      className={`group relative bg-white rounded-2xl border border-[#e2eaed] hover:border-[#cbd8de] overflow-hidden shadow-[0_2px_8px_rgba(8,35,48,0.04)] hover:shadow-[0_12px_32px_rgba(8,35,48,0.08)] flex flex-col justify-between transition-colors ${
        isAvailable ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
      }`}
    >
      <div>
        {/* Doctor Photo Header */}
        <div className="relative aspect-[4/3] bg-[#f0f5f7] overflow-hidden">
          <img
            src={doctor.image}
            alt={doctor.name}
            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />

          {/* Live Availability Badge */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-md border border-[#e2eaed] text-[11px] font-semibold shadow-sm">
            {isAvailable ? (
              <>
                <span className="w-2 h-2 rounded-full bg-[#0d9468] animate-pulse" />
                <span className="text-[#061822]">Available</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-[#e11d48]" />
                <span className="text-[#58717d]">Fully Booked</span>
              </>
            )}
          </div>
        </div>

        {/* Doctor Details */}
        <div className="p-4 sm:p-5">
          {/* Specialty */}
          <div className="flex items-center gap-1 text-xs font-semibold text-[#0d8a9d] tracking-wide uppercase">
            <span>{doctor.speciality}</span>
            <CheckBadgeIcon className="w-4 h-4 text-[#0d8a9d]" />
          </div>

          {/* Doctor Name */}
          <h3 className="mt-1 text-base sm:text-lg font-bold text-[#061822] group-hover:text-[#0d8a9d] transition-colors truncate">
            {doctor.name}
          </h3>

          {/* Clinical Credentials */}
          <p className="text-xs text-[#58717d] mt-1 font-medium flex items-center gap-2">
            <span>{doctor.degree || 'MBBS, MD'}</span>
            <span>•</span>
            <span>{doctor.experience || '5+ Years Exp.'}</span>
          </p>

          {doctor.address?.line1 && (
            <p className="text-[11px] text-[#58717d] mt-2 flex items-center gap-1 truncate">
              <MapPinIcon className="w-3.5 h-3.5 text-[#8aa1ac] flex-shrink-0" />
              <span className="truncate">{doctor.address.line1}</span>
            </p>
          )}
        </div>
      </div>

      {/* Footer Strip */}
      <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[#edf3f5] flex items-center justify-between gap-3 bg-[#fafcfd]">
        <div>
          <span className="text-[10px] uppercase font-semibold text-[#58717d] tracking-wider">
            Consult Fee
          </span>
          <p className="text-sm sm:text-base font-extrabold text-[#061822] tabular-nums">
            {currencySymbol}{doctor.fees}
          </p>
        </div>

        <button
          type="button"
          disabled={!isAvailable}
          className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
            isAvailable
              ? 'bg-[#eefafc] text-[#0d8a9d] group-hover:bg-[#0d8a9d] group-hover:text-white shadow-sm'
              : 'bg-[#f0f4f6] text-[#8aa1ac] cursor-not-allowed'
          }`}
        >
          <CalendarDaysIcon className="w-4 h-4" />
          <span>{isAvailable ? 'Book' : 'Unavailable'}</span>
        </button>
      </div>
    </motion.article>
  )
}

export default DoctorCard
