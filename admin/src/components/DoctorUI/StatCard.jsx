import { motion, useReducedMotion } from 'motion/react'

import { Activity } from 'lucide-react'


const tones = {

  teal: {
    background: '#e1f3f5',
    color: '#087f91'
  },

  green: {
    background: '#e6f7ef',
    color: '#059669'
  },

  amber: {
    background: '#fff4df',
    color: '#b45309'
  },

  blue: {
    background: '#edf4ff',
    color: '#2563eb'
  },

  purple: {
    background: '#f3efff',
    color: '#7c3aed'
  },

  red: {
    background: '#fff0f1',
    color: '#dc5967'
  },

  neutral: {
    background: '#f1f5f9',
    color: '#64748b'
  }

}


const StatCard = ({

  label,

  value,

  icon: Icon = Activity,

  tone = 'teal',

  prefix = '',

  suffix = '',

  description,

  delay = 0,

  className = ''

}) => {

  const reducedMotion = useReducedMotion()

  const colors = tones[tone] || tones.teal


  const displayValue = Number.isFinite(value)

    ? `${prefix}${value.toLocaleString('en-IN', {

        maximumFractionDigits: 2

      })}${suffix}`

    : '—'


  return (

    <motion.div

      initial={

        reducedMotion
          ? false
          : { opacity: 0, y: 10 }

      }

      animate={{ opacity: 1, y: 0 }}

      whileHover={

        reducedMotion
          ? undefined
          : { y: -3 }

      }

      transition={{

        duration: reducedMotion ? 0 : 0.3,

        delay: reducedMotion ? 0 : delay

      }}

      className={`md-card md-stat-card ${className}`}

    >

      {/* Icon */}

      <div

        className="md-stat-icon"

        style={{

          backgroundColor: colors.background,

          color: colors.color

        }}

      >

        <Icon size={21} strokeWidth={1.8} />

      </div>


      {/* Statistic */}

      <div className="min-w-0 flex-1">

        <p className="md-stat-label">

          {label}

        </p>


        <motion.p

          key={displayValue}

          initial={
            reducedMotion ? false : { opacity: 0.5 }
          }

          animate={{ opacity: 1 }}

          transition={{
            duration: reducedMotion ? 0 : 0.25
          }}

          className="md-stat-value tabular-nums"

        >

          {displayValue}

        </motion.p>


        {description && (

          <p className="mt-1 text-[11px] text-slate-500">

            {description}

          </p>

        )}

      </div>

    </motion.div>

  )

}

export default StatCard