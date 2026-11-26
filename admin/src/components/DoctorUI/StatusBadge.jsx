import {

  CalendarDays,

  Clock3,

  Activity,

  CircleCheck,

  CircleX,

  UserX,

  CircleHelp

} from 'lucide-react'


export const statusConfig = {

  scheduled: {

    label: 'Scheduled',
    color: '#64748b',
    background: '#f1f5f9',
    chartColor: '#94a3b8',
    icon: CalendarDays

  },

  waiting: {

    label: 'Waiting',
    color: '#b45309',
    background: '#fff4df',
    chartColor: '#eab54e',
    icon: Clock3

  },

  consulting: {

    label: 'Consulting',
    color: '#087f91',
    background: '#e5f4f6',
    chartColor: '#72cbd7',
    icon: Activity

  },

  completed: {

    label: 'Completed',
    color: '#059669',
    background: '#e6f7ef',
    chartColor: '#087f91',
    icon: CircleCheck

  },

  cancelled: {

    label: 'Cancelled',
    color: '#dc5967',
    background: '#fff0f1',
    chartColor: '#e89aa4',
    icon: CircleX

  },

  no_show: {

    label: 'No Show',
    color: '#c2410c',
    background: '#fff3e8',
    chartColor: '#e9b59a',
    icon: UserX

  },

  unknown: {

    label: 'Unknown',
    color: '#64748b',
    background: '#f1f5f9',
    chartColor: '#cbd5e1',
    icon: CircleHelp

  }

}


// Normalize existing appointment data.

export const getAppointmentStatus = appointment => {

  if (!appointment) return 'unknown'

  if (appointment.cancelled === true) {

    return 'cancelled'

  }

  if (appointment.isCompleted === true) {

    return 'completed'

  }

  const status =

    appointment.queueStatus ||

    appointment.status


  return typeof status === 'string' &&

    Object.prototype.hasOwnProperty.call(

      statusConfig,

      status

    )

      ? status

      : 'unknown'

}


const StatusBadge = ({

  status,

  showIcon = true,

  className = ''

}) => {

  const config = Object.prototype.hasOwnProperty.call(

    statusConfig,

    status

  )

    ? statusConfig[status]

    : statusConfig.unknown


  const Icon = config.icon


  return (

    <span

      className={`md-status-badge ${className}`}

      style={{

        color: config.color,

        backgroundColor: config.background

      }}

    >

      {showIcon && (

        <Icon

          size={13}

          strokeWidth={1.8}

          aria-hidden="true"

        />

      )}

      {config.label}

    </span>

  )

}

export default StatusBadge