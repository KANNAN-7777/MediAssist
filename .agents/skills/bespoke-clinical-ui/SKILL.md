---
name: bespoke-clinical-ui
description: >-
  Human-crafted clinical UI design system and component engineering guide for Medi Assist.
  Use when designing, refining, or building patient, doctor, and admin interfaces to eliminate
  generic AI tropes and ensure medical-grade precision, accessibility, and elegance.
---

# Bespoke Clinical UI Skill — Medi Assist

This skill guides the design and implementation of authentic, human-crafted clinical web interfaces for Medi Assist, ensuring they avoid generic AI templates and deliver an editorial health-tech experience.

---

## 1. Core Principles

1. **Clinical Authority & Calm Precision**: Healthcare apps must inspire confidence. Avoid neon gradients or playful toy-like animations. Use deep slate navy (`#061822`), surgical teal (`#0d8a9d`), and warm ivory surfaces (`#f8fafb`).
2. **Tactile Border Layering**: Use multi-layered hairline borders (`border-[#e2eaed]`) and subtle ambient shadows rather than muddy diffuse drop shadows.
3. **Heroicons Integration**:
   - Headers, Nav items, Primary Actions: `@heroicons/react/24/outline`
   - Badges, Chips, Verification marks, Chevrons: `@heroicons/react/20/solid`
4. **Micro-Interaction Physics**:
   - Tactile buttons: `active:scale-[0.98] transition-transform`
   - Spring cards: `motion` with `type: "spring", stiffness: 400, damping: 28`
5. **No AI Clichés**: No oversized blur-3xl glow orbs, no generic centered cards, no artificial testimonial grids.

---

## 2. Component Blueprints

### A. Doctor Card
```jsx
import { CheckBadgeIcon, ClockIcon, StarIcon } from '@heroicons/react/20/solid'
import { CalendarDaysIcon } from '@heroicons/react/24/outline'
import { motion } from 'motion/react'

export const DoctorCard = ({ doc, onClick }) => (
  <motion.div
    whileHover={{ y: -4 }}
    transition={{ type: "spring", stiffness: 400, damping: 25 }}
    onClick={onClick}
    className="group relative bg-white rounded-2xl border border-[#e2eaed] overflow-hidden shadow-[0_2px_8px_rgba(8,35,48,0.04)] hover:shadow-[0_12px_32px_rgba(8,35,48,0.08)] cursor-pointer"
  >
    {/* Doctor Image with subtle clinical frame */}
    <div className="relative aspect-[4/3] bg-[#f0f6f8] overflow-hidden">
      <img src={doc.image} alt={doc.name} className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105" />
      <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-sm border border-[#e2eaed] text-[11px] font-semibold text-[#0d8a9d]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#0d9468] animate-pulse" />
        Available Today
      </div>
    </div>
    
    {/* Body */}
    <div className="p-4 sm:p-5">
      <div className="flex items-center gap-1 text-xs font-semibold text-[#0d8a9d] tracking-wide uppercase">
        <span>{doc.speciality}</span>
        <CheckBadgeIcon className="w-4 h-4 text-[#0d8a9d]" />
      </div>
      <h3 className="mt-1 text-base sm:text-lg font-bold text-[#061822] group-hover:text-[#0d8a9d] transition-colors">
        {doc.name}
      </h3>
      <p className="text-xs text-[#58717d] mt-0.5">{doc.degree || 'MBBS, MD'} • {doc.experience || '5+ Years'}</p>
      
      {/* Footer */}
      <div className="mt-4 pt-3 border-t border-[#edf3f5] flex items-center justify-between">
        <div>
          <span className="text-[11px] text-[#58717d]">Consultation Fee</span>
          <p className="text-sm font-bold text-[#061822]">₹{doc.fees}</p>
        </div>
        <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eefafc] text-[#0d8a9d] text-xs font-bold group-hover:bg-[#0d8a9d] group-hover:text-white transition-all">
          <CalendarDaysIcon className="w-4 h-4" />
          <span>Book</span>
        </button>
      </div>
    </div>
  </motion.div>
)
```
