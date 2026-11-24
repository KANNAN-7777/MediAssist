import React from 'react'

const GetDirections = ({
  address,
  variant = 'compact',
  className = ''
}) => {

  const clinicAddress = [
    address?.line1,
    address?.line2
  ]
    .filter(value => typeof value === 'string' && value.trim())
    .map(value => value.trim())
    .join(', ')

  const lat = address?.latitude
  const lng = address?.longitude

  const hasCoordinates =
    lat != null &&
    lng != null &&
    String(lat).trim() !== '' &&
    String(lng).trim() !== '' &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng)) &&
    Math.abs(Number(lat)) <= 90 &&
    Math.abs(Number(lng)) <= 180

  const destination = hasCoordinates
    ? `${Number(lat)},${Number(lng)}`
    : clinicAddress

  const mapsUrl = destination
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&dir_action=navigate`
    : ''

  const premium = variant === 'premium'

  const navigationIcon = (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M22 2L15 22L11 13L2 9L22 2Z"
      />
    </svg>
  )

  const locationIcon = (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1116 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  )

  const directionButton = mapsUrl ? (
    <a
      href={mapsUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={e => e.stopPropagation()}
      className={`group/nav flex min-h-10 w-full
        items-center justify-center gap-2 rounded-xl
        px-4 py-2.5 text-xs font-bold transition-all
        duration-300 motion-safe:hover:-translate-y-0.5
        focus-visible:outline focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-[#19b7c8]
        ${
          premium
            ? 'bg-white text-[#056071] hover:bg-[#e8f8fa]'
            : 'border border-[#cce8eb] bg-[#f0fafb] text-[#087f91] hover:bg-[#087f91] hover:text-white'
        }`}
    >
      {navigationIcon}

      <span>Get Directions</span>

      <svg
        className="ml-auto h-3.5 w-3.5 transition-transform group-hover/nav:translate-x-0.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M7 17L17 7M7 7h10v10" />
      </svg>
    </a>
  ) : (
    <div className="rounded-xl bg-gray-100 p-3 text-center text-xs text-gray-500">
      Clinic location unavailable
    </div>
  )

  // Compact doctor listing design

  if (!premium) {
    return (
      <div
        className={`space-y-2.5 ${className}`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start gap-2 text-[#087f91]">
          {locationIcon}

          <p className="min-w-0 break-words text-[11px] leading-5 text-[#6c8188]">
            {clinicAddress ||
              (hasCoordinates
                ? 'Clinic location available'
                : 'Address unavailable')}
          </p>
        </div>

        {directionButton}
      </div>
    )
  }

  // Compact premium appointment design

  return (
    <div
      onClick={e => e.stopPropagation()}
      className={`relative isolate overflow-hidden
        rounded-[20px] bg-gradient-to-br
        from-[#062b3a] via-[#07566a] to-[#087f91]
        p-4 sm:p-5
        shadow-[0_8px_24px_rgba(8,127,145,0.12)]
        ${className}`}
    >

      {/* Background glow */}

      <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[#19b7c8]/20 blur-2xl" />

      {/* Location information */}

      <div className="relative flex items-center gap-3">

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#6ee7f2]">
          {locationIcon}
        </div>

        <div className="min-w-0 flex-1">

          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#9ce6ed]">
            Smart Navigation
          </p>

          <h3 className="mt-0.5 text-sm font-bold text-white">
            Clinic Location
          </h3>

          <p className="mt-1 break-words text-xs leading-5 text-white/80">
            {clinicAddress ||
              (hasCoordinates
                ? 'Clinic location available'
                : 'Clinic address unavailable')}
          </p>

        </div>

        {/* Small decorative navigation illustration */}

        <svg
          viewBox="0 0 110 70"
          className="hidden h-16 w-24 shrink-0 sm:block"
          aria-hidden="true"
        >
          <g stroke="white" opacity=".08">
            <path d="M0 20H110M0 45H110M25 0V70M60 0V70M95 0V70" />
          </g>

          <path
            d="M12 55Q30 18 50 38T90 18"
            fill="none"
            stroke="#6ee7f2"
            strokeWidth="2.5"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />

          <circle
            cx="12"
            cy="55"
            r="9"
            fill="#19b7c8"
            opacity=".25"
          />

          <circle
            cx="12"
            cy="55"
            r="4"
            fill="white"
          />

          <path
            d="M90 30C82 20 79 16 79 11A11 11 0 1 1 101 11C101 16 98 20 90 30Z"
            fill="#6ee7f2"
          />

          <circle
            cx="90"
            cy="11"
            r="4"
            fill="#07566a"
          />

        </svg>

      </div>

      {/* Direction button */}

      <div className="relative mt-4">
        {directionButton}
      </div>

      {mapsUrl && (
        <p className="mt-2 flex items-center justify-center gap-1.5 text-[10px] text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6ee7c5]" />
          Opens in Google Maps
        </p>
      )}

    </div>
  )
}

export default GetDirections