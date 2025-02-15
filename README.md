# LLM Consensus Chain

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Solidity](https://img.shields.io/badge/Solidity-Hardhat-363636?logo=solidity&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Logs%20%2B%20History-3FCF8E?logo=supabase&logoColor=white)
![Ethereum](https://img.shields.io/badge/Ethereum-Finalized%20Answers-3C3C3D?logo=ethereum&logoColor=white)

A decentralized multi-agent AI consensus system: 7 LLMs deliberate via PBFT-inspired consensus, detect hallucinations, and finalize answers immutably on Ethereum.

## Highlights

- **7 parallel LLM agents** via OpenRouter, each with its own reasoning trace.
- **Reasoning comparison engine** that scores agreement and flags outliers.
- **PBFT-inspired consensus** (`n >= 3f + 1`, 66.67% weighted threshold) with a forced-consensus fallback.
- **On-chain finalization** through a Solidity smart contract (local Hardhat or Sepolia).
- **History and audit logs** stored in Supabase, streamed to the Next.js 15 dashboard over REST + WebSocket.

## Architecture

```
Frontend (Next.js 15)
     ↓ REST + WebSocket
Backend (Express + TypeScript)
     ↓
Master Orchestrator
     ↓ parallel
7 LLM Agents (OpenRouter)
     ↓
Reasoning Comparison Engine
     ↓
PBFT Consensus Engine
     ↓
Forced Consensus Module (if needed)
     ↓
Ethereum Smart Contract
     ↓
Supabase (logs + history)
```

## Prerequisites

| Tool | Version |
| Node.js | 20+ |
| npm | 9+ |
| Supabase account | free tier works |
| OpenRouter account | free tier works |
| Ethereum node (optional) | Hardhat local OR Sepolia testnet |

---

## Step 1: Clone and Install

```bash
cd d:\HassanSem\Semester-6\Blockchain\Project

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install

# Install blockchain dependencies
cd ../blockchain
npm install
```

---

## Step 2: Supabase Setup

1. Go to https://supabase.com and create a new project.
2. In your project dashboard, open **SQL Editor**.
3. Copy the contents of `backend/supabase/migrations/001_initial_schema.sql` and run it.
4. Go to **Settings > API** and copy:
   - **Project URL** (SUPABASE_URL)
   - **anon public** key (SUPABASE_ANON_KEY)
   - **service_role** key (SUPABASE_SERVICE_ROLE_KEY)

---

## Step 3: OpenRouter Setup

1. Go to https://openrouter.ai and create an account.
2. Generate an API key under **Keys**.
3. All 7 models used are on the **free tier** so no billing needed.

---

## Step 4: Blockchain Setup (local)

```bash
cd blockchain

# Start local Hardhat node (keep this terminal open)
npx hardhat node

# In a new terminal: compile and deploy
npx hardhat compile
npx hardhat run scripts/deploy.ts --network localhost
```

Copy the `CONTRACT_ADDRESS` printed in the output.

---

## Step 5: Configure Environment Variables

**Backend** (`backend/.env`):
```env
PORT=4000
NODE_ENV=development
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_ANON_KEY=your_anon_key
OPENROUTER_API_KEY=your_openrouter_key
ETHEREUM_RPC_URL=http://127.0.0.1:8545
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
CONTRACT_ADDRESS=0xYourDeployedAddress
FRONTEND_URL=http://localhost:3000
```

> The PRIVATE_KEY above is Hardhat account #0 (safe for local dev only).

**Frontend** (`frontend/.env.local`):
```env
NEXT_PUBLIC_BACKEND_URL=http://localhost:4000
NEXT_PUBLIC_WS_URL=ws://localhost:4000
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
```

---

## Step 6: Run

```bash
# Terminal 1: Backend
cd backend
npm run dev

# Terminal 2: Frontend
cd frontend
npm run dev
```

Open http://localhost:3000

---

## Project Structure

```
Project/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── models.ts            LLM configs + PBFT constants
│   │   ├── lib/
│   │   │   └── supabase.ts          Supabase client + types
│   │   ├── orchestrator/
│   │   │   └── masterOrchestrator.ts  Full pipeline controller
│   │   ├── routes/
│   │   │   └── consensusRoutes.ts   REST API endpoints
│   │   └── services/
│   │       ├── openRouterService.ts  LLM querying + critique
│   │       ├── consensusEngine.ts    PBFT + hallucination detection
│   │       ├── forcedConsensus.ts    Weighted voting + synthesis
│   │       ├── blockchainService.ts  Ethereum integration
│   │       ├── databaseService.ts   Supabase CRUD
│   │       └── wsService.ts         WebSocket broadcasting
│   ├── supabase/
│   │   └── migrations/
│   │       └── 001_initial_schema.sql  Run in Supabase SQL Editor
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx             Main dashboard
│   │   │   └── globals.css
│   │   ├── components/
│   │   │   ├── PromptInput.tsx
│   │   │   ├── PhaseIndicator.tsx
│   │   │   ├── ModelResponseGrid.tsx
│   │   │   ├── ConsensusDashboard.tsx
│   │   │   ├── HallucinationPanel.tsx
│   │   │   ├── BlockchainPanel.tsx
│   │   │   ├── DebateTimeline.tsx
│   │   │   ├── ValidatorNetworkGraph.tsx
│   │   │   ├── Charts.tsx           Evolution + Heatmap
│   │   │   └── EventLog.tsx
│   │   ├── hooks/
│   │   │   └── useWebSocket.ts
│   │   └── store/
│   │       └── consensusStore.ts    Zustand state
│   └── .env.example
│
└── blockchain/
    ├── contracts/
    │   └── LLMConsensusChain.sol
    ├── scripts/
    │   └── deploy.ts
    ├── test/
    │   └── LLMConsensusChain.test.ts
    └── hardhat.config.ts
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/consensus/start | Submit prompt, start consensus |
| GET | /api/consensus/session/:id | Full session detail |
| GET | /api/consensus/status/:id | Quick status check |
| GET | /api/consensus/sessions | List recent sessions |
| POST | /api/consensus/verify | Verify on-chain consensus |
| GET | /health | Backend health check |

---

## WebSocket Events

Connect to `ws://localhost:4000/ws` and send:
```json
{ "type": "subscribe", "sessionId": "your-session-id" }
```

Events received:
- `model_response` - LLM answer arrives
- `critique_result` - Model critique of peers
- `pbft_phase_change` - PBFT phase transition
- `hallucination_detected` - Faulty validator flagged
- `round_complete` - Round score + PBFT status
- `consensus_reached` - Final answer ready
- `blockchain_submitted` - Ethereum TX result

---

## PBFT Formula

```
n >= 3f + 1
7 >= 3(2) + 1 = 7 ✓

n = 7 total validators (LLMs)
f = max 2 faulty (hallucinating) LLMs
```

Consensus threshold: **66.67%** weighted agreement score.
