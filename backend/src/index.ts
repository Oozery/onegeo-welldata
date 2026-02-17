import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { LASParser } from './services/lasParser';
import { DatabaseService } from './services/database';
import { AIService } from './services/aiService';
import { S3Manager } from './services/s3Manager';

// Load .env file from backend directory
const envPath = path.resolve(__dirname, '../.env');
console.log('Loading .env from:', envPath);
dotenv.config({ path: envPath });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Create necessary directories
const uploadsDir = path.join(__dirname, '../uploads');
const dataDir = path.join(__dirname, '../data');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// Initialize services
const dbPath = path.join(dataDir, 'db.json');
const db = new DatabaseService(dbPath);
const lasParser = new LASParser();

// Initialize AI service
const anthropicKey = process.env.ANTHROPIC_API_KEY;

console.log('Environment check:');
console.log('- ANTHROPIC_API_KEY:', anthropicKey ? `${anthropicKey.substring(0, 15)}...` : 'not set');

const aiService = new AIService(anthropicKey);

// Initialize S3 manager if credentials are available
let s3Manager: S3Manager | null = null;
if (process.env.AWS_REGION && process.env.AWS_S3_BUCKET) {
  s3Manager = new S3Manager(process.env.AWS_REGION, process.env.AWS_S3_BUCKET);
  console.log(`☁️  S3 Storage: Enabled (${process.env.AWS_S3_BUCKET})`);
} else {
  console.log('☁️  S3 Storage: Disabled (using local storage)');
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});
const upload = multer({ storage });

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Well-Log Analyzer API is running' });
});

// Upload LAS file
app.post('/api/wells/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const filePath = req.file.path;
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    
    // Parse LAS file
    const parsed = lasParser.parse(fileContent);
    
    // Upload to S3 if available
    let s3Key = '';
    if (s3Manager) {
      try {
        s3Key = await s3Manager.uploadFile(filePath, req.file.originalname);
        console.log(`✅ File uploaded to S3: ${s3Key}`);
      } catch (s3Error: any) {
        console.error('S3 upload failed, using local storage:', s3Error.message);
      }
    }
    
    // Store in database
    const wellId = db.createWell({
      name: parsed.well.well,
      field: parsed.well.field,
      location: parsed.well.loc,
      company: parsed.well.comp,
      startDepth: parsed.well.strt,
      stopDepth: parsed.well.stop,
      step: parsed.well.step,
      nullValue: parsed.well.null,
      filePath: s3Key || filePath, // Use S3 key if available, otherwise local path
      uploadDate: new Date().toISOString()
    });

    db.createCurves(wellId, parsed.curves);
    db.createMeasurements(wellId, parsed.data);

    res.json({
      wellId,
      wellName: parsed.well.well,
      message: 'File uploaded and parsed successfully',
      storage: s3Key ? 'S3' : 'Local'
    });
  } catch (error: any) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Failed to process file', details: error.message });
  }
});

// Get all wells
app.get('/api/wells', (req, res) => {
  const wells = db.getWells();
  res.json({ wells });
});

// Get well by ID
app.get('/api/wells/:wellId', (req, res) => {
  const wellId = parseInt(req.params.wellId);
  const well = db.getWell(wellId);
  
  if (!well) {
    return res.status(404).json({ error: 'Well not found' });
  }
  
  res.json(well);
});

// Get curves for a well
app.get('/api/wells/:wellId/curves', (req, res) => {
  const wellId = parseInt(req.params.wellId);
  const curves = db.getCurves(wellId);
  res.json({ curves });
});

// Get measurements for a well
app.get('/api/wells/:wellId/data', (req, res) => {
  const wellId = parseInt(req.params.wellId);
  const { curves, startDepth, endDepth } = req.query;
  
  const curveNames = curves ? (curves as string).split(',') : undefined;
  const start = startDepth ? parseFloat(startDepth as string) : undefined;
  const end = endDepth ? parseFloat(endDepth as string) : undefined;
  
  const data = db.getMeasurements(wellId, curveNames, start, end);
  res.json(data);
});

// AI interpretation
app.post('/api/wells/:wellId/interpret', async (req, res) => {
  try {
    const wellId = parseInt(req.params.wellId);
    const { curves: curveNames, startDepth, endDepth } = req.body;
    
    const well = db.getWell(wellId);
    if (!well) {
      return res.status(404).json({ error: 'Well not found' });
    }
    
    const allCurves = db.getCurves(wellId);
    const curves = curveNames 
      ? allCurves.filter(c => curveNames.includes(c.mnemonic))
      : allCurves.slice(0, 5);
    
    const measurements = db.getMeasurements(wellId, curveNames, startDepth, endDepth);
    
    const interpretation = await aiService.interpretWellData(well, curves, measurements);
    
    res.json({
      interpretation,
      timestamp: new Date().toISOString(),
      curvesAnalyzed: curves.map(c => c.mnemonic),
      depthRange: {
        start: measurements.metadata.startDepth,
        end: measurements.metadata.endDepth
      }
    });
  } catch (error: any) {
    console.error('Interpretation error:', error);
    
    // Provide user-friendly error messages
    let errorMessage = 'AI service error';
    if (error.message?.includes('quota')) {
      errorMessage = 'OpenAI API quota exceeded. Please add credits at https://platform.openai.com/account/billing';
    } else if (error.message?.includes('does not exist')) {
      errorMessage = 'Model not available. Using gpt-3.5-turbo which requires an active OpenAI account.';
    } else if (error.message?.includes('API key')) {
      errorMessage = 'OpenAI API key issue. Please verify your key at https://platform.openai.com/api-keys';
    }
    
    res.status(503).json({ error: errorMessage, details: error.message });
  }
});

// Chatbot endpoint
app.post('/api/wells/:wellId/chat', async (req, res) => {
  try {
    const wellId = parseInt(req.params.wellId);
    const { message, conversationHistory } = req.body;
    
    const well = db.getWell(wellId);
    if (!well) {
      return res.status(404).json({ error: 'Well not found' });
    }
    
    const allCurves = db.getCurves(wellId);
    
    // Get some sample data to provide context
    const sampleData = db.getMeasurements(wellId, undefined, well.startDepth, well.startDepth + 100);
    
    const response = await aiService.chatQuery(well, allCurves, message, conversationHistory, sampleData);
    
    res.json({
      message: response,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    console.error('Chat error:', error);
    
    // Provide user-friendly error messages
    let errorMessage = 'AI service error';
    if (error.message?.includes('quota')) {
      errorMessage = 'OpenAI API quota exceeded. Please check your billing at https://platform.openai.com/account/billing';
    } else if (error.message?.includes('does not exist')) {
      errorMessage = 'Model not available. Using gpt-3.5-turbo which requires an active OpenAI account.';
    } else if (error.message?.includes('API key')) {
      errorMessage = 'OpenAI API key issue. Please verify your key at https://platform.openai.com/api-keys';
    }
    
    res.status(503).json({ error: errorMessage, details: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on http://localhost:${PORT}`);
  console.log(`📁 Uploads directory: ${uploadsDir}`);
  console.log(`💾 Data directory: ${dataDir}`);
  console.log(`🤖 AI Service: ${process.env.ANTHROPIC_API_KEY ? 'Enabled (Claude)' : 'Disabled (Demo Mode)'}`);
});
