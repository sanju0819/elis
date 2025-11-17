import React, { useState, useEffect, useRef, useCallback } from "react";
import "./ImageAnalyzer.css";

export default function ImageAnalyzer() {
  // State Management
  const [preview, setPreview] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [history, setHistory] = useState([]);
  const [selectedImageId, setSelectedImageId] = useState(null);
  const [status, setStatus] = useState("Ready to analyze images");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Feature States
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [codeOutput, setCodeOutput] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState("all");
  const [showExportMenu, setShowExportMenu] = useState(false);
  
  // New Code Analysis State
  const [analyzingCode, setAnalyzingCode] = useState(false);
  const [showCodeSection, setShowCodeSection] = useState(false);
  
  const fileInputRef = useRef(null);
  const API = "http://localhost:5000/api/image";

  // ======================================================================
  // Load History on Mount
  // ======================================================================
  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const res = await fetch(`${API}/history`);
      const data = await res.json();
      if (data.success) setHistory(data.images);
    } catch (err) {
      console.error("Failed to load history:", err);
    }
  };

  // ======================================================================
  // 1️⃣ Upload & Analyze Image - Wrapped with useCallback
  // ======================================================================
  const handleUpload = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Validate file
    if (file.size > 20 * 1024 * 1024) {
      setError("File too large. Maximum size is 20MB.");
      return;
    }
    
    // Reset states
    setLoading(true);
    setStatus("Uploading and analyzing image...");
    setError("");
    setPreview(URL.createObjectURL(file));
    setAnalysis(null);
    setAnswer("");
    setCodeOutput(null);
    setQuestion("");
    setShowCodeSection(false);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(`${API}/upload`, { 
        method: "POST", 
        body: formData 
      });
      
      const result = await res.json();
      
      if (result.success) {
        setAnalysis(result.data);
        setSelectedImageId(result.data.id);
        setStatus("✅ Image analyzed successfully");
        
        // Auto-show code section if code detected
        if (result.data.hasCode) {
          setShowCodeSection(true);
        }
        
        loadHistory();
      } else {
        setError(result.error || "Analysis failed");
        setStatus("❌ Analysis failed");
      }
    } catch (err) {
      setError(`Upload error: ${err.message}`);
      setStatus("❌ Upload error");
    } finally {
      setLoading(false);
    }
  }, [API]);

  // ======================================================================
  // 2️⃣ Drag & Drop Support
  // ======================================================================
  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const files = e.dataTransfer.files;
    if (files && files[0]) {
      const file = files[0];
      if (file.type.startsWith('image/')) {
        // Trigger upload with dropped file
        const fakeEvent = { target: { files: [file] } };
        handleUpload(fakeEvent);
      } else {
        setError("Please drop an image file");
      }
    }
  };

  // ======================================================================
  // 3️⃣ Paste Image from Clipboard - Now with handleUpload dependency
  // ======================================================================
  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      
      for (let item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const fakeEvent = { target: { files: [file] } };
            handleUpload(fakeEvent);
          }
        }
      }
    };
    
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handleUpload]);

  // ======================================================================
  // 4️⃣ NEW: Trigger Code Analysis
  // ======================================================================
  const handleAnalyzeCode = async () => {
    if (!selectedImageId) {
      setError("No image selected");
      return;
    }
    
    setAnalyzingCode(true);
    setStatus("🔍 Analyzing code in image...");
    setError("");
    setCodeOutput(null);

    try {
      // Re-upload to trigger code analysis if not already done
      const res = await fetch(`${API}/analyze-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId: selectedImageId }),
      });
      
      const result = await res.json();
      
      if (result.success) {
        // Update analysis with code data
        setAnalysis(prev => ({
          ...prev,
          hasCode: result.data.hasCode,
          codeLanguage: result.data.codeLanguage,
          extractedCode: result.data.extractedCode,
          fixedCode: result.data.fixedCode,
          codeErrors: result.data.codeErrors,
          codeExplanation: result.data.codeExplanation,
          codeImprovements: result.data.codeImprovements
        }));
        
        setShowCodeSection(true);
        setStatus(result.data.hasCode 
          ? `✅ Code detected: ${result.data.codeLanguage}` 
          : "ℹ️ No code found in image"
        );
        
        // Reload history to update
        loadHistory();
      } else {
        setError(result.error || "Code analysis failed");
        setStatus("❌ Code analysis failed");
      }
    } catch (err) {
      setError(`Analysis error: ${err.message}`);
      setStatus("❌ Analysis error");
    } finally {
      setAnalyzingCode(false);
    }
  };

  // ======================================================================
  // 5️⃣ Ask Question About Image
  // ======================================================================
  const handleAsk = async () => {
    if (!selectedImageId || !question.trim()) {
      setError("Please enter a question");
      return;
    }
    
    setLoading(true);
    setStatus("Processing your question...");
    setAnswer("");
    setError("");

    try {
      const res = await fetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId: selectedImageId, question }),
      });
      
      const result = await res.json();
      
      if (result.success) {
        setAnswer(result.answer);
        setStatus("✅ Answer ready");
      } else {
        setError(result.error || "Failed to get answer");
      }
    } catch (err) {
      setError(`Question error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ======================================================================
  // 6️⃣ Execute Code
  // ======================================================================
  const handleExecuteCode = async (useFixed = true) => {
    if (!selectedImageId) {
      setError("No image selected");
      return;
    }
    
    setLoading(true);
    setStatus(`Executing ${useFixed ? 'fixed' : 'original'} code...`);
    setError("");

    try {
      const res = await fetch(`${API}/execute-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId: selectedImageId, useFixed }),
      });
      
      const result = await res.json();
      
      if (result.success) {
        setCodeOutput({
          output: result.output,
          codeUsed: result.codeUsed
        });
        setStatus("✅ Code executed successfully");
      } else {
        setCodeOutput({
          output: result.output || result.error,
          codeUsed: useFixed ? 'fixed' : 'original',
          error: true
        });
        setStatus("❌ Execution failed");
      }
    } catch (err) {
      setError(`Execution error: ${err.message}`);
      setStatus("❌ Execution error");
    } finally {
      setLoading(false);
    }
  };

  // ======================================================================
  // 7️⃣ Export Functions
  // ======================================================================
  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("✅ Copied to clipboard");
      setTimeout(() => setStatus("Ready"), 2000);
    } catch (err) {
      setError("Failed to copy");
    }
  };

  const downloadAsFile = (content, filename) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatus("✅ File downloaded");
  };

  const handleExport = async (format, platform = null) => {
    if (!selectedImageId) {
      setError("No image selected");
      return;
    }
    
    setLoading(true);
    setStatus("Preparing export...");

    try {
      const res = await fetch(`${API}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageId: selectedImageId, format, platform }),
      });
      
      const result = await res.json();
      
      if (result.success) {
        const filename = `elisa_${format}_${Date.now()}.txt`;
        downloadAsFile(result.data, filename);
        setShowExportMenu(false);
      } else {
        setError(result.error || "Export failed");
      }
    } catch (err) {
      setError(`Export error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // ======================================================================
  // 8️⃣ Select from History
  // ======================================================================
  const selectFromHistory = (img) => {
    setAnalysis(img);
    setSelectedImageId(img.id);
    setPreview(null);
    setError("");
    setAnswer("");
    setCodeOutput(null);
    setQuestion("");
    setShowCodeSection(img.hasCode);
    setStatus("Loaded from history");
  };

  // ======================================================================
  // 9️⃣ Delete Image - Fixed confirm usage
  // ======================================================================
  const deleteImage = async (id) => {
    // eslint-disable-next-line no-restricted-globals
    if (!window.confirm("Delete this image analysis?")) return;
    
    try {
      const res = await fetch(`${API}/delete/${id}`, { method: "DELETE" });
      const result = await res.json();
      
      if (result.success) {
        if (selectedImageId === id) {
          setAnalysis(null);
          setSelectedImageId(null);
          setPreview(null);
          setShowCodeSection(false);
        }
        loadHistory();
        setStatus("✅ Image deleted");
      }
    } catch (err) {
      setError("Delete failed");
    }
  };

  // ======================================================================
  // UI RENDER
  // ======================================================================
  return (
    <div className="image-root">
      
      {/* ============================================================
          SIDEBAR - History
          ============================================================ */}
      <div className="image-history">
        <h2>📂 History</h2>
        {history.length === 0 ? (
          <div className="empty-state">No images yet<br/>Upload your first image!</div>
        ) : (
          <div className="image-history-list">
            {history.map((img) => (
              <div 
                key={img.id} 
                className={`image-history-item ${selectedImageId === img.id ? 'active' : ''}`}
                onClick={() => selectFromHistory(img)}
              >
                <div className="filename">{img.filename}</div>
                <span className="mood-tag">{img.mood}</span>
                {img.hasCode && <span className="code-badge">💻 Code</span>}
                <span className="date">
                  {new Date(img.uploadDate).toLocaleDateString()}
                </span>
                <button 
                  className="delete-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteImage(img.id);
                  }}
                >
                  🗑️
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ============================================================
          MAIN CONTENT
          ============================================================ */}
      <div className="image-main">
        <h1 className="title-glow">🖼️ ELISA Image Intelligence</h1>
        <p className="subtitle">
          Vision • OCR • Code Analysis • Social Media Export
        </p>

        {/* Upload Zone */}
        <div 
          className="upload-zone"
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input 
            ref={fileInputRef}
            type="file" 
            accept="image/*" 
            onChange={handleUpload}
            style={{ display: 'none' }}
          />
          <div className="upload-icon">📤</div>
          <div className="upload-text">
            Click, drag & drop, or paste (Ctrl+V) to upload
          </div>
          <div className="upload-hint">
            Supports: JPG, PNG, WEBP • Max 20MB
          </div>
        </div>

        {/* Preview */}
        {preview && (
          <div className="preview-container">
            <img src={preview} alt="preview" className="preview-img" />
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="error-msg">
            ❌ {error}
            <button onClick={() => setError("")}>×</button>
          </div>
        )}

        {/* Loading Indicator */}
        {loading && (
          <div className="loading-bar">
            <div className="loading-progress"></div>
          </div>
        )}

        {/* ============================================================
            ANALYSIS RESULTS
            ============================================================ */}
        {analysis && (
          <>
            {/* Main Analysis Card */}
            <div className="glass-card">
              <div className="card-head">
                <h3>📊 Analysis Results</h3>
                <div className="export-buttons">
                  <button 
                    className="chip-btn"
                    onClick={() => setShowExportMenu(!showExportMenu)}
                  >
                    📤 Export
                  </button>
                  
                  {showExportMenu && (
                    <div className="export-menu">
                      <button onClick={() => handleExport("description")}>
                        📝 Description Only
                      </button>
                      <button onClick={() => handleExport("full-analysis")}>
                        📄 Full Report
                      </button>
                      <button onClick={() => handleExport("social-caption")}>
                        📱 All Social Captions
                      </button>
                      {analysis.hasCode && (
                        <button onClick={() => handleExport("code-only")}>
                          💻 Code Only
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Description */}
              <div className="section">
                <h4>📖 Description</h4>
                <p className="description-text">{analysis.description}</p>
                <button 
                  className="chip-btn"
                  onClick={() => copyToClipboard(analysis.description)}
                >
                  📋 Copy
                </button>
              </div>

              {/* Quick Info Grid */}
              <div className="info-grid">
                <div className="info-item">
                  <strong>Scene</strong>
                  <span>{analysis.scene}</span>
                </div>
                <div className="info-item">
                  <strong>Mood</strong>
                  <span>{analysis.mood}</span>
                </div>
                <div className="info-item">
                  <strong>Colors</strong>
                  <span>{analysis.colors}</span>
                </div>
              </div>

              {/* Objects */}
              {analysis.objects && analysis.objects.length > 0 && (
                <div className="section">
                  <h4>🎯 Detected Objects</h4>
                  <div className="tags">
                    {analysis.objects.map((obj, i) => (
                      <span key={i} className="tag">{obj}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* OCR Text */}
              {analysis.ocrText && (
                <div className="section">
                  <h4>📝 Extracted Text (OCR)</h4>
                  <pre className="ocr-text">{analysis.ocrText}</pre>
                  <button 
                    className="chip-btn"
                    onClick={() => copyToClipboard(analysis.ocrText)}
                  >
                    📋 Copy Text
                  </button>
                </div>
              )}
            </div>

            {/* NEW: Code Analysis Trigger Card */}
            <div className="glass-card code-trigger-card">
              <div className="card-head">
                <h3>💻 Code with ELISA</h3>
                {analysis.hasCode && (
                  <span className="status-badge success">✓ Code Detected</span>
                )}
              </div>
              
              <div className="section">
                <p className="feature-description">
                  ELISA can extract, analyze, fix, and execute code from your images. 
                  Works with handwritten notes, screenshots, and printed code.
                </p>
                
                <div className="feature-list">
                  <div className="feature-item">
                    <span className="feature-icon">🔍</span>
                    <span>OCR Code Extraction</span>
                  </div>
                  <div className="feature-item">
                    <span className="feature-icon">🔧</span>
                    <span>Auto-Fix Syntax Errors</span>
                  </div>
                  <div className="feature-item">
                    <span className="feature-icon">⚡</span>
                    <span>Instant Code Execution</span>
                  </div>
                  <div className="feature-item">
                    <span className="feature-icon">📚</span>
                    <span>Smart Code Explanation</span>
                  </div>
                </div>

                <button 
                  className="btn analyze-code-btn"
                  onClick={handleAnalyzeCode}
                  disabled={analyzingCode || loading}
                >
                  {analyzingCode ? (
                    <>⏳ Analyzing Code...</>
                  ) : analysis.hasCode ? (
                    <>🔄 Re-analyze Code</>
                  ) : (
                    <>🔍 Analyze Code in Image</>
                  )}
                </button>

                {analysis.hasCode && !showCodeSection && (
                  <button 
                    className="btn secondary"
                    onClick={() => setShowCodeSection(true)}
                    style={{ marginTop: '10px' }}
                  >
                    📂 Show Code Analysis
                  </button>
                )}
              </div>
            </div>

            {/* Social Media Captions */}
            <div className="glass-card">
              <div className="card-head">
                <h3>📱 Social Media Captions</h3>
                <select 
                  value={selectedPlatform}
                  onChange={(e) => setSelectedPlatform(e.target.value)}
                  className="platform-select"
                >
                  <option value="all">All Platforms</option>
                  <option value="instagram">📸 Instagram</option>
                  <option value="linkedin">💼 LinkedIn</option>
                  <option value="twitter">🐦 Twitter</option>
                  <option value="facebook">📘 Facebook</option>
                </select>
              </div>

              {selectedPlatform === "all" ? (
                <>
                  <div className="caption-block">
                    <h4>📸 Instagram</h4>
                    <p>{analysis.captions.instagram}</p>
                    <button 
                      className="chip-btn"
                      onClick={() => copyToClipboard(analysis.captions.instagram)}
                    >
                      📋 Copy
                    </button>
                  </div>
                  
                  <div className="caption-block">
                    <h4>💼 LinkedIn</h4>
                    <p>{analysis.captions.linkedin}</p>
                    <button 
                      className="chip-btn"
                      onClick={() => copyToClipboard(analysis.captions.linkedin)}
                    >
                      📋 Copy
                    </button>
                  </div>
                  
                  <div className="caption-block">
                    <h4>🐦 Twitter</h4>
                    <p>{analysis.captions.twitter}</p>
                    <button 
                      className="chip-btn"
                      onClick={() => copyToClipboard(analysis.captions.twitter)}
                    >
                      📋 Copy
                    </button>
                  </div>
                  
                  <div className="caption-block">
                    <h4>📘 Facebook</h4>
                    <p>{analysis.captions.facebook}</p>
                    <button 
                      className="chip-btn"
                      onClick={() => copyToClipboard(analysis.captions.facebook)}
                    >
                      📋 Copy
                    </button>
                  </div>
                </>
              ) : (
                <div className="caption-block">
                  <p>{analysis.captions[selectedPlatform]}</p>
                  <button 
                    className="chip-btn"
                    onClick={() => copyToClipboard(analysis.captions[selectedPlatform])}
                  >
                    📋 Copy Caption
                  </button>
                </div>
              )}
            </div>

            {/* Q&A Card */}
            <div className="glass-card">
              <h3>💬 Ask Questions</h3>
              <div className="qa-row">
                <input
                  type="text"
                  className="question-input"
                  placeholder="Ask anything about this image..."
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyPress={(e) => e.key === "Enter" && !loading && handleAsk()}
                />
                <button 
                  className="btn primary" 
                  onClick={handleAsk}
                  disabled={loading || !question.trim()}
                >
                  🔍 Ask
                </button>
              </div>

              {answer && (
                <div className="answer-box">
                  <strong>Answer:</strong>
                  <p>{answer}</p>
                  <button 
                    className="chip-btn"
                    onClick={() => copyToClipboard(answer)}
                  >
                    📋 Copy
                  </button>
                </div>
              )}
            </div>

            {/* Code Analysis Card - Only shown when triggered */}
            {showCodeSection && analysis.hasCode && (
              <div className="glass-card code-card">
                <div className="card-head">
                  <h3>💻 Code Analysis Results</h3>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <span className="lang-badge">{analysis.codeLanguage}</span>
                    <button 
                      className="chip-btn"
                      onClick={() => setShowCodeSection(false)}
                    >
                      ✕ Close
                    </button>
                  </div>
                </div>

                {/* Code Explanation */}
                <div className="section">
                  <h4>📖 What This Code Does</h4>
                  <p className="code-explanation">{analysis.codeExplanation}</p>
                </div>

                {/* Errors Found */}
                {analysis.codeErrors && analysis.codeErrors.length > 0 && (
                  <div className="section">
                    <h4>⚠️ Errors Found</h4>
                    <ul className="error-list">
                      {analysis.codeErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Code Comparison */}
                <div className="code-comparison">
                  <div className="code-column">
                    <h4>📄 Extracted Code</h4>
                    <pre className="code-block">{analysis.extractedCode}</pre>
                    <button 
                      className="chip-btn"
                      onClick={() => copyToClipboard(analysis.extractedCode)}
                    >
                      📋 Copy
                    </button>
                  </div>
                  
                  <div className="code-column">
                    <h4>✨ Fixed Code</h4>
                    <pre className="code-block fixed">{analysis.fixedCode}</pre>
                    <button 
                      className="chip-btn"
                      onClick={() => copyToClipboard(analysis.fixedCode)}
                    >
                      📋 Copy
                    </button>
                  </div>
                </div>

                {/* Improvements */}
                {analysis.codeImprovements && analysis.codeImprovements.length > 0 && (
                  <div className="section">
                    <h4>💡 Suggested Improvements</h4>
                    <ul className="improvement-list">
                      {analysis.codeImprovements.map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Execute Buttons */}
                <div className="execute-buttons">
                  <button 
                    className="btn primary"
                    onClick={() => handleExecuteCode(false)}
                    disabled={loading}
                  >
                    ▶️ Run Original Code
                  </button>
                  <button 
                    className="btn primary"
                    onClick={() => handleExecuteCode(true)}
                    disabled={loading}
                  >
                    ▶️ Run Fixed Code
                  </button>
                </div>

                {/* Code Output */}
                {codeOutput && (
                  <div className={`code-output ${codeOutput.error ? 'error' : 'success'}`}>
                    <h4>📤 Output ({codeOutput.codeUsed} code)</h4>
                    <pre>{codeOutput.output}</pre>
                    <button 
                      className="chip-btn"
                      onClick={() => copyToClipboard(codeOutput.output)}
                    >
                      📋 Copy Output
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Status Bar */}
        <div className="status-bar">
          <span>{status}</span>
          {loading && <span className="loading-spinner">⏳</span>}
        </div>
      </div>
    </div>
  );
}