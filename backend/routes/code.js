// ======================================================================
// 💻 CODE WITH SHANI - Main Router
// Complete coding assistant with AI, compilation, OCR, and live preview
// ======================================================================

import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// Import service modules
import { generateCode, explainCode, fixCode, convertCode, debugCode, generateBoilerplate } from "../services/code/aiEngine.js";
import { extractCodeFromImage, extractCodeFromPDF } from "../services/code/ocrEngine.js";
import { compileCode, executeCode } from "../services/code/compilerEngine.js";
import { buildProject, previewProject } from "../services/code/projectBuilder.js";

const router = express.Router();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ======================================================================
// 📁 File Upload Configuration
// ======================================================================
const UPLOAD_DIR = path.resolve("./uploads/code");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/jpg", "application/pdf"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only images (JPG, PNG) and PDFs allowed"));
    }
  },
});

// ======================================================================
// 🎯 ROUTE 1: Generate Code
// POST /api/code/generate
// ======================================================================
router.post("/generate", async (req, res) => {
  try {
    const { prompt, language = "python" } = req.body;
    
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: "Prompt is required" 
      });
    }

    console.log(`\n💻 [CODE] Generating ${language} code: "${prompt.slice(0, 60)}..."`);
    
    const result = await generateCode(prompt, language);
    
    console.log(`✅ Code generated successfully (${result.code.length} chars)`);
    
    res.json({
      success: true,
      code: result.code,
      explanation: result.explanation,
      language: result.language,
      executionOutput: result.executionOutput || null
    });
    
  } catch (err) {
    console.error("❌ /generate error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🔍 ROUTE 2: Explain Code
// POST /api/code/explain
// ======================================================================
router.post("/explain", async (req, res) => {
  try {
    const { code, language = "auto" } = req.body;
    
    if (!code || !code.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: "Code is required" 
      });
    }

    console.log(`\n🔍 [CODE] Explaining ${language} code...`);
    
    const result = await explainCode(code, language);
    
    console.log(`✅ Explanation generated`);
    
    res.json({
      success: true,
      explanation: result.explanation,
      lineByLine: result.lineByLine,
      complexity: result.complexity,
      detectedLanguage: result.detectedLanguage
    });
    
  } catch (err) {
    console.error("❌ /explain error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🔧 ROUTE 3: Fix Code
// POST /api/code/fix
// ======================================================================
router.post("/fix", async (req, res) => {
  try {
    const { code, language = "auto", error } = req.body;
    
    if (!code || !code.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: "Code is required" 
      });
    }

    console.log(`\n🔧 [CODE] Fixing ${language} code...`);
    
    const result = await fixCode(code, language, error);
    
    console.log(`✅ Code fixed successfully`);
    
    res.json({
      success: true,
      fixedCode: result.fixedCode,
      explanation: result.explanation,
      errorsFound: result.errorsFound,
      improvements: result.improvements
    });
    
  } catch (err) {
    console.error("❌ /fix error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🔄 ROUTE 4: Convert Code Language
// POST /api/code/convert
// ======================================================================
router.post("/convert", async (req, res) => {
  try {
    const { code, fromLanguage = "auto", toLanguage } = req.body;
    
    if (!code || !code.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: "Code is required" 
      });
    }
    
    if (!toLanguage) {
      return res.status(400).json({ 
        success: false, 
        error: "Target language is required" 
      });
    }

    console.log(`\n🔄 [CODE] Converting from ${fromLanguage} to ${toLanguage}...`);
    
    const result = await convertCode(code, fromLanguage, toLanguage);
    
    console.log(`✅ Code converted successfully`);
    
    res.json({
      success: true,
      convertedCode: result.convertedCode,
      explanation: result.explanation,
      differences: result.differences
    });
    
  } catch (err) {
    console.error("❌ /convert error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🐛 ROUTE 5: Debug Code
// POST /api/code/debug
// ======================================================================
router.post("/debug", async (req, res) => {
  try {
    const { code, language = "auto", issue } = req.body;
    
    if (!code || !code.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: "Code is required" 
      });
    }

    console.log(`\n🐛 [CODE] Debugging ${language} code...`);
    
    const result = await debugCode(code, language, issue);
    
    console.log(`✅ Debug analysis complete`);
    
    res.json({
      success: true,
      issues: result.issues,
      suggestions: result.suggestions,
      fixedCode: result.fixedCode
    });
    
  } catch (err) {
    console.error("❌ /debug error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 📋 ROUTE 6: Generate Boilerplate
// POST /api/code/boilerplate
// ======================================================================
router.post("/boilerplate", async (req, res) => {
  try {
    const { projectType, language = "javascript", features = [] } = req.body;
    
    if (!projectType) {
      return res.status(400).json({ 
        success: false, 
        error: "Project type is required" 
      });
    }

    console.log(`\n📋 [CODE] Generating ${projectType} boilerplate in ${language}...`);
    
    const result = await generateBoilerplate(projectType, language, features);
    
    console.log(`✅ Boilerplate generated`);
    
    res.json({
      success: true,
      files: result.files,
      structure: result.structure,
      instructions: result.instructions
    });
    
  } catch (err) {
    console.error("❌ /boilerplate error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 📸 ROUTE 7: OCR - Extract Code from Image/PDF
// POST /api/code/ocr
// ======================================================================
router.post("/ocr", upload.single("file"), async (req, res) => {
  let filePath = null;
  
  try {
    if (!req.file) {
      return res.status(400).json({ 
        success: false, 
        error: "No file uploaded" 
      });
    }

    filePath = req.file.path;
    const fileType = req.file.mimetype;

    console.log(`\n📸 [OCR] Processing: ${req.file.originalname}`);
    
    let result;
    
    if (fileType === "application/pdf") {
      result = await extractCodeFromPDF(filePath);
    } else {
      result = await extractCodeFromImage(filePath);
    }
    
    // Auto-fix if code is incomplete
    if (result.extractedCode && result.isIncomplete) {
      console.log("🔧 Auto-fixing incomplete code...");
      const fixResult = await fixCode(result.extractedCode, result.language);
      result.fixedCode = fixResult.fixedCode;
      result.fixExplanation = fixResult.explanation;
    }
    
    // Cleanup
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    console.log(`✅ OCR complete - ${result.language} code extracted`);
    
    res.json({
      success: true,
      extractedCode: result.extractedCode,
      fixedCode: result.fixedCode || null,
      language: result.language,
      confidence: result.confidence,
      isHandwritten: result.isHandwritten,
      fixExplanation: result.fixExplanation || null
    });
    
  } catch (err) {
    console.error("❌ /ocr error:", err);
    
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// ⚡ ROUTE 8: Compile Code
// POST /api/code/compile
// ======================================================================
router.post("/compile", async (req, res) => {
  try {
    const { code, language, input = "" } = req.body;
    
    if (!code || !code.trim()) {
      return res.status(400).json({ 
        success: false, 
        error: "Code is required" 
      });
    }
    
    if (!language) {
      return res.status(400).json({ 
        success: false, 
        error: "Language is required" 
      });
    }

    console.log(`\n⚡ [COMPILE] Compiling ${language} code...`);
    
    const result = await compileCode(code, language, input);
    
    console.log(`✅ Compilation ${result.success ? 'successful' : 'failed'}`);
    
    res.json({
      success: result.success,
      output: result.output,
      error: result.error || null,
      executionTime: result.executionTime
    });
    
  } catch (err) {
    console.error("❌ /compile error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🚀 ROUTE 9: Build & Preview Project
// POST /api/code/preview
// ======================================================================
router.post("/preview", async (req, res) => {
  try {
    const { projectType, description, language = "javascript" } = req.body;
    
    if (!description) {
      return res.status(400).json({ 
        success: false, 
        error: "Project description is required" 
      });
    }

    console.log(`\n🚀 [PREVIEW] Building ${projectType || 'web'} project: "${description.slice(0, 60)}..."`);
    
    // Build project files
    const project = await buildProject(description, projectType, language);
    
    // Generate preview HTML
    const preview = await previewProject(project);
    
    console.log(`✅ Project built with ${project.files.length} files`);
    
    res.json({
      success: true,
      files: project.files,
      previewHtml: preview.html,
      instructions: project.instructions
    });
    
  } catch (err) {
    console.error("❌ /preview error:", err);
    res.status(500).json({ 
      success: false, 
      error: err.message 
    });
  }
});

// ======================================================================
// 🏥 Health Check
// ======================================================================
router.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "Code With Shani",
    timestamp: new Date().toISOString(),
    features: {
      codeGeneration: true,
      codeExplanation: true,
      codeFix: true,
      languageConversion: true,
      debugging: true,
      boilerplateGeneration: true,
      ocrExtraction: true,
      compilation: true,
      livePreview: true
    },
    supportedLanguages: [
      "python", "javascript", "java", "cpp", "c", "go", 
      "rust", "typescript", "php", "ruby", "swift", "kotlin"
    ]
  });
});

export default router;