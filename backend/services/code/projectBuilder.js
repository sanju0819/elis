// ======================================================================
// 🚀 Project Builder - Multi-file Project Generator (PRODUCTION READY)
// ======================================================================
// ✅ Auto-Retry (3 attempts)
// ✅ Automatic Model Fallback
// ✅ Connection error protection (ENOTFOUND, ECONNRESET, timeouts)
// ✅ Rate limit handling
// ✅ Comprehensive error recovery
// ======================================================================

import fetch from "node-fetch";

// ======================================================================
// 🔑 AI Configuration
// ======================================================================
const OPENROUTER_KEY = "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";

// Model fallback chain (primary → backup)
const MODELS = [
  "qwen/qwen-2.5-coder-32b-instruct:free",
  "qwen/qwen-2.5-7b-instruct:free",
  "google/gemini-flash-1.5-8b:free"
];

// ======================================================================
// 🤖 Robust AI Caller with Retry & Fallback
// ======================================================================
async function callAI(messages, maxTokens = 3000, retryCount = 0, modelIndex = 0) {
  const currentModel = MODELS[modelIndex];
  const maxRetries = 3;
  const maxModelFallbacks = MODELS.length;

  console.log(`🤖 [Attempt ${retryCount + 1}/${maxRetries}] Calling ${currentModel}...`);

  try {
    // Abort controller with 45s timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 45000);

    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${OPENROUTER_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "http://localhost:5000",
        "X-Title": "Code With Shani - Project Builder"
      },
      body: JSON.stringify({
        model: currentModel,
        messages,
        temperature: 0.4,
        max_tokens: maxTokens
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    // Handle HTTP errors
    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      const errorMsg = `HTTP ${response.status}: ${errorText.slice(0, 200)}`;

      // Rate limit (429) - wait and retry
      if (response.status === 429) {
        console.warn(`⏳ Rate limited. Waiting 5s...`);
        await sleep(5000);
        throw new Error("RATE_LIMIT");
      }

      // Server errors (500-599) - retry
      if (response.status >= 500) {
        throw new Error(`SERVER_ERROR: ${errorMsg}`);
      }

      // Client errors (400-499) - don't retry
      throw new Error(`CLIENT_ERROR: ${errorMsg}`);
    }

    // Parse response
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw new Error("EMPTY_RESPONSE");
    }

    console.log(`✅ AI response received (${content.length} chars)`);
    return content;

  } catch (error) {
    console.error(`❌ Error: ${error.message}`);

    // Handle abort/timeout
    if (error.name === 'AbortError') {
      console.warn(`⏱️ Request timeout after 45s`);
      error.message = "TIMEOUT";
    }

    // Handle network errors
    if (error.code === 'ENOTFOUND' || error.code === 'ECONNRESET' || error.code === 'ETIMEDOUT') {
      console.warn(`🌐 Network error: ${error.code}`);
      error.message = "NETWORK_ERROR";
    }

    // Retry logic
    const shouldRetry = 
      retryCount < maxRetries - 1 && 
      (error.message.includes("TIMEOUT") || 
       error.message.includes("NETWORK_ERROR") || 
       error.message.includes("RATE_LIMIT") ||
       error.message.includes("SERVER_ERROR") ||
       error.message.includes("EMPTY_RESPONSE") ||
       error.message === "fetch failed");

    if (shouldRetry) {
      const waitTime = Math.min(2000 * Math.pow(2, retryCount), 10000); // Exponential backoff
      console.log(`🔄 Retrying in ${waitTime}ms...`);
      await sleep(waitTime);
      return callAI(messages, maxTokens, retryCount + 1, modelIndex);
    }

    // Model fallback
    if (modelIndex < maxModelFallbacks - 1) {
      console.log(`🔀 Switching to fallback model...`);
      await sleep(1000);
      return callAI(messages, maxTokens, 0, modelIndex + 1);
    }

    // All retries exhausted
    throw new Error(`AI call failed after ${maxRetries} retries and ${maxModelFallbacks} models: ${error.message}`);
  }
}

// ======================================================================
// 💤 Sleep Utility
// ======================================================================
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ======================================================================
// 🏗 Build Multi-file Project
// ======================================================================
export async function buildProject(description, projectType = "web", language = "javascript") {
  console.log(`\n🏗 [PROJECT] Building ${projectType} project: "${description.slice(0, 60)}..."`);

  const prompt = `Create a complete ${projectType} project in ${language} for: ${description}

Requirements:
- Generate ALL files needed (HTML, CSS, JS, etc.)
- Make it fully functional and ready to run
- Include proper structure and imports
- Add comments explaining key parts

Format your response EXACTLY like this for EACH file:

FILE: filename.ext
\`\`\`
code content here
\`\`\`

Generate at least 3 files for a complete project.`;

  const messages = [
    {
      role: "system",
      content: "You are an expert project scaffolder. Generate complete, working multi-file projects."
    },
    {
      role: "user",
      content: prompt
    }
  ];

  try {
    const response = await callAI(messages, 4000);

    // Parse files from response
    const files = parseProjectFiles(response);

    if (files.length === 0) {
      throw new Error("Failed to generate project files");
    }

    console.log(`✅ Project generated: ${files.length} files`);

    return {
      files,
      instructions: extractInstructions(response),
      projectType,
      language
    };
  } catch (error) {
    console.error(`❌ Project build failed: ${error.message}`);
    
    // Return fallback project instead of crashing
    return getFallbackProject(description, projectType);
  }
}

// ======================================================================
// 🛡️ Fallback Project (When AI fails)
// ======================================================================
function getFallbackProject(description, projectType) {
  console.warn("⚠️ Using fallback project template");

  return {
    files: [
      {
        filename: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${description}</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="container">
    <h1>🚀 ${description}</h1>
    <p>Your project is ready! Edit the files to customize.</p>
    <button id="actionBtn">Click Me</button>
  </div>
  <script src="script.js"></script>
</body>
</html>`
      },
      {
        filename: "style.css",
        content: `* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  color: white;
}

.container {
  text-align: center;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  padding: 50px;
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
}

h1 {
  margin-bottom: 20px;
  font-size: 2.5em;
}

p {
  margin-bottom: 30px;
  font-size: 1.2em;
  opacity: 0.9;
}

button {
  background: white;
  color: #667eea;
  border: none;
  padding: 15px 40px;
  font-size: 1.1em;
  border-radius: 50px;
  cursor: pointer;
  transition: transform 0.2s;
}

button:hover {
  transform: scale(1.05);
}`
      },
      {
        filename: "script.js",
        content: `// Project: ${description}

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('actionBtn');
  
  btn.addEventListener('click', () => {
    alert('🎉 Button clicked! Project is working!');
    console.log('Project initialized successfully');
  });
  
  console.log('✅ Project loaded');
});`
      }
    ],
    instructions: "1. Open index.html in browser\n2. Edit files to customize\n3. Use Live Server for best experience",
    projectType,
    language: "javascript"
  };
}

// ======================================================================
// 🖼 Generate Live Preview HTML
// ======================================================================
export async function previewProject(project) {
  console.log(`\n🖼 [PREVIEW] Creating live preview...`);

  const { files, projectType } = project;

  // Find HTML, CSS, JS files
  const htmlFile = files.find(f => f.filename.endsWith('.html'));
  const cssFiles = files.filter(f => f.filename.endsWith('.css'));
  const jsFiles = files.filter(f => f.filename.endsWith('.js'));

  let previewHtml;

  if (htmlFile) {
    previewHtml = generateWebPreview(htmlFile, cssFiles, jsFiles);
  } else if (jsFiles.length > 0) {
    previewHtml = generateJSPreview(jsFiles);
  } else {
    previewHtml = generateCodePreview(files);
  }

  console.log(`✅ Preview generated`);

  return {
    html: previewHtml,
    type: projectType
  };
}

// ======================================================================
// 🌐 Generate Web Preview (HTML + CSS + JS)
// ======================================================================
function generateWebPreview(htmlFile, cssFiles, jsFiles) {
  let html = htmlFile.content;

  // Inject CSS
  if (cssFiles.length > 0) {
    const cssContent = cssFiles.map(f => f.content).join('\n\n');

    if (html.includes('</head>')) {
      html = html.replace('</head>', `<style>\n${cssContent}\n</style>\n</head>`);
    } else {
      html = `<style>\n${cssContent}\n</style>\n${html}`;
    }
  }

  // Inject JavaScript
  if (jsFiles.length > 0) {
    const jsContent = jsFiles.map(f => f.content).join('\n\n');

    if (html.includes('</body>')) {
      html = html.replace('</body>', `<script>\n${jsContent}\n</script>\n</body>`);
    } else {
      html = `${html}\n<script>\n${jsContent}\n</script>`;
    }
  }

  // Ensure proper HTML structure
  if (!html.includes('<!DOCTYPE')) {
    html = `<!DOCTYPE html>\n${html}`;
  }

  return html;
}

// ======================================================================
// 🟨 Generate JS-only Preview
// ======================================================================
function generateJSPreview(jsFiles) {
  const jsContent = jsFiles.map(f => f.content).join('\n\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>JavaScript Project</title>
  <style>
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 40px;
      margin: 0;
      min-height: 100vh;
    }
    #output {
      background: rgba(255,255,255,0.1);
      backdrop-filter: blur(10px);
      border-radius: 15px;
      padding: 30px;
      border: 2px solid rgba(255,255,255,0.3);
      box-shadow: 0 8px 32px rgba(0,0,0,0.3);
      white-space: pre-wrap;
      font-family: 'Courier New', monospace;
      max-width: 900px;
      margin: 0 auto;
    }
    h1 {
      text-align: center;
      margin-bottom: 30px;
      text-shadow: 2px 2px 4px rgba(0,0,0,0.3);
    }
  </style>
</head>
<body>
  <h1>🚀 JavaScript Output</h1>
  <div id="output"></div>
  <script>
    const output = document.getElementById('output');
    const originalLog = console.log;
    
    console.log = (...args) => {
      output.textContent += args.map(a => 
        typeof a === 'object' ? JSON.stringify(a, null, 2) : String(a)
      ).join(' ') + '\\n';
      originalLog(...args);
    };
    
    try {
      ${jsContent}
    } catch (e) {
      output.textContent += '\\n❌ Error: ' + e.message;
      console.error(e);
    }
  </script>
</body>
</html>`;
}

// ======================================================================
// 📄 Generate Code-only Preview (Fallback)
// ======================================================================
function generateCodePreview(files) {
  const filesHtml = files.map(f => `
    <div class="file-block">
      <h3>📄 ${escapeHtml(f.filename)}</h3>
      <pre><code>${escapeHtml(f.content)}</code></pre>
    </div>
  `).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Project Files</title>
  <style>
    body {
      font-family: 'Segoe UI', sans-serif;
      background: #1e1e2e;
      color: #cdd6f4;
      padding: 20px;
      margin: 0;
    }
    h1 {
      text-align: center;
      color: #89b4fa;
      margin-bottom: 30px;
    }
    .file-block {
      background: #313244;
      border-radius: 10px;
      padding: 20px;
      margin-bottom: 20px;
      border: 1px solid #45475a;
    }
    .file-block h3 {
      color: #f5c2e7;
      margin-top: 0;
    }
    pre {
      background: #181825;
      border-radius: 8px;
      padding: 15px;
      overflow-x: auto;
    }
    code {
      font-family: 'Courier New', monospace;
      font-size: 14px;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <h1>📦 Project Files</h1>
  ${filesHtml}
</body>
</html>`;
}

// ======================================================================
// 🛠 Helper Functions
// ======================================================================
function parseProjectFiles(text) {
  const files = [];
  const filePattern = /FILE:\s*([^\n]+)\n```[\w]*\n([\s\S]*?)```/g;
  let match;

  while ((match = filePattern.exec(text)) !== null) {
    files.push({
      filename: match[1].trim(),
      content: match[2].trim()
    });
  }

  // Fallback: Try to extract code blocks without FILE: markers
  if (files.length === 0) {
    const codeBlocks = text.match(/```[\w]*\n([\s\S]*?)```/g) || [];

    codeBlocks.forEach((block, idx) => {
      const content = block.replace(/```[\w]*\n|```$/g, '').trim();

      // Try to guess filename from content
      let filename = `file${idx + 1}.txt`;

      if (content.includes('<!DOCTYPE') || content.includes('<html')) {
        filename = 'index.html';
      } else if (content.includes('function') || content.includes('const') || content.includes('let')) {
        filename = 'script.js';
      } else if (content.includes('{') && content.includes(':') && content.includes(';')) {
        filename = 'style.css';
      }

      files.push({ filename, content });
    });
  }

  return files;
}

function extractInstructions(text) {
  const lines = text.split('\n');
  const instructions = [];
  let capturing = false;

  for (const line of lines) {
    if (/setup|install|run|usage|getting started|how to/i.test(line)) {
      capturing = true;
    }

    if (capturing && line.trim().length > 5) {
      instructions.push(line.trim());

      if (instructions.length >= 8) break;
    }
  }

  return instructions.length > 0
    ? instructions.join('\n')
    : "1. Open index.html in a browser\n2. All files should be in the same directory\n3. For best results, use a local server (e.g., Live Server extension)";
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ======================================================================
// 🎯 Export Functions
// ======================================================================
export { callAI };