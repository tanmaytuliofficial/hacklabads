# HackLab Ads Manager

A standalone, Meta-grade **Ads Manager, Real-Time Ad Auction Engine, Pixel Attribution, and Payment Gateway** built for the **HackLab Technical Community**.

## Features Implemented
- **3-Level Meta Ads Hierarchy**: Campaigns (Objective & Daily Budget) → Ad Sets (Tech Stack Interests, Developer Roles, Placements, CPC/CPM Bidding) → Ads (Sponsored Cards, Display Banners, Spotlight Popups).
- **Real-Time Ad Auction (`POST /api/serve`)**: Scores eligible approved ads by `Bid × Tag/Role Relevance × Quality Score`, deducts CPM/CPC from the advertiser's prepaid wallet, and returns tracked `hlclid` URLs.
- **Admin Policy Review Queue**: Dedicated `admin@hacklab.dev` workflow to approve or reject submitted creatives before they enter live delivery.
- **Real-Money Billing (`Razorpay` & `Stripe`)**: Supports Razorpay (UPI/Cards/Netbanking) and Stripe Checkout, plus an instant Sandbox mode when live keys aren't set.
- **HackLab Pixel & Conversions API**: Generates `HL-PX-*` snippets to track `PageView`, `SignUp`, and conversion events attributed via `?hlclid=...`.
- **External Embed JS SDK (`/sdk/hacklab-ads.js`)**: Drop-in `<div data-hacklab-ad ...>` snippet for `hacklabwebsite` or any HackLab ecosystem app.

## Quick Start
```bash
cd hacklab-ads
npm install
npm run dev
```
- **Frontend**: `http://localhost:5174`
- **Backend API & Ad Engine**: `http://localhost:4100`

### Demo Accounts
- **Advertiser**: `founder@devcloud.io` / `demo1234`
- **Policy Admin**: `admin@hacklab.dev` / `admin1234`
