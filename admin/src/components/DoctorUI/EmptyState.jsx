import { motion, useReducedMotion } from 'motion/react'

import HealthcareIllustration from './HealthcareIllustration'

import { MotionButton } from './Motion'


const EmptyState = ({

  title = 'No records available',

  description,

  illustration = 'appointments',

  actionLabel,

  onAction,

  compact = false

}) => {

  const reducedMotion = useReducedMotion()


  return (

    <motion.div

      initial={

        reducedMotion
          ? false
          : { opacity: 0, y: 8 }

      }

      animate={{ opacity: 1, y: 0 }}

      transition={{

        duration: reducedMotion ? 0 : 0.3

      }}

      className={`md-empty-state ${

        compact ? 'md-empty-compact' : ''

      }`}

    >

      <HealthcareIllustration

        type={illustration}

        className="md-empty-illustration"

      />


      <h3 className="text-sm font-semibold text-[#062c3b]">

        {title}

      </h3>


      {description && (

        <p className="mt-1 max-w-xs text-center text-xs leading-relaxed text-slate-500">

          {description}

        </p>

      )}


      {actionLabel && typeof onAction === 'function' && (

        <MotionButton

          className="md-button-primary mt-3"

          onClick={onAction}

        >

          {actionLabel}

        </MotionButton>

      )}

    </motion.div>

  )

}

export default EmptyState