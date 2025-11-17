import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion, useSpring, AnimatePresence } from 'motion/react';
import ChatUI from './ChatUI';
import ImageAnalyzer from './ImageAnalyzer';
import PdfAnalyzer from './PdfAnalyzer';
import VoiceAssistant from './VoiceAssistant';
import CodeWithShani from './CodeWithShani';

import './Tabs.css';

// Dock Item Component
function DockItem({ icon, label, onClick, isActive, mouseX, baseItemSize, magnification, distance }) {
  const ref = useRef(null);
  const [size, setSize] = useState(baseItemSize);
  const [showLabel, setShowLabel] = useState(false);
  
  const animatedSize = useSpring(size, {
    stiffness: 300,
    damping: 30,
    mass: 0.1
  });
  
  const calculateSize = useCallback(() => {
    if (!ref.current || mouseX === null) {
      setSize(baseItemSize);
      return;
    }
    
    const rect = ref.current.getBoundingClientRect();
    const itemCenterX = rect.left + rect.width / 2;
    const distanceFromMouse = Math.abs(mouseX - itemCenterX);
    
    if (distanceFromMouse < distance) {
      const scale = 1 - (distanceFromMouse / distance);
      const newSize = baseItemSize + (magnification - baseItemSize) * scale;
      setSize(newSize);
    } else {
      setSize(baseItemSize);
    }
  }, [mouseX, baseItemSize, magnification, distance]);
  
  useEffect(() => {
    calculateSize();
  }, [calculateSize]);
  
  return (
    <motion.button
      ref={ref}
      className={`dock-item ${isActive ? 'active' : ''}`}
      onClick={onClick}
      onMouseEnter={() => setShowLabel(true)}
      onMouseLeave={() => setShowLabel(false)}
      style={{
        width: animatedSize,
        height: animatedSize
      }}
      type="button"
    >
      <div className="dock-icon">{icon}</div>
      <AnimatePresence>
        {showLabel && (
          <motion.div
            className="dock-label"
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: 1, y: -10 }}
            exit={{ opacity: 0, y: 0 }}
            transition={{ duration: 0.15 }}
          >
            {label}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// Dock Component
function Dock({ items, activeTab, baseItemSize = 50, magnification = 70, distance = 140 }) {
  const [mouseX, setMouseX] = useState(null);
  const [isVisible, setIsVisible] = useState(true);
  const dockRef = useRef(null);
  const rafRef = useRef(null);
  const hideTimeoutRef = useRef(null);
  const lastMouseY = useRef(0);
  
  const dockY = useSpring(0, {
    stiffness: 300,
    damping: 30,
    mass: 0.2
  });
  
  const handleMouseMove = useCallback((e) => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
    
    rafRef.current = requestAnimationFrame(() => {
      if (dockRef.current) {
        const rect = dockRef.current.getBoundingClientRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right) {
          setMouseX(e.clientX);
        }
      }
    });
  }, []);
  
  const handleMouseLeave = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
    setMouseX(null);
  }, []);
  
  const handleGlobalMouseMove = useCallback((e) => {
    const windowHeight = window.innerHeight;
    const mouseY = e.clientY;
    const bottomThreshold = windowHeight - 150;
    
    // Moving towards bottom
    if (mouseY > bottomThreshold && mouseY > lastMouseY.current) {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
      setIsVisible(true);
      dockY.set(0);
    }
    // Moving away from bottom
    else if (mouseY < bottomThreshold - 50 && mouseY < lastMouseY.current) {
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
      hideTimeoutRef.current = setTimeout(() => {
        setIsVisible(false);
        dockY.set(150);
      }, 800);
    }
    
    lastMouseY.current = mouseY;
  }, [dockY]);
  
  useEffect(() => {
    window.addEventListener('mousemove', handleGlobalMouseMove);
    
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      if (hideTimeoutRef.current) {
        clearTimeout(hideTimeoutRef.current);
      }
    };
  }, [handleGlobalMouseMove]);
  
  return (
    <motion.div 
      className="dock-outer"
      style={{ y: dockY }}
    >
      <div
        ref={dockRef}
        className="dock-panel"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        role="toolbar"
        aria-label="Application dock"
      >
        {items.map((item) => (
          <DockItem
            key={item.id}
            icon={item.icon}
            label={item.label}
            onClick={item.onClick}
            isActive={activeTab === item.id}
            mouseX={mouseX}
            baseItemSize={baseItemSize}
            magnification={magnification}
            distance={distance}
          />
        ))}
      </div>
    </motion.div>
  );
}

// Main Tabs Component
const Tabs = () => {
  const [activeTab, setActiveTab] = useState('chat');

  const tabs = [
    { id: 'chat', label: 'Chat', icon: '💬', component: ChatUI },
    { id: 'image', label: 'Image', icon: '🖼️', component: ImageAnalyzer },
    { id: 'pdf', label: 'PDF', icon: '📄', component: PdfAnalyzer },
    { id: 'code', label: 'Code', icon: '💻', component: CodeWithShani },
    { id: 'voice', label: 'Voice', icon: '🎤', component: VoiceAssistant },
  ];

  const ActiveComponent = tabs.find(tab => tab.id === activeTab)?.component;

  const dockItems = tabs.map(tab => ({
    id: tab.id,
    icon: <span style={{ fontSize: '24px' }}>{tab.icon}</span>,
    label: tab.label,
    onClick: () => setActiveTab(tab.id)
  }));

  return (
    <div className="tabs-container">
      <div className="tabs-content">
        {ActiveComponent && <ActiveComponent switchTab={setActiveTab} />}
      </div>

      <div className="tabs-footer">
        <Dock 
          items={dockItems}
          activeTab={activeTab}
          baseItemSize={50}
          magnification={70}
          distance={140}
        />
      </div>
    </div>
  );
};

export default Tabs;