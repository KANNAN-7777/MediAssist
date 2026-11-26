import { useState, useEffect, useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'


// ==========================================
// CHART CONFIGURATION
// ==========================================

const RADIUS = 65

const CIRCUMFERENCE = 2 * Math.PI * RADIUS


// ==========================================
// INTERACTIVE DONUT CHART
// ==========================================

const DonutChart = ({

  title = 'Patient Summary',

  subtitle,

  data = [],

  ready = true,

  centerLabel = 'Appointments',

  prefix = '',

  className = ''

}) => {

  const reducedMotion = useReducedMotion()

  const chartId = useId()

  const [selected, setSelected] = useState(null)

  const [hovered, setHovered] = useState(null)


  // ========================================
  // VALIDATE CHART DATA
  // ========================================

  const items = Array.isArray(data)

    ? data.filter(item =>

        item &&

        typeof item.label === 'string' &&

        Number.isFinite(item.value) &&

        item.value >= 0

      )

    : []


  const total = items.reduce(

    (sum, item) => sum + item.value,

    0

  )


  // ========================================
  // CALCULATE CHART SEGMENTS
  // ========================================

  let offset = 0

  const segments = items.map((item, index) => {

    const percentage = total > 0

      ? (item.value / total) * 100

      : 0


    const segment = {

      ...item,

      key: String(item.id ?? item.label) + '-' + index,

      percentage,

      offset,

      color: item.color || '#087f91'

    }


    offset += percentage

    return segment

  })


  // ========================================
  // INTERACTIVE SELECTION
  // ========================================

  const activeKey = hovered || selected

  const activeItem = segments.find(

    item => item.key === activeKey

  )


  const displayValue = activeItem?.value ?? total

  const displayLabel = activeItem?.label || centerLabel


  const toggleSelection = key => {

    setSelected(previous =>

      previous === key

        ? null

        : key

    )

  }


  useEffect(() => {

    if (!ready) {

      setSelected(null)

      setHovered(null)

    }

  }, [ready])


  // ========================================
  // FORMAT NUMBERS
  // ========================================

  const formatValue = value =>

    `${prefix}${value.toLocaleString('en-IN', {

      maximumFractionDigits: 2

    })}`


  const formattedCenterValue = ready

    ? formatValue(displayValue)

    : '—'


  const centerFontSize =

    formattedCenterValue.length > 9

      ? 15

      : formattedCenterValue.length > 7

        ? 19

        : formattedCenterValue.length > 5

          ? 24

          : prefix

            ? 28

            : 34


  // ========================================
  // MAIN USER INTERFACE
  // ========================================

  return (

    <section className={`md-card md-donut-card ${className}`}>


      {/* ==================================
          CHART HEADER
      ================================== */}

      <div className="flex items-center justify-between gap-2">

        <h2 className="text-sm font-semibold text-[#062c3b]">

          {title}

        </h2>


        {subtitle && (

          <span className="rounded-md bg-[#edf8fa] px-2 py-1 text-[11px] font-medium text-[#087f91]">

            {subtitle}

          </span>

        )}

      </div>


      {/* ==================================
          ANIMATED DONUT CHART
      ================================== */}

      <div className="md-donut-visual">

        <svg

          viewBox="0 0 180 180"

          className="w-full overflow-visible"

          role="img"

          aria-labelledby={chartId}

        >

          <title id={chartId}>

            {ready

              ? `${title}. ${items.map(

                  item => `${item.label}: ${formatValue(item.value)}`

                ).join(', ')}`

              : `${title} unavailable`}

          </title>


          {/* Background ring */}

          <circle

            cx="90"

            cy="90"

            r={RADIUS}

            fill="none"

            stroke="#edf3f5"

            strokeWidth="21"

          />


          {/* Animated chart segments */}

          <g transform="rotate(-90 90 90)">

            {ready && segments

              .filter(item => item.value > 0)

              .map(item => {

                const segmentLength =

                  (item.percentage / 100) * CIRCUMFERENCE


                const segmentOffset =

                  -(item.offset / 100) * CIRCUMFERENCE


                return (

                  <motion.circle

                    key={item.key}

                    cx="90"

                    cy="90"

                    r={RADIUS}

                    fill="none"

                    stroke={item.color}

                    strokeLinecap="butt"

                    strokeDasharray={`0 ${CIRCUMFERENCE}`}

                    strokeDashoffset={segmentOffset}

                    strokeWidth={21}


                    initial={

                      reducedMotion

                        ? false

                        : {

                            strokeDasharray:

                              `0 ${CIRCUMFERENCE}`

                          }

                    }


                    animate={{

                      strokeDasharray:

                        `${segmentLength} ${CIRCUMFERENCE}`,

                      strokeDashoffset:

                        segmentOffset,

                      strokeWidth:

                        activeKey === item.key

                          ? 26

                          : 21,

                      opacity:

                        !activeItem ||

                        activeKey === item.key

                          ? 1

                          : 0.22

                    }}


                    transition={{

                      strokeDasharray: {

                        duration: reducedMotion ? 0 : 0.65,

                        ease: 'easeOut'

                      },

                      strokeDashoffset: {

                        duration: reducedMotion ? 0 : 0.65,

                        ease: 'easeOut'

                      },

                      strokeWidth: {

                        duration: reducedMotion ? 0 : 0.2

                      },

                      opacity: {

                        duration: reducedMotion ? 0 : 0.2

                      }

                    }}


                    className="cursor-pointer"


                    onMouseEnter={() =>

                      setHovered(item.key)

                    }


                    onMouseLeave={() =>

                      setHovered(null)

                    }


                    onClick={() =>

                      toggleSelection(item.key)

                    }

                  />

                )

              })}

          </g>


          {/* Animated center value */}

          <motion.text

            key={formattedCenterValue}

            x="90"

            y="92"

            textAnchor="middle"

            fontSize={centerFontSize}

            fontWeight="700"

            fill="#062c3b"

            initial={

              reducedMotion

                ? false

                : { opacity: 0.5 }

            }

            animate={{ opacity: 1 }}

            transition={{

              duration: reducedMotion ? 0 : 0.25

            }}

            pointerEvents="none"

          >

            {formattedCenterValue}

          </motion.text>


          {/* Center label */}

          <text

            x="90"

            y="110"

            textAnchor="middle"

            fontSize="10"

            fill="#64748b"

            pointerEvents="none"

          >

            {ready

              ? displayLabel

              : 'Unavailable'}

          </text>

        </svg>

      </div>


      {/* ==================================
          INTERACTIVE CHART LEGEND
      ================================== */}

      <div className="md-donut-legend">

        {segments.map(item => (

          <motion.button

            key={item.key}

            type="button"

            disabled={!ready}

            aria-pressed={selected === item.key}

            aria-label={`${item.label}: ${

              ready

                ? formatValue(item.value)

                : 'Unavailable'

            }`}


            whileTap={

              ready && !reducedMotion

                ? { scale: 0.98 }

                : undefined

            }


            onClick={() =>

              toggleSelection(item.key)

            }


            onMouseEnter={() => {

              if (ready) {

                setHovered(item.key)

              }

            }}


            onMouseLeave={() =>

              setHovered(null)

            }


            className={`md-legend-row ${

              selected === item.key

                ? 'md-legend-active'

                : ''

            }`}

          >

            {/* Status color */}

            <span

              className="h-2.5 w-2.5 shrink-0 rounded-sm"

              style={{

                backgroundColor: item.color

              }}

            />


            {/* Status label */}

            <span className="min-w-0 flex-1 text-left text-xs text-slate-600">

              {item.label}

            </span>


            {/* Status value */}

            <span className="text-xs font-semibold tabular-nums text-[#062c3b]">

              {ready

                ? formatValue(item.value)

                : '—'}

            </span>

          </motion.button>

        ))}

      </div>


      {/* ==================================
          RESET SELECTION
      ================================== */}

      {ready && selected && activeItem && (

        <motion.button

          type="button"

          initial={

            reducedMotion

              ? false

              : { opacity: 0 }

          }

          animate={{ opacity: 1 }}

          transition={{

            duration: reducedMotion ? 0 : 0.2

          }}

          onClick={() => {

            setSelected(null)

            setHovered(null)

          }}

          className="mt-2 w-full rounded-md py-1.5 text-center text-[11px] font-medium text-[#087f91] transition-colors hover:bg-[#edf8fa]"

        >

          View total

        </motion.button>

      )}


      {/* ==================================
          EMPTY STATE
      ================================== */}

      {ready && total === 0 && (

        <p className="mt-3 text-center text-xs text-slate-500">

          No records available

        </p>

      )}

    </section>

  )

}

export default DonutChart