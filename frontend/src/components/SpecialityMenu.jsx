import React from 'react'
import { specialityData } from '../assets/assets'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { SparklesIcon } from '@heroicons/react/24/outline'

const SpecialityMenu = () => {
  return (
    <section id="speciality" className="py-12 sm:py-16">

      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto px-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#eefafc] border border-[#d2eef2] text-[#0d8a9d] text-xs font-semibold">
          <SparklesIcon className="w-3.5 h-3.5 text-[#0d8a9d]" />
          <span>Medical Specialties</span>
        </div>

        <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-[#061822] tracking-tight">
          Find Care by Clinical Specialty
        </h2>

        <p className="mt-2 text-xs sm:text-sm text-[#58717d] leading-relaxed">
          Select a department to view verified doctors, real-time availability, and direct appointment slots.
        </p>
      </div>

      {/* Specialties Horizontal Carousel / Grid */}
      <div className="mt-9">
        <div className="flex gap-4 sm:gap-6 overflow-x-auto pb-4 px-2 sm:px-4 sm:justify-center scrollbar-hide">
          {specialityData.map((item, index) => (
            <Link
              key={index}
              to={`/doctors/${item.speciality}`}
              onClick={() => window.scrollTo(0, 0)}
              className="group flex-shrink-0 w-[112px] sm:w-[128px] flex flex-col items-center focus:outline-none"
            >
              <motion.div
                whileHover={{ y: -5, scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white border border-[#e2eaed] group-hover:border-[#0d8a9d] shadow-[0_2px_8px_rgba(8,35,48,0.04)] group-hover:shadow-[0_12px_24px_rgba(13,138,157,0.12)] flex items-center justify-center p-3 transition-colors duration-200"
              >
                <div className="absolute inset-1.5 rounded-xl bg-[#f8fafb] group-hover:bg-[#eefafc] transition-colors duration-200" />
                <img
                  src={item.image}
                  alt={item.speciality}
                  className="relative z-10 w-12 h-12 sm:w-14 sm:h-14 object-contain transition-transform duration-200 group-hover:scale-105"
                />
              </motion.div>

              <p className="mt-3 text-xs font-semibold text-[#061822] text-center leading-snug group-hover:text-[#0d8a9d] transition-colors duration-200">
                {item.speciality}
              </p>
            </Link>
          ))}
        </div>
      </div>

    </section>
  )
}

export default SpecialityMenu
