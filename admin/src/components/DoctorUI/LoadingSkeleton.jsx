const LoadingSkeleton = ({

  type = 'page',

  rows = 4

}) => {

  const rowCount = Number.isInteger(rows)

    ? Math.min(20, Math.max(1, rows))

    : 4


  if (type === 'stats') {

    return (

      <div

        className="md-stats-grid"

        role="status"

        aria-label="Loading statistics"

      >

        {[0, 1, 2].map(index => (

          <div

            key={index}

            className="md-card flex items-center gap-3"

          >

            <div className="md-skeleton h-11 w-11 shrink-0" />


            <div className="flex-1 space-y-2">

              <div className="md-skeleton h-3 w-3/4" />

              <div className="md-skeleton h-7 w-1/3" />

            </div>

          </div>

        ))}

      </div>

    )

  }


  if (type === 'table') {

    return (

      <div

        role="status"

        aria-label="Loading patient records"

        className="md-card space-y-3"

      >

        {Array.from({ length: rowCount }).map((_, index) => (

          <div

            key={index}

            className="flex items-center gap-3 border-b border-[#edf3f5] py-3 last:border-b-0"

          >

            <div className="md-skeleton h-9 w-9 shrink-0 rounded-full" />


            <div className="flex-1 space-y-2">

              <div className="md-skeleton h-3 w-2/5" />

              <div className="md-skeleton h-2 w-3/5" />

            </div>


            <div className="md-skeleton h-5 w-16" />

          </div>

        ))}

      </div>

    )

  }


  if (type === 'chart') {

    return (

      <div

        className="md-card"

        role="status"

        aria-label="Loading chart"

      >

        <div className="md-skeleton h-4 w-2/3" />

        <div className="md-skeleton mx-auto my-5 h-36 w-36 max-w-full rounded-full" />


        {[0, 1, 2].map(index => (

          <div

            key={index}

            className="mb-3 flex items-center gap-2"

          >

            <div className="md-skeleton h-3 w-3" />

            <div className="md-skeleton h-3 flex-1" />

            <div className="md-skeleton h-3 w-6" />

          </div>

        ))}

      </div>

    )

  }


  return (

    <div className="space-y-3">

      <div

        className="md-card space-y-3"

        role="status"

        aria-label="Loading page"

      >

        <div className="md-skeleton h-6 w-1/2" />

        <div className="md-skeleton h-3 w-3/4" />

      </div>


      <LoadingSkeleton type="stats" />


      <LoadingSkeleton

        type="table"

        rows={rowCount}

      />

    </div>

  )

}

export default LoadingSkeleton