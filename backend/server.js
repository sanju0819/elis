// ===================================================
// 🌸 ELISA — Enhanced Assistant with Dual Mode
// Server.js - Main Entry Point (UPDATED WITH SCREEN SHARE)
// ===================================================

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import codeRouter from "./routes/code.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// ===================================================
// 🚀 EXPRESS APP INITIALIZATION
// ===================================================
const app = express();

// CORS configuration - allow all origins in development
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use("/uploads", express.static("uploads"));
app.use(express.static("public"));

const PORT = process.env.PORT || 5000;
app.use("/api/code", codeRouter);

// ===================================================
// 📄 IMPORT ROUTES
// ===================================================
let pdfRouter, imageRouter, chatRouter, voiceRouter, screenRouter;

try {
  const pdfModule = await import("./routes/pdf.js");
  pdfRouter = pdfModule.default;
  console.log("✅ PDF routes loaded");
} catch (e) {
  console.warn("⚠️ PDF routes not found:", e.message);
}

try {
  const imageModule = await import("./routes/image.js");
  imageRouter = imageModule.default;
  console.log("✅ Image routes loaded");
} catch (e) {
  console.warn("⚠️ Image routes not found:", e.message);
}

try {
  const chatModule = await import("./routes/chat.js");
  chatRouter = chatModule.default;
  console.log("✅ Chat routes loaded");
} catch (e) {
  console.warn("⚠️ Chat routes not found:", e.message);
}

try {
  const voiceModule = await import("./routes/voice.js");
  voiceRouter = voiceModule.default;
  console.log("✅ Voice routes loaded");
} catch (e) {
  console.warn("⚠️ Voice routes not found:", e.message);
}

try {
  const screenModule = await import("./routes/screen.js");
  screenRouter = screenModule.default;
  console.log("✅ Screen share routes loaded");
} catch (e) {
  console.warn("⚠️ Screen share routes not found:", e.message);
}

// ===================================================
// 🛣️ REGISTER ROUTES
// ===================================================
if (pdfRouter) app.use("/api/pdf", pdfRouter);
if (imageRouter) app.use("/api/image", imageRouter);
if (chatRouter) app.use("/api", chatRouter);
if (voiceRouter) app.use("/voice", voiceRouter);
if (screenRouter) app.use("/api/screen", screenRouter);

// ===================================================
// 🏥 Health Check
// ===================================================
app.get("/health", (req, res) => {
  res.json({ 
    ok: true,
    timestamp: new Date().toISOString(),
    persona: "ELISA Enhanced",
    server: "Running",
    features: {
      voiceAssistant: {
        enabled: !!voiceRouter,
        endpoint: "/voice/chat",
        models: ["GPT-4o-mini", "GPT-4o", "Gemini 2.0 Flash", "Mistral Small 3.1"]
      },
      textChat: {
        enabled: !!chatRouter,
        endpoint: "/api/chat"
      },
      pdfAnalysis: {
        enabled: !!pdfRouter,
        endpoint: "/api/pdf/upload"
      },
      imageAnalysis: {
        enabled: !!imageRouter,
        endpoint: "/api/image/upload"
      },
      screenShare: {
        enabled: !!screenRouter,
        endpoint: "/api/screen/analyze",
        model: "qwen2-vl-7b:free"
      }
    },
    languages: ["english", "hindi", "kannada", "tamil", "telugu", "malayalam"]
  });
});

// ===================================================
// 🏠 Root Endpoint
// ===================================================
app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>ELISA Enhanced - Multi-Modal AI Assistant</title>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; 
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 40px;
          min-height: 100vh;
        }
        .container {
          max-width: 1200px;
          margin: 0 auto;
        }
        h1 { 
          font-size: 3em; 
          margin-bottom: 10px;
          text-align: center;
        }
        .subtitle {
          text-align: center;
          font-size: 1.2em;
          margin-bottom: 40px;
          opacity: 0.9;
        }
        .grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 25px;
          margin-bottom: 40px;
        }
        .card {
          background: rgba(255,255,255,0.15);
          backdrop-filter: blur(10px);
          padding: 25px;
          border-radius: 15px;
          border: 2px solid rgba(255,255,255,0.3);
          transition: all 0.3s ease;
        }
        .card:hover {
          background: rgba(255,255,255,0.25);
          transform: translateY(-5px);
        }
        .card-title {
          font-size: 1.8em;
          margin-bottom: 10px;
        }
        .card-desc {
          line-height: 1.6;
          margin-bottom: 15px;
        }
        .endpoint {
          background: rgba(0,0,0,0.2);
          padding: 8px;
          border-radius: 6px;
          font-family: 'Courier New', monospace;
          font-size: 0.85em;
          margin: 5px 0;
        }
        .status {
          text-align: center;
          margin-top: 30px;
          padding: 20px;
          background: rgba(255,255,255,0.1);
          border-radius: 10px;
        }
        .status-item {
          margin: 10px 0;
        }
        .status-ok { color: #4ade80; }
        .status-warn { color: #fbbf24; }
        .footer {
          text-align: center;
          margin-top: 30px;
          padding-top: 20px;
          border-top: 1px solid rgba(255,255,255,0.2);
          opacity: 0.7;
        }
        a { color: white; text-decoration: underline; }
        .test-btn {
          background: rgba(255,255,255,0.2);
          color: white;
          border: 2px solid white;
          padding: 10px 20px;
          border-radius: 8px;
          cursor: pointer;
          font-size: 1em;
          margin: 10px;
          transition: all 0.3s ease;
        }
        .test-btn:hover {
          background: rgba(255,255,255,0.3);
          transform: scale(1.05);
        }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>🌸 ELISA Enhanced</h1>
        <div class="subtitle">Multi-Modal AI Assistant System</div>
        
        <div class="grid">
          <div class="card">
            <div class="card-title">🎙️ Voice Assistant</div>
            <div class="card-desc">Full voice interaction with AI models and TTS</div>
            <div class="endpoint">POST /voice/chat</div>
            <div class="endpoint">POST /voice/tts</div>
            <div class="endpoint">GET /voice/health</div>
          </div>
          
          <div class="card">
            <div class="card-title">💬 Text Chat</div>
            <div class="card-desc">Fast text-based conversations</div>
            <div class="endpoint">POST /api/chat</div>
            <div class="endpoint">GET /api/chat/health</div>
          </div>
          
          <div class="card">
            <div class="card-title">📄 PDF Analysis</div>
            <div class="card-desc">Extract, analyze, and query PDFs</div>
            <div class="endpoint">POST /api/pdf/upload</div>
            <div class="endpoint">POST /api/pdf/ask</div>
          </div>
          
          <div class="card">
            <div class="card-title">🖼️ Image Intelligence</div>
            <div class="card-desc">Vision AI, OCR, and code detection</div>
            <div class="endpoint">POST /api/image/upload</div>
            <div class="endpoint">POST /api/image/ask</div>
          </div>

          <div class="card">
            <div class="card-title">🖥️ Screen Share</div>
            <div class="card-desc">Live screen analysis with AI vision</div>
            <div class="endpoint">POST /api/screen/analyze</div>
            <div class="endpoint">GET /api/screen/health</div>
          </div>
        </div>
        
        <div class="status">
          <p><strong>🚀 Server Status:</strong> <span class="status-ok">Running on port ${PORT}</span></p>
          <p class="status-item"><strong>🎙️ Voice Assistant:</strong> <span class="${voiceRouter ? 'status-ok' : 'status-warn'}">${voiceRouter ? 'Active' : 'Not loaded'}</span></p>
          <p class="status-item"><strong>💬 Chat:</strong> <span class="${chatRouter ? 'status-ok' : 'status-warn'}">${chatRouter ? 'Active' : 'Not loaded'}</span></p>
          <p class="status-item"><strong>📄 PDF:</strong> <span class="${pdfRouter ? 'status-ok' : 'status-warn'}">${pdfRouter ? 'Active' : 'Not loaded'}</span></p>
          <p class="status-item"><strong>🖼️ Image:</strong> <span class="${imageRouter ? 'status-ok' : 'status-warn'}">${imageRouter ? 'Active' : 'Not loaded'}</span></p>
          <p class="status-item"><strong>🖥️ Screen Share:</strong> <span class="${screenRouter ? 'status-ok' : 'status-warn'}">${screenRouter ? 'Active' : 'Not loaded'}</span></p>
          <p><strong>🗣️ Languages:</strong> 6 Supported (EN, HI, KN, TA, TE, ML)</p>
          
          <div style="margin-top: 20px;">
            <button class="test-btn" onclick="testVoice()">🎤 Test Voice</button>
            <button class="test-btn" onclick="testModels()">🤖 Test AI Models</button>
          </div>
        </div>
        
        <div class="footer">
          <p>
            <a href="/health">System Health</a> | 
            <a href="/voice/health">Voice Status</a> | 
            <a href="/voice/test-models">Model Tests</a>
          </p>
          <p style="margin-top: 10px;">ELISA Enhanced v2.0 © 2025</p>
        </div>
      </div>
      
      <script>
        function testVoice() {
          fetch('/voice/health')
            .then(r => r.json())
            .then(data => {
              alert('Voice Assistant Status:\\n\\n' + 
                'Service: ' + (data.ok ? '✅ Active' : '❌ Inactive') + '\\n' +
                'Memory: ' + data.memorySize + ' messages\\n' +
                'Models: ' + data.models.length + ' configured\\n' +
                'ElevenLabs TTS: ' + (data.features.elevenLabsTTS ? '✅' : '❌')
              );
            })
            .catch(e => alert('❌ Voice service unreachable'));
        }
        
        function testModels() {
          alert('🔄 Testing AI models... This may take 10-20 seconds');
          fetch('/voice/test-models')
            .then(r => r.json())
            .then(data => {
              const results = data.results.map(r => 
                r.model + ': ' + r.status + ' (' + (r.responseTime || 'N/A') + ')'
              ).join('\\n');
              alert('AI Model Test Results:\\n\\n' + results + 
                    '\\n\\nWorking: ' + data.summary.working + '/' + data.summary.total);
            })
            .catch(e => alert('❌ Model test failed: ' + e.message));
        }
      </script>
    </body>
    </html>
  `);
});

// ===================================================
// ❌ 404 Handler
// ===================================================
app.use((req, res) => {
  console.log(`404: ${req.method} ${req.path}`);
  res.status(404).json({ 
    error: "Endpoint not found",
    path: req.path,
    method: req.method,
    availableEndpoints: [
      "GET /health",
      "POST /voice/chat",
      "POST /voice/tts",
      "GET /voice/health",
      "POST /api/chat",
      "POST /api/pdf/upload",
      "POST /api/image/upload",
      "POST /api/screen/analyze"
    ]
  });
});

// ===================================================
// 🚨 Error Handler
// ===================================================
app.use((err, req, res, next) => {
  console.error("❌ Server Error:", err);
  res.status(500).json({ 
    error: "Internal server error",
    message: err.message,
    path: req.path
  });
});

// ===================================================
// 🚀 Start Server
// ===================================================
app.listen(PORT, () => {
  console.log(`\n${"=".repeat(70)}`);
  console.log(`🌸 ELISA Enhanced - Multi-Modal AI Assistant`);
  console.log(`${"=".repeat(70)}`);
  console.log(`🌐 Server: http://localhost:${PORT}`);
  console.log(`\n📍 ACTIVE ROUTES:`);
  
  if (voiceRouter) {
    console.log(`   ✅ Voice: /voice/chat, /voice/tts, /voice/health`);
  } else {
    console.log(`   ⚠️ Voice: Not loaded`);
  }
  
  if (chatRouter) {
    console.log(`   ✅ Chat: /api/chat`);
  } else {
    console.log(`   ⚠️ Chat: Not loaded`);
  }
  
  if (pdfRouter) {
    console.log(`   ✅ PDF: /api/pdf/upload, /api/pdf/ask`);
  } else {
    console.log(`   ⚠️ PDF: Not loaded`);
  }
  
  if (imageRouter) {
    console.log(`   ✅ Image: /api/image/upload, /api/image/ask`);
  } else {
    console.log(`   ⚠️ Image: Not loaded`);
  }

  if (screenRouter) {
    console.log(`   ✅ Screen: /api/screen/analyze, /api/screen/health`);
  } else {
    console.log(`   ⚠️ Screen: Not loaded`);
  }
  
  console.log(`   ✅ Health: /health`);
  console.log(`\n✅ Server started successfully!`);
  console.log(`${"=".repeat(70)}\n`);
});