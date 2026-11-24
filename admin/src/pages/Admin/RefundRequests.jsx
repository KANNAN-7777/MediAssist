import { useContext, useEffect } from 'react'
import { AdminContext } from '../../context/AdminContext'

const RefundRequests = () => {

  const {

    aToken,
    refunds,
    refundLoading,
    refundBusy,
    refundError,
    getRefundRequests,
    approveRefund,
    syncRefund

  } = useContext(AdminContext)


  // Automatically refresh every 10 seconds

  useEffect(() => {

    if (!aToken) return

    getRefundRequests()

    const interval = setInterval(() => {

      if (!document.hidden) {

        getRefundRequests(true)

      }

    }, 10000)

    return () => clearInterval(interval)

  }, [aToken])


  const getStatus = (item) => {

    const statuses = {

      initiated: {

        label: 'Refund Initiated',

        color: 'bg-[#fff7e7] text-[#b77916] border-[#f4dfb4]'

      },

      processing: {

        label: 'Refund Processing',

        color: 'bg-[#e8f8fa] text-[#087f91] border-[#dceff2]'

      },

      processed: {

        label: 'Refund Successful',

        color: 'bg-[#eaf9f3] text-[#13845e] border-[#ccefe0]'

      },

      failed: {

        label: 'Refund Failed',

        color: 'bg-red-50 text-red-600 border-red-200'

      },

      review_required: {

        label: 'Manual Review Required',

        color: 'bg-orange-50 text-orange-600 border-orange-200'

      }

    }

    return statuses[item.refundStatus] || {

      label: 'Verification Required',

      color: 'bg-gray-50 text-gray-600 border-gray-200'

    }

  }


  const pendingCount = refunds.filter(

    item => item.refundStatus === 'initiated'

  ).length


  const processingCount = refunds.filter(

    item => item.refundStatus === 'processing'

  ).length


  const completedCount = refunds.filter(

    item => item.refundStatus === 'processed'

  ).length


  const reviewCount = refunds.filter(

    item => ![
      'initiated',
      'processing',
      'processed'
    ].includes(item.refundStatus)

  ).length


  const handleApprove = async (item) => {

    if (refundBusy) return

    const confirmed = window.confirm(

      `Approve refund of ₹${item.refundAmount || item.amount} to ${item.userData?.name || 'patient'}?`

    )

    if (!confirmed) return

    await approveRefund(item._id)

  }


  return (

    <div className="w-full min-w-0">

      {/* Header */}

      <div className="mb-6">

        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#087f91]">

          Payment Management

        </p>

        <h1 className="mt-2 text-3xl font-bold text-[#082b3a]">

          Refund Requests

        </h1>

        <p className="mt-2 text-sm text-[#71858b]">

          Manage and approve patient refund requests.

        </p>

      </div>


      {/* Statistics */}

      <div className="mb-6 grid grid-cols-2 xl:grid-cols-4 gap-4">

        <div className="rounded-2xl border border-[#dceff2] bg-white p-5 shadow-sm">

          <p className="text-xs font-semibold text-gray-500">

            Pending Approval

          </p>

          <h2 className="mt-2 text-3xl font-bold text-[#b77916]">

            {pendingCount}

          </h2>

        </div>


        <div className="rounded-2xl border border-[#dceff2] bg-white p-5 shadow-sm">

          <p className="text-xs font-semibold text-gray-500">

            Processing

          </p>

          <h2 className="mt-2 text-3xl font-bold text-[#087f91]">

            {processingCount}

          </h2>

        </div>


        <div className="rounded-2xl border border-[#dceff2] bg-white p-5 shadow-sm">

          <p className="text-xs font-semibold text-gray-500">

            Successful

          </p>

          <h2 className="mt-2 text-3xl font-bold text-[#13845e]">

            {completedCount}

          </h2>

        </div>


        <div className="rounded-2xl border border-[#dceff2] bg-white p-5 shadow-sm">

          <p className="text-xs font-semibold text-gray-500">

            Requires Review

          </p>

          <h2 className="mt-2 text-3xl font-bold text-red-500">

            {reviewCount}

          </h2>

        </div>

      </div>


      {/* Refund Records */}

      <div className="rounded-[24px] border border-[#dceff2] bg-white shadow-sm overflow-hidden">

        <div className="flex items-center justify-between gap-3 border-b border-[#edf3f4] px-5 py-5">

          <div>

            <h2 className="text-lg font-bold text-[#082b3a]">

              Refund Records

            </h2>

            <p className="text-xs text-gray-500 mt-1">

              {refunds.length} refund requests

            </p>

          </div>


          <button

            type="button"

            disabled={refundLoading}

            onClick={() => getRefundRequests()}

            className="rounded-xl border border-[#dceff2] bg-[#f3fbfd] px-4 py-2 text-xs font-semibold text-[#087f91] disabled:opacity-50"

          >

            Refresh

          </button>

        </div>


        {refundError && (

          <div className="m-4 rounded-xl bg-red-50 p-4 text-sm text-red-600">

            {refundError}

          </div>

        )}


        {refundLoading ? (

          <div className="py-16 text-center text-sm text-gray-500">

            Loading refund requests...

          </div>

        ) : refunds.length === 0 ? (

          <div className="py-16 text-center">

            <h3 className="font-semibold text-[#60777e]">

              No Refund Requests

            </h3>

            <p className="mt-2 text-sm text-gray-400">

              Refund requests will appear here after cancellation of paid appointments.

            </p>

          </div>

        ) : (

          <div className="divide-y divide-[#edf3f4]">

            {refunds.map(item => {

              const status = getStatus(item)

              const busy = refundBusy === item._id

              return (

                <div

                  key={item._id}

                  className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_0.6fr_1fr_1fr] items-center gap-5 p-5 hover:bg-[#f8fcfd]"

                >

                  {/* Patient */}

                  <div className="flex items-center gap-3">

                    {item.userData?.image && (

                      <img

                        src={item.userData.image}

                        alt="Patient"

                        className="h-12 w-12 rounded-xl object-cover border border-[#dceff2]"

                      />

                    )}

                    <div>

                      <p className="font-bold text-[#082b3a]">

                        {item.userData?.name || 'Patient'}

                      </p>

                      <p className="text-xs text-gray-500">

                        Patient

                      </p>

                    </div>

                  </div>


                  {/* Doctor */}

                  <div>

                    <p className="text-sm font-semibold text-[#082b3a]">

                      {item.docData?.name || 'Doctor'}

                    </p>

                    <p className="text-xs text-gray-500">

                      Cancelled by: {item.cancelledBy || 'Unknown'}

                    </p>

                    <p className="mt-1 text-xs text-gray-400">

                      {item.slotDate} · {item.slotTime}

                    </p>

                  </div>


                  {/* Amount */}

                  <div>

                    <p className="text-xs text-gray-500">

                      {item.refundAmount > 0
                        ? 'Refund Amount'
                        : 'Appointment Fee'}

                    </p>

                    <p className="text-lg font-bold text-[#082b3a]">

                      ₹{item.refundAmount || item.amount}

                    </p>

                  </div>


                  {/* Status */}

                  <div>

                    <span className={`inline-flex rounded-xl border px-3 py-2 text-xs font-semibold ${status.color}`}>

                      {status.label}

                    </span>

                    {item.refundId && (

                      <p className="mt-2 break-all text-[10px] text-gray-500">

                        {item.refundId}

                      </p>

                    )}

                  </div>


                  {/* Actions */}

                  <div>

                    {item.refundStatus === 'initiated' ? (

                      <button

                        type="button"

                        disabled={!!refundBusy}

                        onClick={() => handleApprove(item)}

                        className="w-full rounded-xl bg-gradient-to-r from-[#087f91] to-[#19b7c8] px-4 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-50"

                      >

                        {busy

                          ? 'Processing...'

                          : 'Approve Refund'}

                      </button>

                    ) : item.refundStatus === 'processed' ? (

                      <span className="text-sm font-bold text-[#13845e]">

                        ✓ Refund Successful

                      </span>

                    ) : (

                      <button

                        type="button"

                        disabled={!!refundBusy}

                        onClick={() => syncRefund(item._id)}

                        className="w-full rounded-xl border border-[#dceff2] bg-[#f3fbfd] px-4 py-3 text-sm font-semibold text-[#087f91] disabled:opacity-50"

                      >

                        {busy

                          ? 'Verifying...'

                          : 'Verify Status'}

                      </button>

                    )}

                  </div>

                </div>

              )

            })}

          </div>

        )}

      </div>

      <p className="mt-4 text-xs text-gray-500">

        Refund records refresh automatically every 10 seconds.

      </p>

    </div>

  )

}

export default RefundRequests