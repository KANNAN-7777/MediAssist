import { useState, useContext, useEffect, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { AppContext } from '../context/AppContext'
import DoctorCard from '../components/DoctorCard'
import {
  FunnelIcon,
  MagnifyingGlassIcon,
  ChevronDownIcon,
  XMarkIcon,
  CheckBadgeIcon,
  SparklesIcon
} from '@heroicons/react/24/outline'

const Doctor = () => {
  const { speciality } = useParams()
  const navigate = useNavigate()
  const { doctors, currencySymbol } = useContext(AppContext)

  const [filterDoc, setFilterDoc] = useState([])
  const [showFilter, setShowFilter] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const specialities = [
    'General physician',
    'Gynecologist',
    'Dermatologist',
    'Pediatricians',
    'Neurologist',
    'Gastroenterologist'
  ]

  // Filter by speciality and search query
  useEffect(() => {
    let result = doctors || []

    if (speciality) {
      result = result.filter(
        item => item.speciality?.toLowerCase() === speciality.toLowerCase()
      )
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter(
        item =>
          item.name?.toLowerCase().includes(q) ||
          item.speciality?.toLowerCase().includes(q) ||
          item.degree?.toLowerCase().includes(q)
      )
    }

    setFilterDoc(result)
  }, [doctors, speciality, searchQuery])

  // Count per specialty
  const specialityCounts = useMemo(() => {
    const counts = {}
    specialities.forEach(s => {
      counts[s] = (doctors || []).filter(
        d => d.speciality?.toLowerCase() === s.toLowerCase()
      ).length
    })
    return counts
  }, [doctors])

  const handleSpeciality = (item) => {
    if (speciality?.toLowerCase() === item.toLowerCase()) {
      navigate('/doctors')
    } else {
      navigate(`/doctors/${item}`)
    }
    setShowFilter(false)
    window.scrollTo(0, 0)
  }

  const handleDoctorClick = (doctor) => {
    if (!doctor.available) return
    navigate(`/appointment/${doctor._id}`)
    window.scrollTo(0, 0)
  }

  const handleAllDoctors = () => {
    navigate('/doctors')
    setSearchQuery('')
    setShowFilter(false)
    window.scrollTo(0, 0)
  }

  return (
    <section className="py-6 sm:py-8">

      {/* Editorial Clinical Header Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#061822] via-[#0a2230] to-[#0c3144] border border-[#13384c] shadow-[0_8px_24px_rgba(6,24,34,0.12)] p-6 sm:p-8 text-white">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-[#8ff3dc]">
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>Clinical Specialists Directory</span>
          </div>

          <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight">
            Consult with Verified Doctors
          </h1>

          <p className="mt-2 text-xs sm:text-sm text-white/75 leading-relaxed">
            Browse our network of accredited physicians, review consultation fees,
            and book instant outpatient appointments with live OPD queue tracking.
          </p>
        </div>

        {/* Search Bar */}
        <div className="mt-6 max-w-lg relative">
          <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#58717d]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search doctor by name, specialty, or degree..."
            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white text-[#061822] text-xs font-medium placeholder-[#8aa1ac] border border-transparent focus:border-[#0d8a9d] focus:outline-none shadow-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#58717d] hover:text-[#061822]"
            >
              <XMarkIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mobile Specialty Filter Toggle */}
      <button
        type="button"
        onClick={() => setShowFilter(prev => !prev)}
        className="mt-4 sm:hidden w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white border border-[#e2eaed] text-xs font-bold text-[#061822] shadow-sm"
      >
        <span className="flex items-center gap-2">
          <FunnelIcon className="w-4 h-4 text-[#0d8a9d]" />
          <span>{speciality ? `Specialty: ${speciality}` : 'Filter by Department'}</span>
        </span>
        <ChevronDownIcon className={`w-4 h-4 transition-transform duration-200 ${showFilter ? 'rotate-180' : ''}`} />
      </button>

      {/* Main Layout: Sidebar Filters + Doctor Cards Grid */}
      <div className="mt-6 flex flex-col sm:flex-row items-start gap-6">

        {/* Left Filter Sidebar */}
        <aside className={`w-full sm:w-60 lg:w-64 flex-shrink-0 ${showFilter ? 'block' : 'hidden sm:block'}`}>
          <div className="sticky top-24 rounded-2xl bg-white border border-[#e2eaed] p-3 shadow-sm space-y-1">

            <div className="px-3 py-2 border-b border-[#edf3f5] mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#58717d] uppercase tracking-wider">
                Departments
              </span>
              <span className="text-[11px] font-semibold text-[#0d8a9d]">
                {doctors?.length || 0} Total
              </span>
            </div>

            {/* All Doctors Button */}
            <button
              type="button"
              onClick={handleAllDoctors}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                !speciality
                  ? 'bg-[#0d8a9d] text-white shadow-sm'
                  : 'text-[#061822] hover:bg-[#f0f4f6]'
              }`}
            >
              <span>All Specialists</span>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${!speciality ? 'bg-white/20 text-white' : 'bg-[#eefafc] text-[#0d8a9d]'}`}>
                {doctors?.length || 0}
              </span>
            </button>

            {/* Specialty List */}
            {specialities.map((item) => {
              const isActive = speciality?.toLowerCase() === item.toLowerCase()
              const count = specialityCounts[item] || 0

              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleSpeciality(item)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#0d8a9d] text-white shadow-sm'
                      : 'text-[#061822] hover:bg-[#f0f4f6]'
                  }`}
                >
                  <span className="truncate">{item}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-[#edf3f5] text-[#58717d]'}`}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 w-full min-w-0">

          {/* Results Summary Header */}
          <div className="mb-4 flex items-center justify-between">
            <p className="text-xs font-semibold text-[#58717d]">
              Showing <span className="text-[#061822] font-bold">{filterDoc.length}</span> {filterDoc.length === 1 ? 'doctor' : 'doctors'}
              {speciality && <span> in <strong className="text-[#0d8a9d]">{speciality}</strong></span>}
            </p>

            {(speciality || searchQuery) && (
              <button
                type="button"
                onClick={handleAllDoctors}
                className="text-xs font-semibold text-[#0d8a9d] hover:underline"
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* Doctor Cards Grid */}
          {filterDoc.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {filterDoc.map((item) => (
                <DoctorCard
                  key={item._id}
                  doctor={item}
                  currencySymbol={currencySymbol || '$'}
                  onClick={() => handleDoctorClick(item)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#e2eaed] bg-white p-12 text-center shadow-sm">
              <div className="mx-auto w-12 h-12 rounded-full bg-[#eefafc] flex items-center justify-center text-[#0d8a9d] mb-3">
                <MagnifyingGlassIcon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#061822]">No doctors found</h3>
              <p className="mt-1 text-xs text-[#58717d] max-w-sm mx-auto">
                No specialists match your current filter or search criteria. Try selecting another department or resetting filters.
              </p>
              <button
                type="button"
                onClick={handleAllDoctors}
                className="mt-4 px-4 py-2 rounded-xl bg-[#0d8a9d] text-white text-xs font-bold hover:bg-[#086d7c] transition-colors"
              >
                Reset Filters
              </button>
            </div>
          )}
        </main>
      </div>

    </section>
  )
}

export default Doctor
