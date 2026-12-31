# YAYA Life Integration Guide

YAYA Life is an additive, feature-flagged professional development and opportunity ecosystem built directly into the existing **Rivers 10 YAYA** Next.js / MongoDB / Mongoose application.

## 1. Repository Audit Summary (Phase 0)

- **Stack verified from `package.json`**: Next.js `^15.1.0`, React `^19.0.0`, TypeScript `^5.6.3`, Tailwind CSS `^3.4.15`, Mongoose `^8.8.0`, `bcryptjs`, `jose`, `zod`, `lucide-react`, `framer-motion`, `recharts`, `exceljs`, `pdf-lib`, `qrcode`, `jsqr`, `web-push`.
- **Auth & Identity**: Single cookie-based HS256 JWT (`yaya_session`, 12h, HttpOnly, SameSite=Lax, Secure in prod) with per-user `sessionVersion` revocation checked against MongoDB on every request (`lib/auth.ts`). `User` and `Member` remain the sole identity collections; members link via `phoneKey` (`app/api/public/join/route.ts`, `app/api/me/route.ts`).
- **RBAC**: Code-enforced permission catalog in `lib/rbac.ts`, mirrored (catalogue only) into `Role`/`Permission` collections via `lib/rbac-catalog.ts`.
- **Existing finance**: `Remittance`, `PaymentTransaction`, `FinancialApproval`, `BankReconciliationRecord`, `AdditionalLevy`, `Contribution` store amounts in integer kobo (`lib/money.ts`). Completely untouched by YAYA Life.
- **Security finding (action recommended, value not reproduced)**: `lib/db-default.ts` exports a hardcoded fallback MongoDB connection string used by `lib/db.ts` only when `MONGODB_URI` is unset (documented in `README.md` for zero-config deploy). Recommendation: ensure `MONGODB_URI` is configured in all environments, rotate that Atlas credential, remove it from git history if the repo is ever public, and keep the repo private. Not removed automatically so existing deployments are not broken.

## 2. Feature Flags & Rollout

YAYA Life is **enabled by default** with zero Vercel environment variables required. To disable it or any individual module as a kill switch, set:

```env
YAYA_LIFE_ENABLED=false
NEXT_PUBLIC_YAYA_LIFE_ENABLED=false
```

(In Vercel, any `NEXT_PUBLIC_*` variable must use `visibility: config`, not `secret`.) Individual modules can be toggled off via:
`YAYA_LIFE_MODULE_<MODULE>=false` (`OPPORTUNITIES`, `TALENT`, `BUSINESSES`, `SERVICES`, `ACADEMY`, `MENTORSHIP`, `COMMUNITY`, `PASSPORT`, `VOLUNTEERING`, `ENTERPRISE`).

When disabled, Main Rivers 10 YAYA operates identically and YAYA Life routes/APIs return `404`.

## 3. One-Click Switching & Single Identity

- **Main YAYA → YAYA Life**: `YAYA Life` link in `SiteNav` (desktop & mobile), `MemberPortal`, and `AdminShell` (also covers `/portal`).
- **YAYA Life → Main YAYA**: Prominent `Main YAYA` return button in `YayaLifeShell` (desktop & mobile drawer) plus portal return links (`/member`, `/portal`, `/admin`).
- **Signed-out redirect**: Protected pages redirect to `/login?next=<encodedPath>` and return safely after login (`safeNextPath` blocks open redirects).
- **No duplicate auth**: Zero new user collections, cookies, JWTs, or login/registration routes. `/join` remains the sole member registration route.

## 4. Implemented Phases

- **Phase 1 (Foundation)**: Feature flags, RBAC permissions (`yayaLife*`), `YayaLifeProfile` model linked to `User`/`Member`, safe `?next=` login redirect, one-click navigation, `middleware.ts` & `next.config.mjs` `no-store` headers, `public/sw.js` exclusion.
- **Phase 2 (Core Marketplace)**: Personalized YAYA Life Dashboard (`/yaya-life`), Opportunities Hub (search/filter/save/internal apply/review/verify), Talent Directory (strict public-safe projection, configurable visibility), Business Directory (explicit `member_submitted` / `reviewed` / `verified` / `official_partner` tiers), Services Marketplace (discovery & enquiries only — no escrow/wallets).
- **Phase 3 (Growth & Community)**: Skills Academy (courses, separate `CourseLesson` collection, enrolments, progress tracking, non-accredited completion codes, auto-logged to Passport), Mentorship (approved mentors + **minor safeguarding review gate**), Development Passport (visibility-controlled achievements), Community (spaces, posts, separate comments, reactions, reporting/moderation), Innovation & Volunteering.
- **Phase 4 (Enterprise)**: Project requests, proposals, approved projects, milestones, talent matching (respecting visibility), partnerships/sponsorships, and separate `CommercialRecord` collection in integer kobo. **Strictly isolated from church finance records.** No payment processing, wallets, or escrow.
- **Phase 5 (Governance & Validation)**: `/yaya-life/admin` console reusing existing RBAC & audit trail, `tests/yaya-life.test.mjs`, updated `scripts/check-models.mjs` and `scripts/check-routes.mjs`.

## 5. Monetisation Proposals (Unimplemented — Pending Leadership Approval)

Possible future sustainability models requiring explicit leadership, legal, and governance approval before implementation:
1. Sponsored professional training programmes (partner funds training; members attend free).
2. Approved corporate partnerships / talent sponsorship (clearly disclosed; never sells private data).
3. Optional voluntary featured business listings (never affects church membership or spiritual services).
4. Approved Enterprise project delivery fees (tracked solely in `CommercialRecord`, separate from church finance).
5. Grants and institutional partnerships.

Essential church membership and core YAYA participation must remain free. No compulsory fees, revenue sharing, wallets, lending, or payment custody are implemented.
