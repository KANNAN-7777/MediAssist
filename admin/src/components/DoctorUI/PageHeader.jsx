import { motion, useReducedMotion } from 'motion/react'
import HealthcareIllustration from './HealthcareIllustration'

const PageHeader = ({
  eyebrow = 'MediAssist',
  title,
  description,
  illustration = 'dashboard',
  children,
  className = ''
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.section
      initial={reducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: reducedMotion ? 0 : 0.35
      }}
      className={`relative flex min-h-[140px] w-full items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#cce5e9] bg-gradient-to-r from-[#ddf3f6] to-[#effafa] p-4 sm:px-6 ${className}`}
    >

      {/* Decorative background */}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[30px] border-white/30"
      />

      {/* Page information */}

      <div className="relative z-10 min-w-0 flex-1">

        {eyebrow && (
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#087f91]">
            {eyebrow}
          </p>
        )}

        <h1 className="break-words text-xl font-semibold leading-tight text-[#062c3b] sm:text-2xl">
          {title}
        </h1>

        {description && (
          <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
            {description}
          </p>
        )}

        {children && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {children}
          </div>
        )}

      </div>

      {/* Controlled illustration dimensions */}

      {illustration && (

        <div
          className="relative flex shrink-0 items-center justify-center overflow-hidden"
          style={{
            width: 'clamp(85px, 17vw, 190px)',
            maxWidth: '35%',
            height: '140px'
          }}
        >

          <div
            className="flex w-full items-center justify-center [&>.md-illustration]:!w-full [&>.md-illustration]:!max-w-full"
          >

            <HealthcareIllustration type={illustration} />

          </div>

        </div>

      )}

    </motion.section>

  )

}

export default PageHeader