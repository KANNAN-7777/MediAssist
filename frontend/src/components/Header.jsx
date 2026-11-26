import React from 'react'
import { useNavigate } from 'react-router-dom'
import { assets } from '../assets/assets'
import { motion } from 'motion/react'
import {
  ShieldCheckIcon,
  CalendarDaysIcon,
  ClockIcon,
  CheckBadgeIcon,
  ArrowRightIcon,
  SparklesIcon,
  UserGroupIcon
} from '@heroicons/react/24/outline'

const Header = () => {
  const navigate = useNavigate()

  const handleFindDoctor = () => {
    navigate('/doctors')
    window.scrollTo(0, 0)
  }

  return (
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#061822] via-[#0a2230] to-[#0c3144] border border-[#13384c] shadow-[0_16px_40px_rgba(6,24,34,0.18)]">

      {/* Subtle Clinical Texture Grid (Zero AI Gradient Blobs) */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)',
          backgroundSize: '40px 40px'
        }}
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 min-h-[580px] p-6 sm:p-10 lg:p-14 items-center">

        {/* LEFT COLUMN: Editorial Clinical Copy */}
        <div className="flex flex-col justify-center">

          {/* Clinical Accreditation Badge */}
          <div className="inline-flex items-center gap-2 w-fit px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/15 backdrop-blur-md">
            <ShieldCheckIcon className="w-4 h-4 text-[#19b7c8]" />
            <span className="text-white/90 text-xs font-semibold tracking-wide">
              Verified Healthcare Network & Live OPD Queue
            </span>
          </div>

          {/* Main Headline */}
          <h1 className="mt-5 text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.15]">
            Precision healthcare,{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#19b7c8] to-[#8ff3dc]">
              crafted around your time.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="mt-4 max-w-xl text-sm sm:text-base text-white/75 leading-relaxed font-normal">
            Connect with board-certified medical specialists, schedule outpatient appointments,
            and monitor live clinic waiting queues in real time from your phone.
          </p>

          {/* Social Proof Strip */}
          <div className="flex items-center gap-3.5 mt-6 pt-5 border-t border-white/10">
            <img
              src={assets.group_profiles}
              alt="Satisfied Patients"
              className="w-24 sm:w-28 h-auto object-contain"
            />
            <div>
              <p className="text-xs sm:text-sm font-semibold text-white/95">
                50,000+ Verified Patient Consultations
              </p>
              <p className="text-[11px] text-[#8ff3dc]/90 font-medium mt-0.5 flex items-center gap-1">
                <CheckBadgeIcon className="w-3.5 h-3.5" />
                NABH & Hospital Certified Specialists
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleFindDoctor}
              className="inline-flex items-center gap-3 px-6 py-3.5 rounded-full bg-[#0d8a9d] text-white text-sm font-bold shadow-[0_4px_20px_rgba(13,138,157,0.35)] hover:bg-[#0b7787] hover:shadow-[0_6px_24px_rgba(13,138,157,0.45)] transition-all duration-200 active:scale-[0.98]"
            >
              <span>Find a Specialist</span>
              <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                <ArrowRightIcon className="w-3.5 h-3.5 text-white" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigate('/doctors')
                window.scrollTo(0, 0)
              }}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-white/90 text-sm font-semibold transition-all duration-200"
            >
              <CalendarDaysIcon className="w-4 h-4 text-[#8ff3dc]" />
              <span>Browse All Departments</span>
            </button>
          </div>

          {/* Clinical Guarantees */}
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-white/60">
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#8ff3dc]" />
              Zero Physical Waiting Room Queues
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#8ff3dc]" />
              Digital Payment & Instant Receipts
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#8ff3dc]" />
              Encrypted Medical Records
            </span>
          </div>

        </div>

        {/* RIGHT COLUMN: Tactile Medical Card Showcase with Spring Physics */}
        <div className="relative flex items-center justify-center lg:justify-end">

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 28 }}
            className="relative w-full max-w-md bg-white/[0.04] p-3 sm:p-4 rounded-3xl border border-white/15 backdrop-blur-md shadow-2xl"
          >
            {/* Main Showcase Image */}
            <div className="relative rounded-2xl overflow-hidden bg-[#0d2a3c] aspect-[4/3] border border-white/10">
              <img
                src={assets.header_img}
                alt="Doctor consultation"
                className="w-full h-full object-cover object-top"
              />

              {/* Live OPD Tracker Overlay Pill */}
              <div className="absolute top-3 left-3 bg-[#061822]/90 backdrop-blur-md border border-white/15 px-3 py-1.5 rounded-full flex items-center gap-2">
                <span className="relative flex w-2 h-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8ff3dc] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8ff3dc]" />
                </span>
                <span className="text-white text-[11px] font-semibold tracking-wide">
                  Live OPD Queue Active
                </span>
              </div>
            </div>

            {/* Bottom Floating Stats Bar */}
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="bg-white/[0.07] border border-white/10 rounded-xl p-2.5">
                <p className="text-base sm:text-lg font-bold text-white tabular-nums">15+</p>
                <p className="text-[10px] text-white/60 font-medium">Departments</p>
              </div>

              <div className="bg-white/[0.07] border border-white/10 rounded-xl p-2.5">
                <p className="text-base sm:text-lg font-bold text-[#8ff3dc] tabular-nums">99.4%</p>
                <p className="text-[10px] text-white/60 font-medium">Satisfaction</p>
              </div>

              <div className="bg-white/[0.07] border border-white/10 rounded-xl p-2.5">
                <p className="text-base sm:text-lg font-bold text-white tabular-nums">&lt;10 min</p>
                <p className="text-[10px] text-white/60 font-medium">Avg. Wait Time</p>
              </div>
            </div>

          </motion.div>

        </div>

      </div>

    </section>
  )
}

export default Header
