# Super AI — MVP v1.0

> **Think Deeper. Learn Smarter. Live Wiser.**

Super AI is a wisdom-driven AI chatbot platform built with React, TypeScript, Tailwind CSS, Node.js, Express, MongoDB, Firebase Authentication, and the DeepSeek API.

## Project Structure

```text
Super Ai/
├── client/          # Vite + React + TypeScript + Tailwind CSS frontend
├── server/          # Node.js + Express + TypeScript backend
└── package.json     # Root scripts to run/build/typecheck both apps
```

## Setup Instructions

### 1. Install Dependencies

From the project root:

```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment Variables

Create local `.env` files from the provided examples (never commit `.env` files):

#### Backend (`server/.env`)

Copy `server/.env.example` to `server/.env`:

- `PORT`: API server port (default `5000`).
- `CLIENT_URL`: Allowed frontend origin(s), e.g. `http://localhost:5173`.
- `MONGODB_URI`: MongoDB local or Atlas connection string (used starting Stage 2).
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`: From Firebase Console -> Project Settings -> Service Accounts -> Generate new private key (used starting Stage 2).
- `DEEPSEEK_API_KEY`: API key from DeepSeek Platform (used starting Stage 3).

#### Frontend (`client/.env`)

Copy `client/.env.example` to `client/.env`:

- `VITE_API_BASE_URL`: Leave blank in local development to use the Vite `/api` proxy.
- `VITE_FIREBASE_*`: Web app config values from Firebase Console -> Project Settings -> Your apps (used starting Stage 4).

## Available Commands

From the root directory:

- `npm run dev` — Run both backend (`:5000`) and frontend (`:5173`) concurrently.
- `npm run dev:server` — Run backend only.
- `npm run dev:client` — Run frontend only.
- `npm run typecheck` — Typecheck both backend and frontend.
- `npm test` — Run all backend and frontend unit/route tests.
- `npm run build` — Build both backend and frontend for production.

## Deploying on Vercel

This repository includes [vercel.json](vercel.json) and [api/index.ts](api/index.ts) so the frontend (`client/dist`) and Express API (`/api/*`) can be deployed together from a single Vercel project:

1. Import the GitHub repository into Vercel (keep Root Directory as `./`).
2. Add the required Environment Variables in Vercel Project Settings:
   - Backend: `MONGODB_URI`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `DEEPSEEK_API_KEY`, `CLIENT_URL` (your Vercel domain, e.g. `https://your-app.vercel.app`)
   - Frontend: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`
3. In **Firebase Console → Authentication → Settings → Authorized domains**, add your Vercel domain (`your-app.vercel.app`).
4. In **MongoDB Atlas → Network Access**, allow access from `0.0.0.0/0` (required for Vercel serverless IPs).
