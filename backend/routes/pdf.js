// ======================================================================
// 📄 ELISA — AI PDF Intelligence Suite (PRODUCTION READY)
// Theme: 2025+ | Version: STABLE-FINAL with Atomic Writes
// Triple-Model Strategy: GPT-4o Mini → DeepSeek → Grok
// ======================================================================

import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import fetch from "node-fetch";
import pdf from "pdf-parse";
import Tesseract from "tesseract.js";
import pdfImagesPkg from "pdf-image-extractor";
import { fileURLToPath } from "url";

const { PDFImage } = pdfImagesPkg;

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ======================================================================
// 🔑 API CONFIGURATION (TRIPLE MODEL STRATEGY)
// ======================================================================
const OPENROUTER_KEY = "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";
const XAI_API_KEY = process.env.XAI_API_KEY || "xai-i5HdKbEIN9eSCRPDBINvpiQIGlHCovNjwkw7aHZvSXDlHKB5lxL9d9vJMgJOSjom6JJS0PmLLB5KhhVH";
const ELEVENLABS_API_KEY = "YOUR_ELEVENLABS_KEY_HERE";
const ELEVENLABS_VOICE_ID = "Nhs7eitvQWFTQBsf0yiT";

const MODEL_GPT4_MINI = "openai/gpt-4o-mini";
const MODEL_DEEPSEEK = "deepseek/deepseek-chat-v3.1:free";
const MODEL_GROK = "grok-2-latest";

console.log("🚀 ELISA PDF Intelligence initialized with triple-model strategy");
console.log(`   🧠 Primary: ${MODEL_GPT4_MINI}`);
console.log(`   ⚡ Secondary: ${MODEL_DEEPSEEK}`);
console.log(`   🚀 Fallback: ${MODEL_GROK}`);

// ======================================================================
// 📁 FILE UPLOADS & STORAGE
// ======================================================================
const UPLOAD_DIR = path.resolve("./uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  console.log("✅ Created uploads directory");
}

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf") cb(null, true);
    else cb(new Error("Only PDF files are allowed"));
  },
});

router.use("/uploads", express.static(UPLOAD_DIR));

// ======================================================================
// 💾 PERSISTENT MEMORY STORAGE (HARDENED WITH ATOMIC WRITES)
// ======================================================================
const MEMORY_FILE = path.resolve("./pdfmemory.json");

function initializeDB() {
  try {
    if (!fs.existsSync(MEMORY_FILE)) {
      console.log("📝 Creating new pdfmemory.json file...");
      const initialDB = { pdfDocs: [] };
      fs.writeFileSync(MEMORY_FILE, JSON.stringify(initialDB, null, 2), "utf8");
      console.log("✅ pdfmemory.json created successfully");
      return;
    }

    const content = fs.readFileSync(MEMORY_FILE, "utf8");
    
    if (!content || content.trim() === "" || content.trim() === "{}") {
      console.log("📝 Empty database detected, reinitializing...");
      const initialDB = { pdfDocs: [] };
      fs.writeFileSync(MEMORY_FILE, JSON.stringify(initialDB, null, 2), "utf8");
      console.log("✅ Database reinitialized");
      return;
    }

    const parsed = JSON.parse(content);
    
    if (!Array.isArray(parsed.pdfDocs)) {
      console.log("📝 Fixing database structure...");
      parsed.pdfDocs = [];
      fs.writeFileSync(MEMORY_FILE, JSON.stringify(parsed, null, 2), "utf8");
      console.log("✅ Database structure fixed");
    } else {
      console.log(`📁 Database loaded: ${parsed.pdfDocs.length} documents`);
    }
  } catch (err) {
    console.error("❌ Database initialization error:", err.message);
    console.error("📄 Bad pdfmemory.json contents (first 1000 chars):", content?.slice(0, 1000));
    console.log("🔄 Creating fresh database...");
    const initialDB = { pdfDocs: [] };
    fs.writeFileSync(MEMORY_FILE, JSON.stringify(initialDB, null, 2), "utf8");
  }
}

initializeDB();

function readDB() {
  try {
    const raw = fs.readFileSync(MEMORY_FILE, "utf8");
    const parsed = JSON.parse(raw);
    
    if (!parsed.pdfDocs) {
      console.error("⚠️ Database structure corrupted!");
      return { pdfDocs: [] };
    }
    
    return parsed;
  } catch (err) {
    console.error("❌ Read error:", err.message);
    return { pdfDocs: [] };
  }
}

// CRITICAL FIX: Atomic write with verification
function writeDB(db) {
  try {
    if (!db || !Array.isArray(db.pdfDocs)) {
      throw new Error("Invalid DB structure - pdfDocs must be an array");
    }

    const jsonString = JSON.stringify(db, null, 2);
    const tmp = MEMORY_FILE + ".tmp";

    // Write to temporary file first
    fs.writeFileSync(tmp, jsonString, { encoding: "utf8", flag: "w" });
    
    // Atomic rename (replaces original file)
    fs.renameSync(tmp, MEMORY_FILE);

    // Quick verification
    const verification = fs.readFileSync(MEMORY_FILE, "utf8");
    if (verification !== jsonString) {
      console.error("⚠️ pdfmemory.json write verification failed!");
      throw new Error("Write verification mismatch");
    }

    console.log(`💾 Database written: ${db.pdfDocs.length} documents`);
    
  } catch (e) {
    console.error("❌ Failed to write pdfmemory.json:", e.message);
    throw e;
  }
}

// OPTIONAL: Enhanced saveDoc with retry logic
function saveDoc(entry) {
  try {
    const db = readDB();
    
    if (!Array.isArray(db.pdfDocs)) {
      console.error("❌ Database corruption detected, reinitializing...");
      db.pdfDocs = [];
    }
    
    db.pdfDocs = db.pdfDocs.filter(d => String(d.id) !== String(entry.id));
    db.pdfDocs.push(entry);
    
    if (db.pdfDocs.length > 50) {
      db.pdfDocs = db.pdfDocs.slice(-50);
    }
    
    writeDB(db);
    
    // Verify with retry logic
    let verification = readDB();
    let found = verification.pdfDocs.find(d => String(d.id) === String(entry.id));
    
    if (!found) {
      console.warn("⚠️ Verification failed, retrying read...");
      // Wait a tiny bit for I/O to settle
      const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
      wait(50).then(() => {
        verification = readDB();
        found = verification.pdfDocs.find(d => String(d.id) === String(entry.id));
      });
    }
    
    if (!found) {
      throw new Error(`Verification failed: Document ${entry.id} not found after save`);
    }
    
    console.log(`✅ Document saved & verified: ${entry.filename} (ID: ${entry.id})`);
    
  } catch (err) {
    console.error("❌ Save error:", err.message);
    throw err;
  }
}

function getDoc(id) {
  const db = readDB();
  const doc = db.pdfDocs.find((d) => String(d.id) === String(id));
  
  if (!doc) {
    console.warn(`⚠️ Document not found: ${id}`);
  }
  
  return doc;
}

// ======================================================================
// 🤖 AI MODEL API CALLS WITH SMART FALLBACK
// ======================================================================

// CRITICAL FIX: Corrected JSON cleaning regex
function safeJsonParse(s, fallback = null) {
  try {
    if (!s || typeof s !== 'string') return fallback;
    
    // Remove markdown code blocks (correct pattern)
    const cleaned = s.replace(/``````/g, '').trim();
    
    return JSON.parse(cleaned);
  } catch (e) {
    console.warn("⚠️ JSON parse failed, using fallback:", e.message);
    return fallback;
  }
}

async function callOpenRouter(model, messages, { temperature = 0.6, max_tokens = 1000 } = {}) {
  if (!OPENROUTER_KEY) {
    throw new Error("OpenRouter API key is missing");
  }
  
  console.log(`📡 Calling ${model}... (max_tokens: ${max_tokens})`);
  
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENROUTER_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "http://localhost:5000",
      "X-Title": "ELISA PDF Intelligence",
    },
    body: JSON.stringify({ model, messages, temperature, max_tokens }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error(`❌ ${model} failed (HTTP ${res.status}):`, body.slice(0, 300));
    throw new Error(`${model} returned HTTP ${res.status}`);
  }

  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content?.trim();
  
  if (!text) {
    throw new Error(`${model} returned empty content`);
  }
  
  console.log(`✅ ${model} responded (${text.length} chars)`);
  return text;
}

async function callGrok(messages, { temperature = 0.7, max_tokens = 1000 } = {}) {
  if (!XAI_API_KEY || XAI_API_KEY === "your_new_grok_api_key_here") {
    throw new Error("Grok API key not configured");
  }

  console.log(`📡 Calling ${MODEL_GROK} (xAI)...`);

  const res = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${XAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL_GROK,
      messages,
      temperature,
      max_tokens,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error(`❌ Grok API error (${res.status}):`, err.slice(0, 200));
    throw new Error(`Grok API error (${res.status})`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  
  if (!text) throw new Error("Empty response from Grok");
  
  console.log(`✅ Grok responded (${text.length} chars)`);
  return text;
}

async function smartCall(messages, options = {}) {
  try {
    return await callOpenRouter(MODEL_GPT4_MINI, messages, options);
  } catch (err1) {
    console.warn(`⚠️ GPT-4o-mini failed → ${err1.message}`);
    try {
      console.log("🔄 Switching to DeepSeek...");
      return await callOpenRouter(MODEL_DEEPSEEK, messages, options);
    } catch (err2) {
      console.warn(`⚠️ DeepSeek failed → ${err2.message}`);
      try {
        console.log("🔄 Final fallback: Grok AI");
        return await callGrok(messages, options);
      } catch (err3) {
        console.error("❌ All models failed");
        throw new Error(`All models failed: GPT-4o-mini (${err1.message}) | DeepSeek (${err2.message}) | Grok (${err3.message})`);
      }
    }
  }
}

// ======================================================================
// 📖 PDF TEXT EXTRACTION WITH OCR FALLBACK
// ======================================================================
async function extractPDFText(filePath) {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdf(dataBuffer);
    const text = (data?.text || "").trim();
    
    if (text && text.length > 50) {
      console.log(`✅ Extracted ${text.length} chars via pdf-parse`);
      return text;
    }
    
    console.warn("⚠️ Minimal text found — switching to OCR...");
    return await extractWithOCR(filePath);
  } catch (e) {
    console.warn("⚠️ pdf-parse failed:", e.message, "→ using OCR");
    return await extractWithOCR(filePath);
  }
}

async function extractWithOCR(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error("PDF file missing before OCR");
  }
  
  const outputDir = path.join(UPLOAD_DIR, `ocr_${Date.now()}`);
  fs.mkdirSync(outputDir, { recursive: true });
  
  console.log("📸 Extracting PDF pages for OCR...");
  const images = await PDFImage.extract(filePath, { outputDir });
  
  if (!images || images.length === 0) {
    fs.rmSync(outputDir, { recursive: true, force: true });
    throw new Error("No pages generated for OCR");
  }

  let ocr = "";
  for (const img of images) {
    console.log(`🧠 OCR processing: ${path.basename(img)}...`);
    const { data } = await Tesseract.recognize(img, "eng", {
      logger: (m) => process.stdout.write(`   ${m.status}\r`),
    });
    ocr += "\n" + (data?.text || "");
  }
  
  fs.rmSync(outputDir, { recursive: true, force: true });
  const result = ocr.trim();
  
  if (!result) {
    throw new Error("OCR produced no text");
  }
  
  console.log(`✅ OCR complete: ${result.length} chars extracted`);
  return result;
}

function tablesJsonToCsv(tables = []) {
  const lines = [];
  for (const t of tables) {
    if (t.title) lines.push(`# ${t.title}`);
    if (Array.isArray(t.headers) && t.headers.length) {
      lines.push(t.headers.map(s => `"${String(s).replace(/"/g, '""')}"`).join(","));
    }
    if (Array.isArray(t.rows)) {
      for (const row of t.rows) {
        lines.push(row.map(s => `"${String(s ?? "").replace(/"/g, '""')}"`).join(","));
      }
    }
    lines.push("");
  }
  return lines.join("\r\n");
}

// ======================================================================
// 1️⃣ UPLOAD & ANALYZE PDF
// ======================================================================
router.post("/upload", upload.single("file"), async (req, res) => {
  let filePath = null;
  
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No PDF file uploaded" });
    }
    
    const lang = (req.body?.lang || "en").trim();
    filePath = req.file.path;

    console.log(`\n📄 Analyzing PDF: ${req.file.originalname}`);
    const rawText = await extractPDFText(filePath);
    const textShort = rawText.slice(0, 18000);

    console.log("⚡ Running parallel analysis...");
    const [summary, toneRaw, insightsRaw] = await Promise.all([
      smartCall([
        { role: "system", content: `Summarize this document in 5 concise, friendly bullet points in ${lang}. Focus on key information.` },
        { role: "user", content: textShort },
      ], { max_tokens: 600 }),
      
      smartCall([
        { role: "system", content: "Analyze the tone and emotion. Return ONLY JSON: {tone:string, emotion:string, confidence:number(0-100)}. No markdown, no explanation." },
        { role: "user", content: textShort },
      ], { max_tokens: 200 }),
      
      smartCall([
        { role: "system", content: "Extract key insights. Return ONLY JSON: {docType:string, keywords:string[], recommendations:string[]}. No markdown, no explanation." },
        { role: "user", content: textShort },
      ], { max_tokens: 400 }),
    ]);

    const toneEmotion = safeJsonParse(toneRaw, { 
      tone: "Neutral", 
      emotion: "neutral", 
      confidence: 50 
    });
    
    const insights = safeJsonParse(insightsRaw, { 
      docType: "Unknown", 
      keywords: [], 
      recommendations: [] 
    });

    const pages = rawText.split(/\f/g).filter(p => p.trim().length > 80);
    const sections = [];
    
    for (let i = 0; i < Math.min(pages.length, 3); i++) {
      const sec = await smartCall([
        { role: "system", content: `Summarize Page ${i + 1} in 2-3 concise points (${lang}).` },
        { role: "user", content: pages[i].slice(0, 4000) },
      ], { max_tokens: 300 });
      
      sections.push({ page: i + 1, summary: sec });
    }

    const entry = {
      id: Date.now(),
      filename: req.file.originalname,
      text: rawText.slice(0, 200000),
      summary,
      tone: toneEmotion.tone,
      emotion: toneEmotion,
      insights,
      sections,
      date: new Date().toISOString(),
    };
    
    saveDoc(entry);

    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    console.log("✅ PDF analysis complete\n");
    res.json({ ok: true, ...entry });
    
  } catch (err) {
    console.error("❌ /upload error:", err);
    
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    res.status(500).json({ 
      error: err.message || "PDF analysis failed",
      details: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  }
});

// ======================================================================
// 2️⃣ SEMANTIC Q&A
// ======================================================================
router.post("/ask", async (req, res) => {
  try {
    const { id, question } = req.body || {};
    
    if (!question || !question.trim()) {
      return res.status(400).json({ error: "Question is required" });
    }
    
    if (!id) {
      return res.status(400).json({ error: "Document ID is required" });
    }

    const doc = getDoc(id);
    if (!doc) {
      return res.status(404).json({ error: `Document with ID ${id} not found` });
    }

    const context = doc.text.slice(0, 20000);
    console.log(`\n🧠 Q&A: "${question}" on ${doc.filename}`);

    const answer = await smartCall([
      { 
        role: "system", 
        content: "You are a helpful AI assistant. Answer accurately based on the document. If not found, say so." 
      },
      { 
        role: "user", 
        content: `Document Context:\n${context}\n\nQuestion: ${question}\n\nAnswer:` 
      },
    ], { max_tokens: 800, temperature: 0.7 });

    if (!answer || !answer.trim()) {
      return res.status(500).json({ error: "AI returned empty response" });
    }

    console.log(`✅ Answer generated (${answer.length} chars)\n`);
    res.json({ ok: true, answer: answer.trim() });
    
  } catch (err) {
    console.error("❌ /ask error:", err);
    res.status(500).json({ error: err.message || "Question processing failed" });
  }
});

// ======================================================================
// 2️⃣🎙️ VOICE Q&A
// ======================================================================
router.post("/ask-voice", async (req, res) => {
  try {
    const { id, question, voice } = req.body || {};
    
    if (!question || !question.trim()) {
      return res.status(400).json({ error: "Question is required" });
    }

    let context = "";
    
    if (id) {
      const doc = getDoc(id);
      if (!doc) {
        return res.status(404).json({ error: "Document not found" });
      }
      context = doc.text.slice(0, 20000);
      console.log(`\n🎤 Voice Q&A: "${question}" on ${doc.filename}`);
    } else {
      console.log(`\n🎤 Voice Q&A (no doc): "${question}"`);
    }

    const systemPrompt = "You are Elisa, a smart and emotionally intelligent assistant. Answer briefly, naturally, and warmly.";
    const userPrompt = context 
      ? `Document Context:\n${context}\n\nQuestion: ${question}`
      : `Answer this briefly and naturally: ${question}`;

    const answer = await smartCall([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ], { max_tokens: 500, temperature: 0.8 });

    if (!ELEVENLABS_API_KEY || ELEVENLABS_API_KEY === "YOUR_ELEVENLABS_KEY_HERE") {
      console.log("⚠️ ElevenLabs not configured");
      return res.json({ ok: true, answer, audioUrl: null });
    }

    const voiceId = voice || ELEVENLABS_VOICE_ID;
    const fileName = `voice_${Date.now()}.mp3`;
    const filePath = path.join(UPLOAD_DIR, fileName);

    console.log("🔊 Generating speech...");
    const ttsRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "xi-api-key": ELEVENLABS_API_KEY,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
      },
      body: JSON.stringify({
        text: answer,
        model_id: "eleven_multilingual_v2",
        voice_settings: { stability: 0.5, similarity_boost: 0.9 },
      }),
    });

    if (!ttsRes.ok) {
      console.error("❌ TTS failed");
      return res.json({ ok: true, answer, audioUrl: null });
    }

    const audioBuffer = Buffer.from(await ttsRes.arrayBuffer());
    fs.writeFileSync(filePath, audioBuffer);

    const audioUrl = `/api/pdf/uploads/${fileName}`;
    console.log("✅ Voice response generated\n");
    
    res.json({ ok: true, answer, audioUrl });
    
  } catch (err) {
    console.error("❌ /ask-voice error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ======================================================================
// 3️⃣ COMPARE PDFs
// ======================================================================
router.post("/compare", upload.fields([{ name: "file1" }, { name: "file2" }]), async (req, res) => {
  let p1 = null, p2 = null;
  
  try {
    const f1 = req.files?.file1?.[0];
    const f2 = req.files?.file2?.[0];
    
    if (!f1 || !f2) {
      return res.status(400).json({ error: "Upload both file1 and file2" });
    }

    p1 = f1.path;
    p2 = f2.path;

    console.log(`\n📊 Comparing: ${f1.originalname} vs ${f2.originalname}`);
    
    const [t1, t2] = await Promise.all([
      extractPDFText(p1),
      extractPDFText(p2)
    ]);

    const comparison = await smartCall([
      {
        role: "system",
        content: "Compare comprehensively. Provide 8 detailed bullet points covering differences.",
      },
      { 
        role: "user", 
        content: `Document A:\n${t1.slice(0, 12000)}\n\n---\n\nDocument B:\n${t2.slice(0, 12000)}` 
      },
    ], { max_tokens: 1200 });

    console.log("✅ Comparison complete\n");
    res.json({ ok: true, comparison });
    
  } catch (err) {
    console.error("❌ /compare error:", err);
    res.status(500).json({ error: err.message });
  } finally {
    if (p1 && fs.existsSync(p1)) fs.unlinkSync(p1);
    if (p2 && fs.existsSync(p2)) fs.unlinkSync(p2);
  }
});

router.post("/compareById", async (req, res) => {
  try {
    const { id1, id2 } = req.body || {};
    
    if (!id1 || !id2) {
      return res.status(400).json({ error: "Both id1 and id2 required" });
    }

    const d1 = getDoc(id1);
    const d2 = getDoc(id2);
    
    if (!d1 || !d2) {
      return res.status(404).json({ error: "One or both documents not found" });
    }

    console.log(`\n📊 Comparing: ${d1.filename} vs ${d2.filename}`);

    const comparison = await smartCall([
      {
        role: "system",
        content: "Compare comprehensively. Provide 8 detailed bullet points.",
      },
      { 
        role: "user", 
        content: `Document A:\n${d1.text.slice(0, 12000)}\n\n---\n\nDocument B:\n${d2.text.slice(0, 12000)}` 
      },
    ], { max_tokens: 1200 });

    console.log("✅ Comparison complete\n");
    res.json({ ok: true, comparison });
    
  } catch (err) {
    console.error("❌ /compareById error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ======================================================================
// 4️⃣ EXTRACT TABLES/DATA
// ======================================================================
router.post("/data", upload.single("file"), async (req, res) => {
  let p = null;
  
  try {
    let text = "";
    const { id } = req.body || {};
    const wantsCsv = 
      (req.query?.format === "csv") || 
      (req.headers["accept"] && String(req.headers["accept"]).includes("text/csv"));

    if (id) {
      const d = getDoc(id);
      if (!d) {
        return res.status(404).json({ error: "Document not found" });
      }
      text = d.text.slice(0, 15000);
      console.log(`\n📊 Extracting data from: ${d.filename}`);
    } else {
      if (!req.file) {
        return res.status(400).json({ error: "Upload PDF or provide ID" });
      }
      p = req.file.path;
      text = (await extractPDFText(p)).slice(0, 15000);
      console.log(`\n📊 Extracting data from uploaded PDF`);
    }

    const raw = await smartCall([
      {
        role: "system",
        content: "Extract ALL tabular data. Return STRICT JSON: {tables:[{title?:string, headers?:string[], rows:string[][]}], stats?:[{name:string, value:string}]}. No markdown.",
      },
      { role: "user", content: text },
    ], { max_tokens: 1500 });
    
    const data = safeJsonParse(raw, { tables: [], stats: [] });

    if (wantsCsv) {
      const csv = tablesJsonToCsv(data.tables || []);
      const fname = `elisa_tables_${Date.now()}.csv`;
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
      console.log("✅ CSV export complete\n");
      return res.send(csv);
    }

    console.log("✅ Data extraction complete\n");
    res.json({ ok: true, data });
    
  } catch (err) {
    console.error("❌ /data error:", err);
    res.status(500).json({ error: err.message });
  } finally {
    if (p && fs.existsSync(p)) fs.unlinkSync(p);
  }
});

// ======================================================================
// 5️⃣ ANALYTICS FOR CHARTS
// ======================================================================
router.get("/insights/:id", async (req, res) => {
  try {
    const doc = getDoc(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }

    console.log(`\n📈 Generating analytics for: ${doc.filename}`);

    const analyticRaw = await smartCall([
      {
        role: "system",
        content: "Analyze for visualization. Return STRICT JSON: {wordFrequencies:[{word:string, count:number}](top 10), sectionLengths:[{section:string, count:number}], sentimentBySection:[{section:string, positive:number, neutral:number, negative:number}], readability:{flesch:number, grade:number}}.",
      },
      { role: "user", content: doc.text.slice(0, 15000) },
    ], { max_tokens: 1500 });

    const analytics = safeJsonParse(analyticRaw, {
      wordFrequencies: [],
      sectionLengths: [],
      sentimentBySection: [],
      readability: { flesch: 0, grade: 0 },
    });

    console.log("✅ Analytics generated\n");
    res.json({ ok: true, analytics });
    
  } catch (err) {
    console.error("❌ /insights error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ======================================================================
// 6️⃣ HISTORY MANAGEMENT
// ======================================================================
router.get("/history", (req, res) => {
  try {
    const db = readDB();
    
    const items = db.pdfDocs
      .map((d) => ({
        id: d.id,
        filename: d.filename,
        date: d.date,
        docType: d.insights?.docType || "Unknown",
      }))
      .reverse();
    
    console.log(`📚 Retrieved ${items.length} documents`);
    res.json({ ok: true, items });
  } catch (err) {
    console.error("❌ /history error:", err);
    res.status(500).json({ error: "Failed to retrieve history" });
  }
});

router.get("/history/:id", (req, res) => {
  try {
    const doc = getDoc(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }
    
    res.json({
      ok: true,
      id: doc.id,
      filename: doc.filename,
      date: doc.date,
      summary: doc.summary,
      tone: doc.tone,
      emotion: doc.emotion,
      insights: doc.insights,
      sections: doc.sections,
    });
  } catch (err) {
    console.error("❌ /history/:id error:", err);
    res.status(500).json({ error: "Failed to retrieve document" });
  }
});

// ======================================================================
// 7️⃣ EXPORT SUMMARY
// ======================================================================
router.get("/export/:id", (req, res) => {
  try {
    const doc = getDoc(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }

    const content = `ELISA PDF Summary Export
========================
Document: ${doc.filename}
Date: ${doc.date}

SUMMARY:
${doc.summary}

TONE: ${doc.tone}

EMOTION: ${doc.emotion?.emotion} (${doc.emotion?.confidence}% confidence)

INSIGHTS:
Type: ${doc.insights?.docType || "Unknown"}
Keywords: ${doc.insights?.keywords?.join(", ") || "None"}

RECOMMENDATIONS:
${doc.insights?.recommendations?.map((r, i) => `${i + 1}. ${r}`).join("\n") || "None"}

SECTION SUMMARIES:
${doc.sections?.map(s => `Page ${s.page}:\n${s.summary}\n`).join("\n") || "None"}
`;

    const fname = `elisa_summary_${doc.id}.txt`;
    res.setHeader("Content-Type", "text/plain");
    res.setHeader("Content-Disposition", `attachment; filename="${fname}"`);
    
    console.log(`📥 Exported: ${fname}`);
    res.send(content);
    
  } catch (err) {
    console.error("❌ /export error:", err);
    res.status(500).json({ error: "Export failed" });
  }
});

// ======================================================================
// 8️⃣ HEALTH CHECK & DIAGNOSTICS
// ======================================================================
router.get("/health", (_, res) => {
  const hasElevenLabs = ELEVENLABS_API_KEY && ELEVENLABS_API_KEY !== "YOUR_ELEVENLABS_KEY_HERE";
  const hasGrok = XAI_API_KEY && XAI_API_KEY !== "your_new_grok_api_key_here";
  
  res.json({
    ok: true,
    status: "operational",
    strategy: "Triple-Model Fallback (GPT-4o Mini → DeepSeek → Grok)",
    models: { 
      primary: MODEL_GPT4_MINI,
      secondary: MODEL_DEEPSEEK,
      fallback: MODEL_GROK
    },
    apiKeys: {
      openrouter: OPENROUTER_KEY ? "✅ Configured" : "❌ Missing",
      grok: hasGrok ? "✅ Configured" : "⚠️ Not configured",
      elevenlabs: hasElevenLabs ? "✅ Configured" : "⚠️ Text-only mode",
    },
    timestamp: new Date().toISOString(),
  });
});

router.get("/test-api", async (req, res) => {
  try {
    console.log("\n🔍 Testing API connections...");
    
    const testResponse = await fetch("https://openrouter.ai/api/v1/models", {
      headers: { "Authorization": `Bearer ${OPENROUTER_KEY}` }
    });
    
    const openRouterStatus = testResponse.ok ? "✅ Working" : "❌ Failed";
    
    let grokStatus = "⚠️ Not configured";
    if (XAI_API_KEY && XAI_API_KEY !== "your_new_grok_api_key_here") {
      try {
        const grokTest = await fetch("https://api.x.ai/v1/models", {
          headers: { "Authorization": `Bearer ${XAI_API_KEY}` }
        });
        grokStatus = grokTest.ok ? "✅ Working" : "❌ Failed";
      } catch (e) {
        grokStatus = "❌ Error";
      }
    }
    
    console.log("✅ API tests complete\n");
    res.json({ ok: true, openrouter: openRouterStatus, grok: grokStatus });
    
  } catch (err) {
    console.error("❌ API test error:", err);
    res.json({ ok: false, error: err.message });
  }
});

// Enhanced debug endpoint with file permissions
router.get("/debug-db", (req, res) => {
  try {
    const db = readDB();
    let fileStats = null;
    
    if (fs.existsSync(MEMORY_FILE)) {
      const stats = fs.statSync(MEMORY_FILE);
      fileStats = {
        size: stats.size,
        modified: stats.mtime,
        mode: stats.mode.toString(8), // File permissions in octal
      };
    }
    
    res.json({
      ok: true,
      memoryFile: MEMORY_FILE,
      fileExists: fs.existsSync(MEMORY_FILE),
      fileStats,
      documentsCount: db.pdfDocs?.length || 0,
      documentIds: db.pdfDocs?.map(d => ({ id: d.id, filename: d.filename })) || [],
      currentDir: __dirname,
      uploadDir: UPLOAD_DIR,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

export default router;

console.log("✅ ELISA PDF Intelligence routes initialized with hardened storage");
