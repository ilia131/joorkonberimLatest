# Joorkon Berim Implementation Plan

> **For agentic workers:** Execute inline with executing-plans. User requested implementation in this chat.

**Goal:** Build a complete Persian domestic-tour website with connected durable backend.
**Architecture:** Next App Router, same-origin API proxy, FastAPI, SQLite, secure cookie accounts.
**Tech Stack:** TypeScript/React/Next.js, CSS, react-multi-date-picker, Python/FastAPI, pytest.
**Spec:** docs/superpowers/specs/2026-11-06-joorkon-design.md

## Global Constraints
Persian RTL, light typography, soft green, authentic Iran photographs. Zarinpal disabled until owner provides configuration. Editable contact settings. No fabricated agency claims. Respect reduced motion. Local stack is required.

## Task 1: Catalog and backend
Files: backend/main.py, backend/catalog.json, backend/tests/test_api.py, backend/requirements.txt.
- [x] Write API contract tests before implementation and run to establish missing app failure.
- [x] Implement catalog, validated registration and leads, group aggregation, owned bookings and disabled payments.
- [x] Run pytest with temporary databases; check invalid and duplicate requests.
Interfaces: GET /api/tours, /api/destinations, /api/articles, /api/settings; POST /api/consultations, /api/group-requests, /api/auth/register, /api/auth/login, /api/bookings; GET /api/auth/me, /api/bookings; POST /api/payments/request.

## Task 2: Visual frontend and connected pages
Files: frontend/app/*, frontend/components/*, frontend/lib/*, frontend/public/images/*.
- [x] Install dependencies; prepare photographic assets and image sources.
- [x] Build responsive shared navigation/footer, slideshow, search and tour editorial layouts.
- [x] Implement all catalog/detail routes and forms, Jalali date picker, profile and booking flows.
- [x] Run TypeScript and production build.

## Task 3: End-to-end verification and delivery
Files: README.md, scripts/dev.sh, .env.example, browser QA artifacts.
- [x] Launch API and frontend; verify catalog, signup, booking, consultation, group request and mobile navigation.
- [x] Inspect desktop/mobile screenshots for overflow, image loading and readable Persian.
- [x] Record checks, editable fields, payment limitation and deploy instructions.
