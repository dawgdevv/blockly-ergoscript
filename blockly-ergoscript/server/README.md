# Ergo Visual Coder - Backend Server

FastAPI backend for the ErgoScript visual coding platform.

## Structure

```
server/
├── app/
│   ├── api/           # API route handlers
│   │   ├── agents.py      # Builder & Tutor agent endpoints
│   │   ├── compile.py     # ErgoScript compilation
│   │   └── simulation.py  # eUTXO simulation
│   ├── core/          # Core configuration
│   │   └── config.py      # Settings & environment
│   ├── models/        # Data models
│   ├── services/      # Business logic
│   │   └── document_processor.py  # RAG document processing
│   └── main.py        # FastAPI application entry
├── data/
│   ├── processed/     # Processed JSON files for RAG
│   └── raw/           # Raw documentation files
├── .env               # Environment variables
└── pyproject.toml     # Python dependencies (uv)
```

## Setup

```bash
# Install uv if not already installed
curl -LsSf https://astral.sh/uv/install.sh | sh

# Sync dependencies
uv sync

# Run development server
uv run uvicorn app.main:app --reload --port 8000
```

## API Endpoints

### Simulation

- `POST /api/v1/simulation/run` - Run contract simulation
- `GET /api/v1/simulation/status` - Check simulation engine status

### Agents

- `POST /api/v1/agents/tutor/explain` - Get error explanations
- `POST /api/v1/agents/builder/generate` - Generate code from blocks
- `GET /api/v1/agents/status` - Check agent services status

### Compile

- `POST /api/v1/compile/validate` - Validate ErgoScript syntax
- `POST /api/v1/compile/compile` - Compile to ErgoTree
- `GET /api/v1/compile/status` - Check compiler status

### Health

- `GET /` - API info
- `GET /health` - Health check
