import {
  motion,
  AnimatePresence,
  useReducedMotion
} from 'motion/react'

import { useEffect, useState } from 'react'


// ==========================================
// PAGE TRANSITION
// ==========================================

export const MotionPage = ({ children, className = '' }) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.div

      initial={
        reducedMotion
          ? false
          : { opacity: 0, y: 12 }
      }

      animate={{
        opacity: 1,
        y: 0
      }}

      transition={{
        duration: reducedMotion ? 0 : 0.35,
        ease: [0.22, 1, 0.36, 1]
      }}

      className={className}

    >

      {children}

    </motion.div>

  )

}


// ==========================================
// ANIMATED CARD
// ==========================================

export const MotionCard = ({
  children,
  className = '',
  delay = 0
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.div

      initial={
        reducedMotion
          ? false
          : { opacity: 0, y: 12 }
      }

      animate={{
        opacity: 1,
        y: 0
      }}

      whileHover={
        reducedMotion
          ? undefined
          : { y: -3 }
      }

      transition={{
        duration: reducedMotion ? 0 : 0.3,
        delay: reducedMotion ? 0 : delay
      }}

      className={`md-card ${className}`}

    >

      {children}

    </motion.div>

  )

}


// ==========================================
// STAGGERED CONTAINER
// ==========================================

export const MotionList = ({
  children,
  className = ''
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.div

      initial={reducedMotion ? false : 'hidden'}

      animate="visible"

      variants={{

        hidden: {},

        visible: {

          transition: {

            staggerChildren:
              reducedMotion ? 0 : 0.045

          }

        }

      }}

      className={className}

    >

      {children}

    </motion.div>

  )

}


// ==========================================
// STAGGERED ITEM
// ==========================================

export const MotionItem = ({
  children,
  className = ''
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.div

      variants={{

        hidden: {

          opacity: reducedMotion ? 1 : 0,
          y: reducedMotion ? 0 : 8

        },

        visible: {

          opacity: 1,
          y: 0

        }

      }}

      transition={{
        duration: reducedMotion ? 0 : 0.25
      }}

      className={className}

    >

      {children}

    </motion.div>

  )

}


// ==========================================
// INTERACTIVE BUTTON
// ==========================================

export const MotionButton = ({
  children,
  className = '',
  disabled = false,
  ...props
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.button

      type="button"

      whileHover={
        disabled || reducedMotion
          ? undefined
          : { scale: 1.025 }
      }

      whileTap={
        disabled || reducedMotion
          ? undefined
          : { scale: 0.97 }
      }

      transition={{
        type: 'spring',
        stiffness: 400,
        damping: 25
      }}

      disabled={disabled}

      className={`md-button ${className}`}

      {...props}

    >

      {children}

    </motion.button>

  )

}


// ==========================================
// FLOATING ILLUSTRATION
// ==========================================

export const FloatingImage = ({
  children,
  className = ''
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.div

      animate={
        reducedMotion
          ? { y: 0 }
          : { y: [0, -6, 0] }
      }

      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              duration: 4,
              repeat: Infinity,
              ease: 'easeInOut'
            }
      }

      whileHover={
        reducedMotion
          ? undefined
          : { scale: 1.04 }
      }

      className={className}

    >

      {children}

    </motion.div>

  )

}


// ==========================================
// ANIMATED NUMBER COUNTER
// ==========================================

export const AnimatedNumber = ({
  value,
  duration = 600,
  prefix = '',
  suffix = '',
  decimals = 0
}) => {

  const reducedMotion = useReducedMotion()

  const [displayValue, setDisplayValue] =
    useState(value ?? 0)

  useEffect(() => {

    if (!Number.isFinite(value)) return

    if (reducedMotion || duration <= 0) {

      setDisplayValue(value)
      return

    }

    let frame

    const start = displayValue

    const startTime = performance.now()

    const animate = currentTime => {

      const progress = Math.min(
        1,
        (currentTime - startTime) / duration
      )

      const eased =
        1 - Math.pow(1 - progress, 3)

      setDisplayValue(
        start + (value - start) * eased
      )

      if (progress < 1) {

        frame = requestAnimationFrame(animate)

      }

    }

    frame = requestAnimationFrame(animate)

    return () => cancelAnimationFrame(frame)

  }, [value, duration, reducedMotion])

  if (!Number.isFinite(value)) {

    return <span>—</span>

  }

  return (

    <span className="tabular-nums">

      {prefix}

      {displayValue.toLocaleString('en-IN', {

        minimumFractionDigits: decimals,

        maximumFractionDigits: decimals

      })}

      {suffix}

    </span>

  )

}


// ==========================================
// LIVE CONTENT TRANSITION
// ==========================================

export const LiveTransition = ({
  contentKey,
  children
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <AnimatePresence mode="wait" initial={false}>

      <motion.div

        key={contentKey}

        initial={
          reducedMotion
            ? false
            : { opacity: 0, y: 5 }
        }

        animate={{
          opacity: 1,
          y: 0
        }}

        exit={
          reducedMotion
            ? { opacity: 1 }
            : { opacity: 0, y: -5 }
        }

        transition={{
          duration: reducedMotion ? 0 : 0.2
        }}

      >

        {children}

      </motion.div>

    </AnimatePresence>

  )

}