# Well-Log Data Analysis System

A modern web application for analyzing subsurface well-log data from LAS (Log ASCII Standard) files. Upload LAS files, visualize multiple curves, filter by depth ranges, and get AI-powered geological interpretations.

## Features

- 📤 **File Upload**: Drag-and-drop or click to upload LAS files
- 📊 **Interactive Visualization**: Multi-curve plotting with Plotly.js (zoom, pan, select up to 6 curves)
- 🎯 **Depth Filtering**: Analyze specific depth intervals
- 📈 **Statistical Analysis**: View min/max/mean/median for each curve
- 💾 **Data Export**: Export filtered data to CSV format
- 🤖 **AI Interpretation**: Get geological insights powered by Claude AI (optional)
- 💬 **Chatbot**: Ask questions about your well data in natural language

## Tech Stack

- **Frontend**: React + TypeScript + Vite + Plotly.js
- **Backend**: Node.js + Express + TypeScript
- **Database**: JSON file-based storage (no setup required)
- **Storage**: Local file system
- **AI**: Anthropic Claude API (optional)

## Quick Start

### Prerequisites

- Node.js 18+ and npm

### 1. Clone the Repository

```bash
git clone <repository-url>
cd well-log-analyzer
```

### 2. Install Dependencies

```bash
npm install
```

This will install dependencies for both frontend and backend.

### 3. Configure Environment Variables

```bash
# Backend configuration
cp backend/.env.example backend/.env

# Frontend configuration
cp frontend/.env.example frontend/.env
```

**Optional**: Add your Claude API key to `backend/.env` for AI features:
```env
ANTHROPIC_API_KEY=your_claude_api_key_here
```

Get a Claude API key at: https://console.anthropic.com/

### 4. Run the Application

```bash
npm run dev
```

This starts both frontend (http://localhost:3000) and backend (http://localhost:5000).

## Usage

1. **Upload**: Navigate to the Upload tab and select a LAS file
2. **Analyze**: Select your uploaded file to view and analyze
3. **Visualize**: Choose curves, adjust depth range, view statistics
4. **Export**: Download filtered data as CSV
5. **AI Interpretation**: Click "Request AI Interpretation" for geological insights
6. **Chat**: Ask questions about your data in the Chat tab

## Project Structure

```
well-log-analyzer/
├── backend/
│   ├── src/
│   │   ├── index.ts              # Express server & API routes
│   │   ├── services/
│   │   │   ├── lasParser.ts      # LAS file parser
│   │   │   ├── database.ts       # JSON database service
│   │   │   ├── aiService.ts      # Claude AI integration
│   │   │   └── s3Manager.ts      # AWS S3 (optional)
│   │   └── types/
│   │       └── index.ts          # TypeScript interfaces
│   ├── data/                     # Database storage
│   ├── uploads/                  # Uploaded LAS files
│   └── .env                      # Backend configuration
├── frontend/
│   ├── src/
│   │   ├── App.tsx               # Main application
│   │   ├── components/
│   │   │   ├── FileUpload.tsx    # File upload component
│   │   │   ├── WellSelector.tsx  # Well selection
│   │   │   ├── Visualization.tsx # Chart & analysis
│   │   │   └── Chatbot.tsx       # AI chatbot
│   │   └── types/
│   │       └── index.ts          # TypeScript interfaces
│   └── .env                      # Frontend configuration
└── README.md
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/wells/upload` | Upload and parse LAS file |
| GET | `/api/wells` | List all uploaded wells |
| GET | `/api/wells/:id` | Get well details |
| GET | `/api/wells/:id/curves` | Get available curves for a well |
| GET | `/api/wells/:id/data` | Get measurement data (with filters) |
| POST | `/api/wells/:id/interpret` | Get AI interpretation of selected data |
| POST | `/api/wells/:id/chat` | Chat with AI about well data |

## Database Choice

This project uses a **JSON file-based database** (`backend/data/db.json`) for simplicity:

**Advantages**:
- Zero configuration required
- Human-readable format
- Perfect for prototypes and small datasets
- No external dependencies
- Easy to backup and version control

**Trade-offs**:
- Not suitable for production scale (>1000 wells)
- No concurrent write protection
- Entire database loads into memory

**For Production**: Consider upgrading to PostgreSQL, MongoDB, or SQLite for better performance and scalability.

## Environment Variables

### Backend (`backend/.env`)

```env
# Database
DATABASE_PATH=./data/db.json

# AI API Key (optional)
ANTHROPIC_API_KEY=your_claude_api_key

# Server
PORT=5000
NODE_ENV=development

# File Upload
UPLOAD_DIR=./uploads

# AWS S3 (optional - for cloud storage)
# AWS_ACCESS_KEY_ID=your_access_key
# AWS_SECRET_ACCESS_KEY=your_secret_key
# AWS_REGION=us-east-1
# AWS_S3_BUCKET=your-bucket-name
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000
```

## Development

### Run Backend Only

```bash
cd backend
npm run dev
```

### Run Frontend Only

```bash
cd frontend
npm run dev
```

### Build for Production

```bash
# Build both frontend and backend
npm run build

# Or individually
cd frontend && npm run build
cd backend && npm run build
```

## LAS File Format

This application supports LAS 2.0 format files with the following sections:
- `~V` (Version Information)
- `~W` (Well Information)
- `~C` (Curve Information)
- `~A` (ASCII Log Data)

## Troubleshooting

**Issue**: Backend shows "AI Service: Disabled"
- **Solution**: Add `ANTHROPIC_API_KEY` to `backend/.env` and restart the backend

**Issue**: Upload fails
- **Solution**: Check that `backend/uploads/` directory exists and has write permissions

**Issue**: Frontend can't connect to backend
- **Solution**: Verify backend is running on port 5000 and `VITE_API_URL` is set correctly

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
