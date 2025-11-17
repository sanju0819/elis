// ======================================================================
// ⚡ Compiler Engine - Execute Code Safely
// Supports: Python, JavaScript, C++, Java, Go, PHP, Ruby
// Uses: Local execution + Online compiler APIs
// ======================================================================

import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";
import { VM } from "vm2";
import fetch from "node-fetch";

const execAsync = promisify(exec);

// ======================================================================
// 📁 Temporary Files Directory
// ======================================================================
const TEMP_DIR = path.resolve("./temp_code");
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

// ======================================================================
// 🔧 Online Compiler API (Rextester - Free)
// ======================================================================
const REXTESTER_API = "https://rextester.com/rundotnet/api";

const LANGUAGE_IDS = {
  python: 24,  // Python 3
  java: 4,     // Java
  cpp: 27,     // C++ (gcc)
  c: 6,        // C (gcc)
  csharp: 1,   // C#
  php: 3,      // PHP
  ruby: 16,    // Ruby
  go: 20,      // Go
  swift: 37,   // Swift
  kotlin: 43   // Kotlin
};

async function compileOnline(code, language, input = "") {
  const langId = LANGUAGE_IDS[language.toLowerCase()];
  
  if (!langId) {
    throw new Error(`Online compilation not supported for ${language}`);
  }
  
  console.log(`☁️ Compiling ${language} online (Rextester)...`);
  
  try {
    const response = await fetch(REXTESTER_API, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        LanguageChoice: langId,
        Program: code,
        Input: input,
        CompilerArgs: ""
      })
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    return {
      success: !data.Errors && !data.Warnings,
      output: (data.Result || "").trim(),
      error: (data.Errors || data.Warnings || "").trim()
    };
    
  } catch (err) {
    console.error("❌ Online compilation failed:", err.message);
    throw new Error(`Online compiler error: ${err.message}`);
  }
}

// ======================================================================
// 🐍 Python Execution (Local)
// ======================================================================
async function executePython(code, input = "") {
  const timestamp = Date.now();
  const filePath = path.join(TEMP_DIR, `code_${timestamp}.py`);
  const inputPath = input ? path.join(TEMP_DIR, `input_${timestamp}.txt`) : null;
  
  try {
    fs.writeFileSync(filePath, code);
    
    if (input) {
      fs.writeFileSync(inputPath, input);
    }
    
    const command = inputPath 
      ? `python "${filePath}" < "${inputPath}"`
      : `python "${filePath}"`;
    
    const { stdout, stderr } = await execAsync(command, {
      timeout: 10000,
      maxBuffer: 1024 * 1024
    });
    
    // Cleanup
    fs.unlinkSync(filePath);
    if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
    
    return {
      success: !stderr || stderr.trim() === "",
      output: (stdout || "").trim(),
      error: (stderr || "").trim()
    };
    
  } catch (err) {
    // Cleanup on error
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    if (inputPath && fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
    
    return {
      success: false,
      output: "",
      error: err.message || err.stderr || "Execution failed"
    };
  }
}

// ======================================================================
// 🟨 JavaScript Execution (VM2 Sandbox)
// ======================================================================
function executeJavaScript(code, input = "") {
  try {
    const vm = new VM({
      timeout: 5000,
      sandbox: {
        console: {
          log: (...args) => {
            output.push(args.map(a => String(a)).join(' '));
          }
        },
        input: input || ""
      }
    });
    
    const output = [];
    
    // Wrap code to capture output
    const wrappedCode = `
      const __output__ = [];
      const __originalLog__ = console.log;
      console.log = (...args) => {
        __output__.push(args.map(a => String(a)).join(' '));
      };
      
      try {
        ${code}
      } catch (e) {
        __output__.push('Error: ' + e.message);
      }
      
      __output__.join('\\n');
    `;
    
    const result = vm.run(wrappedCode);
    
    return {
      success: true,
      output: result || "",
      error: ""
    };
    
  } catch (err) {
    return {
      success: false,
      output: "",
      error: err.message
    };
  }
}

// ======================================================================
// 🚀 Go Execution (Local)
// ======================================================================
async function executeGo(code, input = "") {
  const timestamp = Date.now();
  const filePath = path.join(TEMP_DIR, `code_${timestamp}.go`);
  
  try {
    fs.writeFileSync(filePath, code);
    
    const { stdout, stderr } = await execAsync(`go run "${filePath}"`, {
      timeout: 10000,
      maxBuffer: 1024 * 1024
    });
    
    fs.unlinkSync(filePath);
    
    return {
      success: !stderr,
      output: (stdout || "").trim(),
      error: (stderr || "").trim()
    };
    
  } catch (err) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    
    return {
      success: false,
      output: "",
      error: err.message || "Go execution failed"
    };
  }
}

// ======================================================================
// 🌐 HTML/CSS/JS Preview (Returns HTML)
// ======================================================================
function executeWeb(code, language) {
  if (language === "html") {
    return {
      success: true,
      output: code,
      error: "",
      isHTML: true
    };
  }
  
  if (language === "css") {
    return {
      success: true,
      output: `<style>${code}</style>`,
      error: "",
      isHTML: true
    };
  }
  
  // For plain JavaScript, wrap in HTML
  if (language === "javascript") {
    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>JS Output</title>
  <style>
    body { font-family: monospace; padding: 20px; }
    #output { white-space: pre-wrap; }
  </style>
</head>
<body>
  <div id="output"></div>
  <script>
    const output = document.getElementById('output');
    const originalLog = console.log;
    console.log = (...args) => {
      output.textContent += args.join(' ') + '\\n';
      originalLog(...args);
    };
    
    try {
      ${code}
    } catch (e) {
      output.textContent += 'Error: ' + e.message;
    }
  </script>
</body>
</html>`;
    
    return {
      success: true,
      output: html,
      error: "",
      isHTML: true
    };
  }
  
  return {
    success: false,
    output: "",
    error: "Unsupported web language"
  };
}

// ======================================================================
// 🎯 Main: Compile Code
// ======================================================================
export async function compileCode(code, language, input = "") {
  const startTime = Date.now();
  const lang = language.toLowerCase();
  
  console.log(`\n⚡ [COMPILE] Compiling ${language}...`);
  
  let result;
  
  try {
    // Local execution for supported languages
    if (lang === "python") {
      result = await executePython(code, input);
    } 
    else if (lang === "javascript" || lang === "js") {
      result = executeJavaScript(code, input);
    }
    else if (lang === "go") {
      result = await executeGo(code, input);
    }
    else if (["html", "css"].includes(lang)) {
      result = executeWeb(code, lang);
    }
    // Online compilation for others
    else if (["java", "cpp", "c", "php", "ruby", "kotlin", "swift", "csharp"].includes(lang)) {
      result = await compileOnline(code, lang, input);
    }
    else {
      throw new Error(`Language ${language} not supported. Supported: Python, JavaScript, Java, C++, C, Go, PHP, Ruby, HTML, CSS`);
    }
    
    const executionTime = Date.now() - startTime;
    
    console.log(`✅ Compilation ${result.success ? 'successful' : 'failed'} (${executionTime}ms)`);
    
    return {
      ...result,
      executionTime: `${executionTime}ms`
    };
    
  } catch (err) {
    console.error("❌ Compilation error:", err.message);
    
    return {
      success: false,
      output: "",
      error: err.message,
      executionTime: `${Date.now() - startTime}ms`
    };
  }
}

// ======================================================================
// ⚡ Execute Code (Alias for compileCode)
// ======================================================================
export async function executeCode(code, language, input = "") {
  return compileCode(code, language, input);
}