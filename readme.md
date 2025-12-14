# Ergo Visual Coder

> A visual coding platform where users assemble logic blocks, learn ErgoScript visually, simulate eUTXO behavior, and deploy smart contracts on Ergo.

![ErgoScript](https://img.shields.io/badge/ErgoScript-Visual%20Coding-orange)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688)
![React](https://img.shields.io/badge/Frontend-React-61DAFB)
![Blockly](https://img.shields.io/badge/Editor-Blockly-4285F4)

## 🎯 Overview

Ergo Visual Coder makes blockchain development accessible by providing:

- **Visual Block Editor** - Drag-and-drop blocks to build ErgoScript contracts
- **Real-time Code Generation** - See generated ErgoScript as you build
- **Agent-Assisted Learning** - Builder and Tutor agents help you understand your code
- **eUTXO Simulation** - Test contracts before deploying
- **Testnet Deployment** - Deploy working contracts to Ergo testnet

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND                                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │   Blockly   │  │    Code     │  │    Agent Feedback       │  │
│  │   Editor    │──│   Preview   │  │  (Builder / Tutor)      │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│         │               │                     ▲                 │
│         ▼               ▼                     │                 │
│  ┌─────────────────────────────────────────────┐                │
│  │        ErgoScript Generator (TS)            │                │
│  └─────────────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         BACKEND (FastAPI)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │ /simulation │  │  /compile   │  │      /agents            │  │
│  │   eUTXO     │  │  Validate   │  │  Tutor Explanations     │  │
│  │   Engine    │  │  ErgoTree   │  │  Builder Suggestions    │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│                              │                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │              Document Processor (RAG)                     │  │
│  │         ErgoScript docs → Structured chunks               │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## 📁 Project Structure

```
blockly-ergoscript/
├── client/                 # React + Vite Frontend
│   ├── src/
│   │   ├── blocks/         # Blockly block definitions
│   │   ├── components/     # React components
│   │   ├── generators/     # ErgoScript code generator
│   │   ├── hooks/          # Custom React hooks
│   │   └── store/          # Zustand state management
│   └── package.json
│
├── server/                 # FastAPI Backend
│   ├── app/
│   │   ├── api/            # REST endpoints
│   │   ├── core/           # Configuration
│   │   ├── models/         # Data models
│   │   └── services/       # Business logic
│   ├── data/
│   │   ├── processed/      # RAG-ready JSON chunks
│   │   └── raw/            # Source documentation
│   └── pyproject.toml
│
└── README.md
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- Python 3.11+
- [uv](https://github.com/astral-sh/uv) (Python package manager)

### Frontend

```bash
cd client
npm install
npm run dev
```

Opens at http://localhost:5173

### Backend

```bash
cd server
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

API available at http://localhost:8000

## 🧩 Available Blocks

| Category              | Blocks                             |
| --------------------- | ---------------------------------- |
| **Signatures**        | Public Key, Threshold (Multi-sig)  |
| **Logic**             | AND, OR, Comparison (==, !=, >, <) |
| **Time & Conditions** | Timelock, Block Height             |
| **Boxes**             | SELF Box, Box Value                |
| **Values**            | Number Constant                    |

## 🤖 Agent System

### Builder Agent

Converts visual blocks into valid ErgoScript. Ensures contracts are safe and predictable.

### Tutor Agent

Explains errors in simple language. Turns mistakes into learning moments.

Example:

```
❌ Error: Script returned false

🎓 Tutor: "The signature provided doesn't match the public key required.
   Make sure you're using the correct wallet to sign the transaction."
```

## 📡 API Endpoints

| Endpoint                            | Description                 |
| ----------------------------------- | --------------------------- |
| `POST /api/v1/simulation/run`       | Simulate contract execution |
| `POST /api/v1/compile/validate`     | Validate ErgoScript syntax  |
| `POST /api/v1/agents/tutor/explain` | Get error explanations      |
| `GET /health`                       | Health check                |

## 🛠️ Tech Stack

**Frontend**

- React 18 + TypeScript
- Blockly.js (Visual editor)
- Tailwind CSS
- Zustand (State management)
- Vite (Build tool)

**Backend**

- FastAPI
- Pydantic
- Python 3.11+

**Future Integrations**

- Ergo Appkit (Contract compilation)
- ErgoPay (Wallet signing)

## 📖 Documentation

- [Client README](./client/README.md) - Frontend setup and development
- [Server README](./server/README.md) - Backend API documentation

## 🗺️ Roadmap

- [x] Visual block editor with ErgoScript generation
- [x] Agent feedback system (UI)
- [x] FastAPI backend structure
- [ ] Real eUTXO simulation engine
- [ ] Ergo Appkit integration for compilation
- [ ] ErgoPay testnet deployment
- [ ] More block types (Tokens, NFTs, DEX)

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## 📄 License

MIT License - see [LICENSE](./LICENSE) for details.

---

<p align="center">
  Built for the Ergo ecosystem 🧡
</p>
