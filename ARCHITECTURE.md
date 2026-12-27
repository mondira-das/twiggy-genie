# Twiggy Genie — Architecture

## 1. Project Overview

Twiggy Genie is an AI-assisted food discovery and ordering platform built using Next.js, React, TypeScript, Tailwind CSS, and SQLite.

The application helps users discover restaurants and dishes, apply food preferences and safety filters, interact with the Genie AI assistant, manage carts, place orders, and track order progress.

## 2. Architecture Diagram

```mermaid
flowchart TD
    A[User / Browser] --> B[Next.js Frontend]
    B --> C[Next.js API Routes]
    C --> D[Shared Service Layer]
    D --> E[SQLite Database]
    D --> F[Genie AI Engine]
    F --> G[Optional Gemini API]
    C --> H[MCP Tool Executor]
    H --> D
    D --> I[Order and Rewards Services]
    D --> J[Restaurant and Dish Search]
```

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Next.js App Router |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Backend | Next.js API Routes |
| Database | SQLite using node:sqlite |
| AI | Genie tool-calling engine; optional Gemini API |
| Tool integration | Model Context Protocol (MCP) |
| Deployment | Vercel |
| Version control | Git and GitHub |

## 4. Main Application Modules

- **Frontend:** Pages, reusable components, navigation, dish cards, cart interface and user experience.
- **API Layer:** Authentication, restaurant search, dish search, cart, orders, reviews, rewards and Genie endpoints.
- **Service Layer:** Shared business logic used by API routes, MCP tools and the AI assistant.
- **Database Layer:** SQLite connection, schema, constraints and dataset seeding.
- **AI Layer:** Multi-turn conversations, tool execution and food preference safety checks.
- **MCP Layer:** HTTP and standard I/O interfaces that share the same tool executor.

## 5. Data Model

The application uses SQLite for persistent application data.

Main logical entities include:

| Entity | Purpose |
|---|---|
| Restaurants | Restaurant identity and information |
| Dishes | Menu items associated with restaurants |
| Users | Customer and administrator accounts |
| Cart | User-specific selected items |
| Orders | Order records and status |
| Order Events | Order lifecycle history |
| Reviews | Ratings, feedback and uploaded media references |
| Coin Ledger | Reward transactions and balance history |
| Coupons | Reward and redemption information |

Restaurants and dishes use the supplied dataset IDs. Each dish is associated with its restaurant. User-owned records are linked to the relevant user, and order events preserve order progress.

The database uses foreign-key and uniqueness constraints to protect data integrity.

## 6. AI and MCP Workflow

The Genie AI assistant uses a tool-calling engine to interact with application services.

The eight MCP tools are:

1. `search_restaurants`
2. `get_menu`
3. `add_to_cart`
4. `view_cart`
5. `preview_order`
6. `place_order`
7. `track_order`
8. `cancel_order`

Both HTTP MCP and standard I/O MCP use the shared tool executor.

Order placement requires an explicit confirmation identifier generated during order preview. This helps prevent accidental or repeated order placement.

## 7. Important Design Decisions and Trade-offs

- **SQLite:** Chosen for simple deployment and persistent relational storage without operating a separate database server. It is suitable for this competition demo but may require a managed database for larger production workloads.
- **Shared service layer:** API routes and MCP tools reuse business logic to reduce duplication and maintain consistent validation.
- **Deterministic AI tools:** The application can perform core food discovery and tool operations without depending on an external AI API. Gemini is optional for enhanced responses.
- **Server-side validation:** Dietary preferences, allergen restrictions, order confirmation and reward transactions are validated on the backend.
- **Honest tracking:** Order status is based on stored events. The application does not claim to provide real GPS tracking when GPS data is unavailable.

## 8. Dataset

The application preserves the supplied competition dataset:

- 120 restaurants
- 3,000 dishes
- 40 evaluation intents

The original restaurant and dish identifiers are preserved.

## 9. Verification

The project provides commands for checking its implementation:

```bash
npm run typecheck
npm test
npm run eval
npm run build
```

These commands support type checking, automated testing, evaluation of the supplied intents and production build verification.

## 10. Deployment

The application is deployed on Vercel.

Production URL:
https://twiggy-genie-tan-rho.vercel.app/

GitHub repository:
https://github.com/mondira-das/twiggy-genie