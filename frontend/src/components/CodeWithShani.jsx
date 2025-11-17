import React, { useState, useRef } from 'react';
import { Copy, Play, Upload, Code2, FileText, Zap, Download, X } from 'lucide-react';

export default function CodeWithShani() {
  const [prompt, setPrompt] = useState('');
  const [code, setCode] = useState('');
  const [output, setOutput] = useState('');
  const [explanation, setExplanation] = useState('');
  const [language, setLanguage] = useState('python');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('generate');
  const [convertFrom, setConvertFrom] = useState('python');
  const [convertTo, setConvertTo] = useState('javascript');
  const [projectType, setProjectType] = useState('web');
  const [projectFiles, setProjectFiles] = useState([]);
  const [previewHtml, setPreviewHtml] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const fileInputRef = useRef(null);

  const API_BASE = 'http://localhost:5000/api/code';
  const languages = ['python', 'javascript', 'java', 'cpp', 'c', 'go', 'php', 'ruby', 'html', 'css'];

  // ======================================================================
  // 🎯 Generate Code
  // ======================================================================
  const handleGenerate = async () => {
    if (!prompt.trim()) {
      alert('Please enter a prompt');
      return;
    }

    setLoading(true);
    setCode('');
    setOutput('');
    setExplanation('');

    try {
      const response = await fetch(`${API_BASE}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, language })
      });

      const data = await response.json();

      if (data.success) {
        setCode(data.code);
        setExplanation(data.explanation);
        
        if (['python', 'javascript', 'html'].includes(language)) {
          await compileCode(data.code, language);
        }
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      alert('Network error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExplain = async () => {
    if (!code.trim()) {
      alert('Please enter code to explain');
      return;
    }

    setLoading(true);
    setExplanation('');

    try {
      const response = await fetch(`${API_BASE}/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language })
      });

      const data = await response.json();

      if (data.success) {
        setExplanation(data.explanation);
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      alert('Network error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFix = async () => {
    if (!code.trim()) {
      alert('Please enter code to fix');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/fix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language })
      });

      const data = await response.json();

      if (data.success) {
        setCode(data.fixedCode);
        setExplanation(data.explanation);
        alert('✅ Code fixed successfully!');
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      alert('Network error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConvert = async () => {
    if (!code.trim()) {
      alert('Please enter code to convert');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/convert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          code, 
          fromLanguage: convertFrom, 
          toLanguage: convertTo 
        })
      });

      const data = await response.json();

      if (data.success) {
        setCode(data.convertedCode);
        setLanguage(convertTo);
        setExplanation(data.explanation);
        alert(`✅ Converted from ${convertFrom} to ${convertTo}!`);
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      alert('Network error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const compileCode = async (codeToCompile = code, lang = language) => {
    if (!codeToCompile.trim()) {
      alert('No code to compile');
      return;
    }

    setLoading(true);
    setOutput('Compiling...');

    try {
      const response = await fetch(`${API_BASE}/compile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: codeToCompile, language: lang })
      });

      const data = await response.json();

      if (data.success) {
        setOutput(data.output || '✅ Code executed successfully (no output)');
      } else {
        setOutput('❌ Error:\n' + (data.error || 'Compilation failed'));
      }
    } catch (err) {
      setOutput('❌ Network error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setLoading(true);
    setCode('');
    setOutput('Extracting code from file...');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${API_BASE}/ocr`, {
        method: 'POST',
        body: formData
      });

      const data = await response.json();

      if (data.success) {
        const codeToUse = data.fixedCode || data.extractedCode;
        setCode(codeToUse);
        setLanguage(data.language);
        setOutput(`✅ Code extracted (${data.confidence}% confidence)\n${data.isHandwritten ? '📝 Detected handwritten code' : '🖨 Detected printed code'}`);
        
        if (data.fixedCode) {
          setExplanation('Code was incomplete and has been auto-fixed:\n' + (data.fixExplanation || ''));
        }
      } else {
        alert('Error: ' + data.error);
        setOutput('');
      }
    } catch (err) {
      alert('Upload error: ' + err.message);
      setOutput('');
    } finally {
      setLoading(false);
    }
  };

  const handleBuildProject = async () => {
    if (!prompt.trim()) {
      alert('Please describe the project you want to build');
      return;
    }

    setLoading(true);
    setProjectFiles([]);
    setPreviewHtml('');
    setOutput('Building project...');
    setShowPreview(false);

    try {
      const response = await fetch(`${API_BASE}/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          description: prompt, 
          projectType, 
          language 
        })
      });

      const data = await response.json();

      if (data.success) {
        setProjectFiles(data.files);
        setPreviewHtml(data.previewHtml);
        setOutput(`✅ Project built successfully!\n${data.files.length} files generated`);
      } else {
        alert('Error: ' + data.error);
      }
    } catch (err) {
      alert('Network error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    alert('✅ Code copied to clipboard!');
  };

  const downloadCode = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shani_code.${language === 'cpp' ? 'cpp' : language === 'javascript' ? 'js' : language}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{
      minHeight: '100vh',
      height: '100vh',
      background: 'linear-gradient(135deg, #0a0a0a 0%, #1a1a1a 50%, #0a0a0a 100%)',
      padding: '1.5rem',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column'
    }}>
      {/* ✨ ELISA LOADING ANIMATION */}
      {loading && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.95)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          backdropFilter: 'blur(10px)'
        }}>
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '2rem'
          }}>
            <div style={{ position: 'relative' }}>
              <div style={{
                width: '100px',
                height: '100px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                animation: 'float 3s ease-in-out infinite',
                boxShadow: '0 10px 40px rgba(102, 126, 234, 0.4)'
              }}>
                <span style={{ fontSize: '3rem' }}>🤖</span>
              </div>
            </div>
            <div style={{ textAlign: 'center' }}>
              <h3 style={{ color: '#fff', fontSize: '1.5rem', marginBottom: '1rem' }}>Preparing your code</h3>
              <p style={{ color: 'rgba(255, 255, 255, 0.7)' }}>✨ Elisa is writing magic for you...</p>
            </div>
          </div>
        </div>
      )}

      {/* 🖼️ FULL-SCREEN LIVE PREVIEW MODAL - FIXED: Now takes full viewport height */}
      {showPreview && previewHtml && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.95)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column'
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '1rem 2rem',
            background: 'rgba(255, 255, 255, 0.1)',
            backdropFilter: 'blur(10px)',
            borderBottom: '2px solid rgba(255, 255, 255, 0.2)'
          }}>
            <h2 style={{ color: '#fff', fontSize: '1.5rem', margin: 0 }}>🖼️ Live Preview</h2>
            <button 
              onClick={() => setShowPreview(false)}
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                color: '#fff',
                border: '2px solid rgba(255, 255, 255, 0.3)',
                padding: '0.75rem 1.5rem',
                borderRadius: '10px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '1rem',
                fontWeight: 600
              }}
            >
              <X size={20} />
              Close
            </button>
          </div>
          {/* FIXED: iframe now takes remaining height using flex: 1 */}
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <iframe
              srcDoc={previewHtml}
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                background: '#fff'
              }}
              sandbox="allow-scripts allow-forms allow-modals"
              title="Full Screen Project Preview"
            />
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ textAlign: 'center', marginBottom: '2rem', flexShrink: 0 }}>
        <h1 style={{ 
          fontSize: '2.5rem', 
          fontWeight: 700, 
          color: '#fff', 
          marginBottom: '0.5rem',
          textShadow: '0 2px 10px rgba(255, 255, 255, 0.1)'
        }}>💻 Code With Shani</h1>
        <p style={{ color: 'rgba(255, 255, 255, 0.7)' }}>AI-Powered Coding Assistant</p>
      </div>

      {/* FIXED: Main Grid - Now uses flex: 1 to fill remaining space */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '1.5rem',
        flex: 1,
        overflow: 'hidden',
        minHeight: 0
      }}>
        {/* LEFT PANEL - FIXED: Added proper height management */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.03)',
          backdropFilter: 'blur(10px)',
          borderRadius: '15px',
          padding: '1.5rem',
          border: '2px solid rgba(255, 255, 255, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Tabs */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', flexShrink: 0 }}>
            {['generate', 'explain', 'fix', 'convert', 'project'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  padding: '0.5rem 1rem',
                  borderRadius: '10px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  border: activeTab === tab ? 'none' : '1px solid rgba(255, 255, 255, 0.1)',
                  background: activeTab === tab ? '#fff' : 'rgba(255, 255, 255, 0.1)',
                  color: activeTab === tab ? '#0a0a0a' : '#fff',
                  transition: 'all 0.3s ease'
                }}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          {/* Language Selector */}
          <div style={{ marginBottom: '1rem', flexShrink: 0 }}>
            <label style={{ display: 'block', color: '#fff', marginBottom: '0.5rem', fontWeight: 500 }}>Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.05)',
                color: '#fff',
                border: '2px solid rgba(255, 255, 255, 0.15)',
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              {languages.map(lang => (
                <option key={lang} value={lang} style={{ background: '#1a1a1a' }}>{lang.toUpperCase()}</option>
              ))}
            </select>
          </div>

          {/* FIXED: Scrollable content area */}
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', paddingRight: '10px' }}>
            {activeTab === 'generate' && (
              <>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe what you want to code..."
                  style={{
                    width: '100%',
                    height: '8rem',
                    padding: '1rem',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.15)',
                    outline: 'none',
                    marginBottom: '1rem',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                />
                <button
                  onClick={handleGenerate}
                  disabled={loading}
                  style={{
                    width: '100%',
                    background: 'linear-gradient(135deg, #1a1a1a 0%, #000000 100%)',
                    color: '#fff',
                    border: '2px solid #fff',
                    padding: '0.75rem',
                    borderRadius: '10px',
                    fontWeight: 600,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Code2 size={20} />
                  {loading ? 'Generating...' : 'Generate Code'}
                </button>
              </>
            )}

            {activeTab === 'explain' && (
              <>
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Paste code here to get explanation..."
                  style={{
                    width: '100%',
                    height: '12rem',
                    padding: '1rem',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.15)',
                    outline: 'none',
                    marginBottom: '1rem',
                    fontFamily: 'monospace',
                    resize: 'vertical'
                  }}
                />
                <button
                  onClick={handleExplain}
                  disabled={loading}
                  style={{
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.3)',
                    padding: '0.75rem',
                    borderRadius: '10px',
                    fontWeight: 600,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <FileText size={20} />
                  {loading ? 'Analyzing...' : 'Explain Code'}
                </button>
              </>
            )}

            {activeTab === 'fix' && (
              <>
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Paste broken/incomplete code here..."
                  style={{
                    width: '100%',
                    height: '12rem',
                    padding: '1rem',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.15)',
                    outline: 'none',
                    marginBottom: '1rem',
                    fontFamily: 'monospace',
                    resize: 'vertical'
                  }}
                />
                <button
                  onClick={handleFix}
                  disabled={loading}
                  style={{
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.3)',
                    padding: '0.75rem',
                    borderRadius: '10px',
                    fontWeight: 600,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.5 : 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Zap size={20} />
                  {loading ? 'Fixing...' : 'Fix Code'}
                </button>
              </>
            )}

            {activeTab === 'convert' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', color: '#fff', marginBottom: '0.5rem', fontWeight: 500 }}>From</label>
                    <select
                      value={convertFrom}
                      onChange={(e) => setConvertFrom(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        color: '#fff',
                        border: '2px solid rgba(255, 255, 255, 0.15)',
                        outline: 'none'
                      }}
                    >
                      {languages.map(lang => (
                        <option key={lang} value={lang} style={{ background: '#1a1a1a' }}>{lang.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', color: '#fff', marginBottom: '0.5rem', fontWeight: 500 }}>To</label>
                    <select
                      value={convertTo}
                      onChange={(e) => setConvertTo(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.05)',
                        color: '#fff',
                        border: '2px solid rgba(255, 255, 255, 0.15)',
                        outline: 'none'
                      }}
                    >
                      {languages.map(lang => (
                        <option key={lang} value={lang} style={{ background: '#1a1a1a' }}>{lang.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <textarea
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Paste code to convert..."
                  style={{
                    width: '100%',
                    height: '10rem',
                    padding: '1rem',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.15)',
                    outline: 'none',
                    marginBottom: '1rem',
                    fontFamily: 'monospace',
                    resize: 'vertical'
                  }}
                />
                <button
                  onClick={handleConvert}
                  disabled={loading}
                  style={{
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.3)',
                    padding: '0.75rem',
                    borderRadius: '10px',
                    fontWeight: 600,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.5 : 1
                  }}
                >
                  {loading ? 'Converting...' : `Convert ${convertFrom.toUpperCase()} → ${convertTo.toUpperCase()}`}
                </button>
              </>
            )}

            {activeTab === 'project' && (
              <>
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', color: '#fff', marginBottom: '0.5rem', fontWeight: 500 }}>Project Type</label>
                  <select
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      color: '#fff',
                      border: '2px solid rgba(255, 255, 255, 0.15)',
                      outline: 'none'
                    }}
                  >
                    <option value="web" style={{ background: '#1a1a1a' }}>Web (HTML/CSS/JS)</option>
                    <option value="calculator" style={{ background: '#1a1a1a' }}>Calculator</option>
                    <option value="game" style={{ background: '#1a1a1a' }}>Simple Game</option>
                    <option value="dashboard" style={{ background: '#1a1a1a' }}>Dashboard</option>
                  </select>
                </div>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe your project..."
                  style={{
                    width: '100%',
                    height: '8rem',
                    padding: '1rem',
                    borderRadius: '10px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.15)',
                    outline: 'none',
                    marginBottom: '1rem',
                    fontFamily: 'inherit',
                    resize: 'vertical'
                  }}
                />
                <button
                  onClick={handleBuildProject}
                  disabled={loading}
                  style={{
                    width: '100%',
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    color: '#fff',
                    border: '2px solid rgba(255, 255, 255, 0.2)',
                    padding: '0.75rem',
                    borderRadius: '10px',
                    fontWeight: 600,
                    cursor: loading ? 'not-allowed' : 'pointer',
                    opacity: loading ? 0.5 : 1
                  }}
                >
                  {loading ? 'Building...' : '🚀 Build Project'}
                </button>
              </>
            )}

            <div style={{ marginTop: '1rem' }}>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*,.pdf"
                style={{ display: 'none' }}
              />
              <button
                onClick={() => fileInputRef.current.click()}
                disabled={loading}
                style={{
                  width: '100%',
                  background: 'rgba(255, 255, 255, 0.1)',
                  color: '#fff',
                  border: '2px solid rgba(255, 255, 255, 0.3)',
                  padding: '0.75rem',
                  borderRadius: '10px',
                  fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  opacity: loading ? 0.5 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem'
                }}
              >
                <Upload size={20} />
                Upload Image/PDF
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL - FIXED: Proper flex layout for full height preview */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.03)',
          backdropFilter: 'blur(10px)',
          borderRadius: '15px',
          padding: '1.5rem',
          border: '2px solid rgba(255, 255, 255, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* FIXED: Content wrapper uses flex: 1 and overflowY: auto */}
          <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', paddingRight: '10px' }}>
            {code && (
              <div style={{
                background: '#0a0a0a',
                borderRadius: '15px',
                padding: '1.5rem',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                marginBottom: '1rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h3 style={{ color: '#fff', fontWeight: 700, fontSize: '1.125rem', margin: 0 }}>📝 Code</h3>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      onClick={copyCode}
                      style={{
                        background: 'rgba(255, 255, 255, 0.1)',
                        color: '#fff',
                        padding: '0.5rem 1rem',
                        borderRadius: '10px',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.875rem'
                      }}
                    >
                      <Copy size={16} />
                      Copy
                    </button>
                    <button
                      onClick={downloadCode}
                      style={{
                        background: 'rgba(255, 255, 255, 0.1)',
                        color: '#fff',
                        padding: '0.5rem 1rem',
                        borderRadius: '10px',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.875rem'
                      }}
                    >
                      <Download size={16} />
                      Download
                    </button>
                    <button
                      onClick={() => compileCode()}
                      disabled={loading}
                      style={{
                        background: 'rgba(255, 255, 255, 0.15)',
                        color: '#fff',
                        padding: '0.5rem 1rem',
                        borderRadius: '10px',
                        border: '2px solid rgba(0, 255, 0, 0.3)',
                        cursor: loading ? 'not-allowed' : 'pointer',
                        opacity: loading ? 0.5 : 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        fontSize: '0.875rem'
                      }}
                    >
                      <Play size={16} />
                      Run
                    </button>
                  </div>
                </div>
                <pre style={{
                  color: '#fff',
                  fontFamily: 'monospace',
                  fontSize: '0.875rem',
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordWrap: 'break-word',
                  margin: 0,
                  background: 'rgba(0, 0, 0, 0.5)',
                  padding: '1rem',
                  borderRadius: '10px'
                }}>{code}</pre>
              </div>
            )}

            {output && (
              <div style={{
                background: '#0a0a0a',
                borderRadius: '15px',
                padding: '1.5rem',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                marginBottom: '1rem'
              }}>
                <h3 style={{ color: '#fff', fontWeight: 700, fontSize: '1.125rem', marginBottom: '1rem' }}>⚡ Output</h3>
                <pre style={{
                  color: '#00ffff',
                  fontFamily: 'monospace',
                  fontSize: '0.875rem',
                  overflowX: 'auto',
                  whiteSpace: 'pre-wrap',
                  wordWrap: 'break-word',
                  margin: 0
                }}>{output}</pre>
              </div>
            )}

            {explanation && (
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                backdropFilter: 'blur(10px)',
                borderRadius: '15px',
                padding: '1.5rem',
                border: '2px solid rgba(255, 255, 255, 0.15)',
                marginBottom: '1rem'
              }}>
                <h3 style={{ color: '#fff', fontWeight: 700, fontSize: '1.125rem', marginBottom: '1rem' }}>💡 Explanation</h3>
                <div style={{
                  color: '#fff',
                  lineHeight: 1.6,
                  whiteSpace: 'pre-wrap'
                }}>{explanation}</div>
              </div>
            )}

            {/* FIXED: Live Preview Button and Preview Section */}
            {previewHtml && (
              <>
                <div style={{ display: 'flex', justifyContent: 'center', margin: '1rem 0' }}>
                  <button
                    onClick={() => setShowPreview(true)}
                    style={{
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      color: '#fff',
                      padding: '1rem 2rem',
                      borderRadius: '12px',
                      fontWeight: 600,
                      fontSize: '1rem',
                      border: '2px solid rgba(255, 255, 255, 0.2)',
                      cursor: 'pointer',
                      boxShadow: '0 4px 15px rgba(102, 126, 234, 0.3)',
                      transition: 'all 0.3s ease'
                    }}
                  >
                    🖼️ Open Live Preview (Full Screen)
                  </button>
                </div>

                {/* FIXED: Inline preview now uses proper height management */}
                <div style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  backdropFilter: 'blur(10px)',
                  borderRadius: '15px',
                  border: '2px solid rgba(255, 255, 255, 0.15)',
                  overflow: 'hidden',
                  marginBottom: '1rem'
                }}>
                  <div style={{
                    padding: '1rem',
                    background: 'rgba(255, 255, 255, 0.05)',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
                  }}>
                    <h3 style={{ color: '#fff', fontWeight: 700, fontSize: '1.125rem', margin: 0 }}>👀 Quick Preview</h3>
                  </div>
                  {/* FIXED: iframe container with fixed height for inline preview */}
                  <div style={{ height: '500px', overflow: 'hidden' }}>
                    <iframe
                      srcDoc={previewHtml}
                      style={{
                        width: '100%',
                        height: '100%',
                        border: 'none',
                        background: '#fff'
                      }}
                      sandbox="allow-scripts allow-forms allow-modals"
                      title="Quick Project Preview"
                    />
                  </div>
                </div>
              </>
            )}

            {projectFiles.length > 0 && (
              <div style={{
                background: 'rgba(255, 255, 255, 0.03)',
                backdropFilter: 'blur(10px)',
                borderRadius: '15px',
                padding: '1.5rem',
                border: '2px solid rgba(255, 255, 255, 0.15)',
                marginBottom: '1rem'
              }}>
                <h3 style={{ color: '#fff', fontWeight: 700, fontSize: '1.125rem', marginBottom: '1rem' }}>📂 Project Files</h3>
                {projectFiles.map((file, idx) => (
                  <div key={idx} style={{ marginBottom: '1.5rem' }}>
                    <p style={{ color: 'rgba(255, 255, 255, 0.8)', fontWeight: 500, marginBottom: '0.5rem' }}>📄 {file.filename}</p>
                    <pre style={{
                      color: '#fff',
                      fontSize: '0.875rem',
                      background: '#0a0a0a',
                      padding: '1rem',
                      borderRadius: '10px',
                      overflowX: 'auto',
                      fontFamily: 'monospace',
                      maxHeight: '400px',
                      overflowY: 'auto'
                    }}>{file.content}</pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}