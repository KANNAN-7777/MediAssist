import React from 'react'

const RefundStatus = ({ appointment }) => {

  if (!appointment?.cancelled) return null

  if (appointment.paymentMethod === 'Cash') return null

  const status = appointment.refundStatus

  const statuses = {

    initiated: {

      label: 'Refund Initiated',

      color: 'bg-[#fff7e7] border-[#f4dfb4] text-[#b77916]'

    },

    processing: {

      label: 'Refund Processing',

      color: 'bg-[#e8f8fa] border-[#dceff2] text-[#087f91]'

    },

    processed: {

      label: 'Refund Successful',

      color: 'bg-[#eaf9f3] border-[#ccefe0] text-[#13845e]'

    },

    failed: {

      label: 'Refund Failed',

      color: 'bg-red-50 border-red-200 text-red-600'

    },

    review_required: {

      label: 'Refund Under Review',

      color: 'bg-orange-50 border-orange-200 text-orange-600'

    }

  }

  let refund = statuses[status]

  if (!refund) {

    if (
      !appointment.payment &&
      !appointment.refundId &&
      !appointment.refund
    ) return null

    refund = {

      label: 'Refund Under Review',

      color: 'bg-orange-50 border-orange-200 text-orange-600'

    }

  }

  return (

    <div

      role="status"

      className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-semibold ${refund.color}`}

    >

      <svg

        className="w-4 h-4"

        fill="none"

        stroke="currentColor"

        strokeWidth="1.8"

        viewBox="0 0 24 24"

      >

        {status === 'processed' ? (

          <path

            strokeLinecap="round"

            strokeLinejoin="round"

            d="M5 12l4 4L19 6"

          />

        ) : (

          <>

            <rect

              x="2"

              y="5"

              width="20"

              height="14"

              rx="2"

            />

            <path

              strokeLinecap="round"

              d="M2 10h20"

            />

          </>

        )}

      </svg>

      {refund.label}

    </div>

  )

}

export default RefundStatus