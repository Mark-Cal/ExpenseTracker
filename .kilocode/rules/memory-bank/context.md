# Active Context: Expense Tracker App

## Current State

**App Status**: ✅ Expense Tracker with wallet management

This is a fully functional Expense Tracker application with wallet management for Egyptian currency.

## Recently Completed

- [x] Base Next.js 16 setup with App Router
- [x] TypeScript configuration with strict mode
- [x] Tailwind CSS 4 integration
- [x] ESLint configuration
- [x] Memory bank documentation
- [x] Recipe system for common features
- [x] **Expense Tracker App** - Full wallet and expense tracking functionality

## Current Structure

| File/Directory | Purpose | Status |
|----------------|---------|--------|
| `src/app/page.tsx` | Expense Tracker main page | ✅ Complete |
| `src/app/layout.tsx` | Root layout | ✅ Ready |
| `src/app/globals.css` | Global styles | ✅ Ready |
| `.kilocode/` | AI context & recipes | ✅ Ready |

## Expense Tracker Features

### Wallet Management
- All Egyptian currency denominations: 25 Pt, 50 Pt, 100 Pt (coins), 1 EGP, 5 EGP, 10 EGP, 20 EGP, 50 EGP, 100 EGP, 200 EGP (paper)
- Add/remove money with +/- buttons
- Quick add buttons for common amounts
- Auto-calculation of total wallet value

### Expense Tracking
- Add expenses with item name (required)
- Item name autocomplete from history
- Quantity field (optional - for grams/kg)
- Cost per item (required)
- Date selection
- Auto-subtract from wallet when expense is added

### Transaction History
- Shows: Date, Item Name, Quantity, Cost, Total
- Persistent storage in localStorage
- Total spent calculation

## Current Focus

The template is ready. Next steps depend on user requirements:

1. What type of application to build
2. What features are needed
3. Design/branding preferences

## Quick Start Guide

### To add a new page:

Create a file at `src/app/[route]/page.tsx`:
```tsx
export default function NewPage() {
  return <div>New page content</div>;
}
```

### To add components:

Create `src/components/` directory and add components:
```tsx
// src/components/ui/Button.tsx
export function Button({ children }: { children: React.ReactNode }) {
  return <button className="px-4 py-2 bg-blue-600 text-white rounded">{children}</button>;
}
```

### To add a database:

Follow `.kilocode/recipes/add-database.md`

### To add API routes:

Create `src/app/api/[route]/route.ts`:
```tsx
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ message: "Hello" });
}
```

## Available Recipes

| Recipe | File | Use Case |
|--------|------|----------|
| Add Database | `.kilocode/recipes/add-database.md` | Data persistence with Drizzle + SQLite |

## Pending Improvements

- [ ] Add more recipes (auth, email, etc.)
- [ ] Add example components
- [ ] Add testing setup recipe

## Session History

| Date | Changes |
|------|---------|
| Initial | Template created with base setup |
