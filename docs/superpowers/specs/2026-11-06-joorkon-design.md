# جور کن بریم — approved design

Persian RTL domestic travel website, Next.js App Router frontend and Python FastAPI backend. Owner approved the design on 2026-11-06 and requested full implementation now. Zarinpal and real phone details will be supplied later.

## Experience
White and muted sage-green editorial design; thin Persian typography, large real Iranian travel photography. Animated hero slideshow changes every three seconds with alternating directions and a pause control. Scroll-triggered text reveals respect reduced motion. Distinctive open tour layouts, destination gallery, useful travel journal, VIP and installment service information, transparent policies and consultation form. No fabricated reviews, traveler portraits, years of experience, phone numbers or licenses.

## Pages and behavior
Home, searchable/filterable tours, tour details with itinerary and booking, destinations and destination details, journal and article pages, services, about, contact, signup/profile, custom-group request, booking confirmation and disabled payment explanation. Jalali date picker, Persian numerals. Tours include family, group, Nowruz 1406, surprise, free walking and installment offerings. Seed tours are clearly marked sample itineraries until agency confirms actual dates/prices. Custom group requests aggregate party sizes for matching destination requests toward thresholds 15/20 without exposing personal data.

## Architecture
Next frontend proxies /api to FastAPI, same-origin browser requests. SQLite durable storage for leads, accounts, bookings and group interest. Account password hashing and HttpOnly session cookie; profile can access only owned bookings. Server validates phone, age, travelers and tour status. Server calculates booking amount from catalog. Payment endpoint returns unavailable until configured; never simulates successful payment. Public settings hold editable contact fields and agency facts. Local project is authoritative: Python backend cannot run inside Sites Workers, so keep requested stack and provide local running preview plus deployment instructions.

## Verification
Backend API tests for validation, persistence, group aggregation, signup/session and owned bookings, payment-disabled state. TypeScript checks, production Next build, responsive browser inspection and form flows. README describes setup, sample data and steps required before real sales.
