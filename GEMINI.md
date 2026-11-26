# GEMINI.md — Medi Assist Project Intelligence & Rules

This file defines the architecture, design principles, and engineering standards for Google Antigravity and AI coding agents working on the **Medi Assist** repository.

---

## 1. Workspace Architecture

The repository is structured as a full-stack mono-repo:
- `frontend/`: React 19 + Tailwind CSS 3.4 + `@heroicons/react` + `motion` (Vite, port 5173). Patient-facing clinical portal.
- `admin/`: React 19 + Tailwind CSS + `lucide-react` + `motion` (Vite, port 5174). Admin and Doctor management console.
- `backend/`: Node.js (ESM `type: module`) + Express 5 + Socket.IO + MongoDB / Mongoose 9 (port 4000). REST API & real-time queue socket server.
- `.agents/skills/`: Permanent Antigravity skills repository:
  - `impeccable/`: [Impeccable Design Framework](https://impeccable.style) playbooks & anti-AI guidelines.
  - `bespoke-clinical-ui/`: Clinical UI engineering standards and component blueprints.
  - `express-backend-expert/`: Express 5 REST API & Socket.IO server patterns.
  - `mongodb-mongoose-expert/`: Mongoose 9 schema, index, and atomic transaction patterns.

---

## 2. Mandatory UI Craftsmanship Guidelines

When modifying or creating any frontend/admin UI:
1. **Adhere to `DESIGN.md` & `PRODUCT.md`**: Respect the Modern Clinical palette (Deep Navy `#061822`, Medical Teal `#0d8a9d`, Warm Ivory Surface `#f8fafb`, Hairline Border `#e2eaed`).
2. **Strict Anti-AI Slop Rule**: Never inject generic glowing gradient spheres (`blur-3xl`, `opacity-10`), repetitive centered card templates, or fake generic metrics.
3. **Heroicons Standard**: Use `@heroicons/react/24/outline` for headers and buttons; use `@heroicons/react/20/solid` for status chips and badges.
4. **Spring Physics**: Use `motion` for natural micro-interactions (`active:scale-[0.98]`, spring stiffness 400, damping 28).
5. **Real-World Clinical Density**: Provide clear doctor credentials (MBBS/MD, years experience, hospital affiliation), explicit consultation fees, and real-time live queue tokens.

---

## 3. Backend & Database Engineering Standards

1. **Express 5 Async Safety**: Use native async route handlers with unified error handling.
2. **Socket.IO Room Partitioning**: Real-time queue events must be scoped to specific doctor rooms (`doc_${docId}`) to avoid client flooding.
3. **Mongoose Atomic Operations**: Prevent double-booking race conditions using atomic `findOneAndUpdate` queries.
4. **Preserve Compatibility**: Never modify existing REST route URLs, request payloads, or JWT middleware contracts without explicit approval.
