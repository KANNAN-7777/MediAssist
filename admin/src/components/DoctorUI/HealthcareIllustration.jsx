import { useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'


// ==========================================
// ANIMATED SVG ELEMENT
// ==========================================

const Floating = ({
  children,
  delay = 0,
  distance = 6,
  duration = 4
}) => {

  const reducedMotion = useReducedMotion()

  return (

    <motion.g

      animate={
        reducedMotion
          ? { y: 0 }
          : { y: [0, -distance, 0] }
      }

      transition={
        reducedMotion
          ? { duration: 0 }
          : {
              duration,
              delay,
              repeat: Infinity,
              ease: 'easeInOut'
            }
      }

    >

      {children}

    </motion.g>

  )

}


// ==========================================
// MEDICAL CROSS
// ==========================================

const MedicalCross = ({
  x = 0,
  y = 0,
  color = '#19b7c8'
}) => (

  <g transform={`translate(${x} ${y})`}>

    <rect
      x="-5"
      y="-17"
      width="10"
      height="34"
      rx="4"
      fill={color}
    />

    <rect
      x="-17"
      y="-5"
      width="34"
      height="10"
      rx="4"
      fill={color}
    />

  </g>

)


// ==========================================
// DASHBOARD ILLUSTRATION
// ==========================================

const DoctorArtwork = ({ colors }) => (

  <>

    <Floating distance={5}>

      {/* Doctor body */}

      <path

        d="M85 198v-32c0-35 27-51 65-51s65 16 65 51v32z"

        fill={colors.white}

        stroke="#b7dce1"

        strokeWidth="1.5"

      />

      <path

        d="M133 119l17 28 17-28v79h-34z"

        fill={colors.teal}

      />

      <path

        d="M132 119l-22 20 17 16-12 43M168 119l22 20-17 16 12 43"

        fill="none"

        stroke="#b7dce1"

        strokeWidth="2"

      />


      {/* Neck */}

      <rect
        x="135"
        y="96"
        width="30"
        height="32"
        rx="11"
        fill="#d99b78"
      />


      {/* Face */}

      <ellipse
        cx="150"
        cy="73"
        rx="36"
        ry="43"
        fill={colors.skin}
      />

      <ellipse
        cx="114"
        cy="76"
        rx="6"
        ry="9"
        fill="#efb994"
      />

      <ellipse
        cx="186"
        cy="76"
        rx="6"
        ry="9"
        fill="#efb994"
      />


      {/* Hair */}

      <path

        d="M114 72V48c0-42 72-42 72 0v24l-12-24c-17 12-35 13-54 8z"

        fill="#173c4b"

      />

      <circle cx="137" cy="74" r="2.7" fill="#173c4b" />

      <circle cx="163" cy="74" r="2.7" fill="#173c4b" />


      {/* Smile */}

      <path

        d="M140 92q10 8 20 0"

        stroke="#a65f4c"

        strokeWidth="2"

        strokeLinecap="round"

        fill="none"

      />


      {/* Stethoscope */}

      <path

        d="M116 132v22c0 25 27 25 27 0v-10M184 132v28q0 13 12 13"

        fill="none"

        stroke="#087f91"

        strokeWidth="3.5"

        strokeLinecap="round"

      />

      <circle cx="198" cy="174" r="8" fill="#087f91" />

      <circle cx="198" cy="174" r="3.5" fill="#c5e9ed" />

    </Floating>


    {/* Floating calendar */}

    <Floating delay={0.4} distance={9}>

      <g transform="translate(16 65) rotate(-12)">

        <rect
          width="66"
          height="73"
          rx="12"
          fill={colors.white}
          stroke="#b7dce1"
        />

        <path d="M0 20h66" stroke="#cce5e9" />

        <path
          d="M17 2v12M49 2v12"
          stroke="#087f91"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {Array.from({ length: 9 }).map((_, i) => (

          <rect
            key={i}
            x={10 + (i % 3) * 17}
            y={28 + Math.floor(i / 3) * 13}
            width="10"
            height="9"
            rx="2"
            fill={i === 4 ? '#087f91' : '#d5e9ed'}
          />

        ))}

      </g>

    </Floating>


    {/* Floating clipboard */}

    <Floating delay={0.8} distance={7}>

      <g transform="translate(220 125) rotate(13)">

        <rect
          width="55"
          height="76"
          rx="9"
          fill={colors.teal}
        />

        <rect
          x="7"
          y="9"
          width="41"
          height="60"
          rx="4"
          fill="#ffffff"
        />

        <rect
          x="16"
          y="3"
          width="23"
          height="12"
          rx="4"
          fill="#19b7c8"
        />

        <path

          d="m14 29 5 5 10-12M14 46h27M14 56h20"

          fill="none"

          stroke="#19b7c8"

          strokeWidth="3"

          strokeLinecap="round"

          strokeLinejoin="round"

        />

      </g>

    </Floating>

  </>

)


// ==========================================
// APPOINTMENTS ILLUSTRATION
// ==========================================

const CalendarArtwork = ({ colors }) => (

  <>

    <Floating distance={7}>

      <g transform="translate(62 39) rotate(-7 70 70)">

        <rect
          width="150"
          height="150"
          rx="20"
          fill="#b9dfe4"
          transform="translate(6 8)"
        />

        <rect
          width="150"
          height="150"
          rx="20"
          fill={colors.white}
          stroke="#cce5e9"
        />

        <path

          d="M0 20Q0 0 20 0H130Q150 0 150 20V39H0Z"

          fill={colors.teal}

        />

        <path

          d="M36 -5v20M114 -5v20"

          stroke="#173c4b"

          strokeWidth="8"

          strokeLinecap="round"

        />

        {Array.from({ length: 12 }).map((_, i) => (

          <rect

            key={i}

            x={16 + (i % 4) * 32}

            y={54 + Math.floor(i / 4) * 28}

            width="23"

            height="20"

            rx="5"

            fill={

              i === 5

                ? '#19b7c8'

                : '#e5f4f6'

            }

          />

        ))}

        <path

          d="m54 92 5 5 9-10"

          stroke="white"

          strokeWidth="2.5"

          strokeLinecap="round"

          fill="none"

        />

      </g>

    </Floating>


    {/* Clock */}

    <Floating delay={0.5} distance={9}>

      <circle
        cx="220"
        cy="161"
        r="42"
        fill="#b7dce1"
        transform="translate(3 5)"
      />

      <circle
        cx="220"
        cy="161"
        r="42"
        fill={colors.white}
        stroke="#cce5e9"
        strokeWidth="2"
      />

      <circle

        cx="220"

        cy="161"

        r="33"

        fill="#edf8fa"

      />

      <path

        d="M220 137v24l17 11"

        fill="none"

        stroke="#087f91"

        strokeWidth="4"

        strokeLinecap="round"

      />

      <circle cx="220" cy="161" r="4" fill="#087f91" />

    </Floating>

  </>

)


// ==========================================
// LIVE QUEUE ILLUSTRATION
// ==========================================

const QueueArtwork = ({ colors }) => {

  const reducedMotion = useReducedMotion()

  return (

    <>

      <Floating>

        {/* Token display */}

        <rect

          x="70"

          y="30"

          width="160"

          height="78"

          rx="15"

          fill={colors.teal}

        />

        <rect
          x="80"
          y="40"
          width="140"
          height="58"
          rx="9"
          fill="#062c3b"
        />

        <text

          x="150"

          y="58"

          fontSize="10"

          fill="#b7e7ec"

          textAnchor="middle"

        >

          NOW SERVING

        </text>

        <text

          x="150"

          y="83"

          fontSize="22"

          fontWeight="700"

          fill="#ffffff"

          textAnchor="middle"

        >

          QUEUE

        </text>

        <motion.circle

          cx="207"

          cy="52"

          r="4"

          fill="#34d399"

          animate={

            reducedMotion

              ? { opacity: 1 }

              : { opacity: [1, 0.4, 1] }

          }

          transition={

            reducedMotion

              ? { duration: 0 }

              : { duration: 2, repeat: Infinity }

          }

        />

      </Floating>


      {/* Waiting room chairs */}

      {[65, 150, 235].map((x, i) => (

        <Floating

          key={x}

          delay={i * 0.35}

          distance={4}

        >

          <g transform={`translate(${x - 27} 131)`}>

            <rect

              width="54"

              height="45"

              rx="11"

              fill={colors.teal}

            />

            <rect

              x="-4"

              y="36"

              width="62"

              height="18"

              rx="7"

              fill="#19b7c8"

            />

            <path

              d="M5 54v18M49 54v18"

              stroke="#173c4b"

              strokeWidth="5"

              strokeLinecap="round"

            />

            <path

              d="M4 16h46"

              stroke="#ffffff"

              opacity=".2"

              strokeWidth="2"

            />

          </g>

        </Floating>

      ))}

    </>

  )

}


// ==========================================
// PATIENT HISTORY ILLUSTRATION
// ==========================================

const HistoryArtwork = ({ colors }) => (

  <>

    {/* Folder */}

    <Floating distance={6}>

      <path

        d="M43 66Q43 54 55 54H108L127 72H246Q258 72 258 84V186Q258 199 245 199H56Q43 199 43 186Z"

        fill={colors.teal}

      />


      {/* Documents */}

      <g transform="translate(91 25) rotate(-8)">

        <rect

          width="105"

          height="145"

          rx="10"

          fill={colors.white}

          stroke="#cce5e9"

        />

        <rect

          x="17"

          y="20"

          width="38"

          height="35"

          rx="7"

          fill="#ddf3f6"

        />

        <circle

          cx="36"

          cy="31"

          r="7"

          fill="#087f91"

        />

        <path

          d="M23 50q0-20 13-13 13-7 13 13"

          fill="#19b7c8"

        />

        {[74, 89, 104, 119].map(y => (

          <rect

            key={y}

            x="16"

            y={y}

            width="71"

            height="6"

            rx="3"

            fill="#cce5e9"

          />

        ))}

      </g>


      {/* Front folder */}

      <path

        d="M43 105H258L244 199H56Z"

        fill="#19b7c8"

      />

      <rect

        x="65"

        y="127"

        width="54"

        height="30"

        rx="6"

        fill="#ffffff"

        opacity=".9"

      />

      <path

        d="M77 142h30"

        stroke="#087f91"

        strokeWidth="3"

        strokeLinecap="round"

      />

    </Floating>


    {/* Magnifying glass */}

    <Floating delay={0.5} distance={10}>

      <circle

        cx="230"

        cy="131"

        r="33"

        fill="#ffffff"

        fillOpacity=".75"

        stroke="#087f91"

        strokeWidth="9"

      />

      <path

        d="m253 155 27 29"

        stroke="#087f91"

        strokeWidth="13"

        strokeLinecap="round"

      />

      <path

        d="M214 115q12-12 24-3"

        stroke="#ffffff"

        strokeWidth="5"

        fill="none"

        strokeLinecap="round"

      />

    </Floating>

  </>

)


// ==========================================
// COLLECTIONS ILLUSTRATION
// ==========================================

const CollectionsArtwork = ({ colors }) => (

  <>

    {/* Receipt */}

    <Floating delay={0.3}>

      <g transform="translate(107 22) rotate(-9)">

        <path

          d="M0 0H85V128L71 118L57 128L43 118L28 128L14 118L0 128Z"

          fill={colors.white}

          stroke="#cce5e9"

        />

        <text

          x="42"

          y="37"

          textAnchor="middle"

          fontSize="25"

          fontWeight="700"

          fill="#087f91"

        >

          ₹

        </text>

        {[52, 65, 78, 91].map(y => (

          <path

            key={y}

            d={`M15 ${y}H70`}

            stroke="#b7dce1"

            strokeWidth="5"

            strokeLinecap="round"

          />

        ))}

      </g>

    </Floating>


    {/* Wallet */}

    <Floating distance={5}>

      <rect

        x="42"

        y="96"

        width="208"

        height="108"

        rx="21"

        fill="#065b69"

        transform="translate(3 6)"

      />

      <rect

        x="42"

        y="96"

        width="208"

        height="108"

        rx="21"

        fill={colors.teal}

      />

      <rect

        x="185"

        y="126"

        width="76"

        height="45"

        rx="12"

        fill="#19b7c8"

      />

      <circle

        cx="205"

        cy="149"

        r="7"

        fill="#e1f3f5"

      />

    </Floating>


    {/* Floating rupee coins */}

    {[

      [60, 55, 26],

      [232, 57, 30],

      [267, 94, 19]

    ].map(([x, y, radius], i) => (

      <Floating

        key={i}

        distance={9}

        delay={i * 0.45}

      >

        <circle

          cx={x}

          cy={y}

          r={radius}

          fill="#eab54e"

          stroke="#d39c35"

          strokeWidth="3"

        />

        <circle

          cx={x}

          cy={y}

          r={radius - 6}

          fill="#f7d787"

          stroke="#ffffff"

          strokeOpacity=".6"

        />

        <text

          x={x}

          y={y + radius * 0.35}

          textAnchor="middle"

          fontSize={radius}

          fontWeight="700"

          fill="#946212"

        >

          ₹

        </text>

      </Floating>

    ))}

  </>

)


// ==========================================
// PROFILE ILLUSTRATION
// ==========================================

const ProfileArtwork = ({ colors }) => (

  <>

    {/* Medical certificate */}

    <Floating distance={6}>

      <g transform="translate(42 55) rotate(-8)">

        <rect

          width="165"

          height="125"

          rx="12"

          fill="#b7dce1"

          transform="translate(5 7)"

        />

        <rect

          width="165"

          height="125"

          rx="12"

          fill={colors.white}

          stroke="#b7dce1"

          strokeWidth="2"

        />

        <rect

          x="10"

          y="10"

          width="145"

          height="105"

          rx="7"

          fill="none"

          stroke="#cce5e9"

        />

        <MedicalCross x={82} y={35} />

        <rect x="35" y="64" width="95" height="6" rx="3" fill="#087f91" />

        <rect x="46" y="79" width="73" height="5" rx="3" fill="#b7dce1" />

        <rect x="57" y="91" width="50" height="5" rx="3" fill="#b7dce1" />

      </g>

    </Floating>


    {/* Doctor ID card */}

    <Floating delay={0.6} distance={8}>

      <g transform="translate(189 85) rotate(12)">

        <rect

          width="84"

          height="116"

          rx="13"

          fill={colors.teal}

        />

        <rect

          x="7"

          y="15"

          width="70"

          height="94"

          rx="8"

          fill="#ffffff"

        />

        <circle

          cx="42"

          cy="48"

          r="19"

          fill="#ddf3f6"

        />

        <circle cx="42" cy="42" r="7" fill="#087f91" />

        <path

          d="M28 60q0-17 14-11 14-6 14 11"

          fill="#19b7c8"

        />

        <rect x="20" y="76" width="44" height="5" rx="2" fill="#087f91" />

        <rect x="24" y="87" width="36" height="4" rx="2" fill="#cce5e9" />

        <rect x="27" y="5" width="30" height="5" rx="3" fill="#ddf3f6" />

      </g>

    </Floating>

  </>

)


// ==========================================
// MAIN REUSABLE ILLUSTRATION COMPONENT
// ==========================================

const HealthcareIllustration = ({

  type = 'dashboard',

  className = ''

}) => {

  const reducedMotion = useReducedMotion()

  const id = useId().replace(/:/g, '')


  const colors = {

    teal: `url(#${id}-teal)`,

    white: `url(#${id}-white)`,

    skin: `url(#${id}-skin)`

  }


  const illustrations = {

    dashboard: DoctorArtwork,

    appointments: CalendarArtwork,

    queue: QueueArtwork,

    history: HistoryArtwork,

    collections: CollectionsArtwork,

    profile: ProfileArtwork

  }


  const Artwork =

    illustrations[type] || DoctorArtwork


  return (

    <motion.div
  className={`md-illustration ${className}`}
  style={{
    width: className.includes('md-empty-illustration')
      ? 90
      : 185,
    maxWidth: '35%',
    flexShrink: 0,
    position: 'relative'
  }}
      initial={

        reducedMotion

          ? false

          : { opacity: 0, scale: 0.94 }

      }

      animate={{

        opacity: 1,

        scale: 1

      }}

      whileHover={

        reducedMotion

          ? undefined

          : { scale: 1.035 }

      }

      transition={{

        duration: reducedMotion ? 0 : 0.45

      }}

    >

      <svg
  viewBox="0 0 300 230"
  width="185"
  height="142"
  xmlns="http://www.w3.org/2000/svg"
  aria-hidden="true"
  style={{
    display: 'block',
    width: '100%',
    height: 'auto',
    maxHeight: '142px'
  }}
>

        <defs>

          <linearGradient

            id={`${id}-teal`}

            x1="0"

            y1="0"

            x2="1"

            y2="1"

          >

            <stop offset="0%" stopColor="#23b7c7" />

            <stop offset="100%" stopColor="#087f91" />

          </linearGradient>


          <linearGradient

            id={`${id}-white`}

            x1="0"

            y1="0"

            x2="1"

            y2="1"

          >

            <stop offset="0%" stopColor="#ffffff" />

            <stop offset="100%" stopColor="#e0eef1" />

          </linearGradient>


          <linearGradient

            id={`${id}-skin`}

            x1="0"

            y1="0"

            x2="1"

            y2="1"

          >

            <stop offset="0%" stopColor="#f5c9a9" />

            <stop offset="100%" stopColor="#e6aa83" />

          </linearGradient>

        </defs>


        {/* Soft background */}

        <circle

          cx="150"

          cy="111"

          r="91"

          fill="#c5e9ed"

          opacity=".75"

        />

        <circle

          cx="150"

          cy="111"

          r="75"

          fill="#e1f3f5"

        />


        {/* Ground shadow */}

        <ellipse

          cx="150"

          cy="213"

          rx="104"

          ry="9"

          fill="#087f91"

          opacity=".09"

        />


        {/* Main artwork */}

        <Artwork colors={colors} />


        {/* Floating medical decoration */}

        <Floating delay={0.6} distance={8}>

          <MedicalCross

            x={264}

            y={25}

            color="#19b7c8"

          />

        </Floating>


        {/* Floating particles */}

        <Floating delay={1} distance={5}>

          <circle cx="35" cy="29" r="5" fill="#19b7c8" />

          <circle cx="278" cy="145" r="4" fill="#087f91" />

          <circle cx="28" cy="180" r="6" fill="#b3dfe4" />

        </Floating>

      </svg>

    </motion.div>

  )

}

export default HealthcareIllustration