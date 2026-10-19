import React, { useState } from 'react';
import {
  X,
  Smartphone,
  Download,
  Share2,
  Terminal,
  Check,
  Copy,
  ExternalLink,
  Save,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.js';
import type { RollinsMemory } from '../types/rollins.js';

interface InstallExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  memories: RollinsMemory[];
}

export const InstallExportModal: React.FC<InstallExportModalProps> = ({
  isOpen,
  onClose,
  memories,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'install' | 'export'>('install');
  const [copiedCode, setCopiedCode] = useState(false);
  const [exportedJson, setExportedJson] = useState(false);

  if (!isOpen) return null;

  const copyCommands = () => {
    const cmds = `git clone <your-repo-url>\ncd rollins-companion\nnpm install\nnpm run build\nnpm start`;
    navigator.clipboard.writeText(cmds);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleExportMemories = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(memories, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `rollins-memory-export-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setExportedJson(true);
    setTimeout(() => setExportedJson(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Export or Install App"
    >
      <div className="w-full max-w-md bg-[#111111] border border-white/10 rounded-2xl p-5 shadow-2xl flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">Add to Home Screen & Export</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab selection */}
        <div className="flex items-center gap-2 pt-3 pb-2">
          <button
            onClick={() => setActiveTab('install')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'install'
                ? 'bg-white text-black font-semibold'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            Add to Home Screen
          </button>
          <button
            onClick={() => setActiveTab('export')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              activeTab === 'export'
                ? 'bg-white text-black font-semibold'
                : 'bg-white/5 text-white/60 hover:bg-white/10'
            }`}
          >
            Export & Deploy
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto space-y-3 py-2 pr-1 text-xs">
          {activeTab === 'install' ? (
            <div className="space-y-3">
              {isInstalled ? (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4" />
                  <span>Rollins is already installed on your home screen!</span>
                </div>
              ) : isInstallable ? (
                <div className="p-3 bg-white/5 border border-white/10 rounded-xl space-y-2">
                  <div className="font-semibold text-white">Install Directly to Phone or Desktop</div>
                  <p className="text-white/60 text-[11px] leading-relaxed">
                    Installs Rollins as a standalone fullscreen native app on your home screen with offline caching.
                  </p>
                  <button
                    onClick={install}
                    className="w-full py-2 bg-white hover:bg-white/90 text-black font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    <Download className="w-4 h-4" />
                    <span>Install Rollins Now</span>
                  </button>
                </div>
              ) : isIOS ? (
                <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl space-y-2.5">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Share2 className="w-4 h-4 text-cyan-400" />
                    <span>How to Add to iPhone / iPad Home Screen:</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-white/70 text-[11px] leading-relaxed">
                    <li>Open this URL in <strong>Safari</strong> on your iPhone or iPad.</li>
                    <li>Tap the <strong>Share</strong> button (box with an upward arrow) at the bottom toolbar.</li>
                    <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                    <li>Tap <strong>Add</strong> in the top-right corner.</li>
                  </ol>
                  <div className="text-[10px] text-white/40 pt-1">
                    Rollins will now launch as a clean, fullscreen app right from your home screen.
                  </div>
                </div>
              ) : (
                <div className="p-3.5 bg-white/5 border border-white/10 rounded-xl space-y-2">
                  <div className="font-semibold text-white">Android / Chrome Instructions</div>
                  <ol className="list-decimal list-inside space-y-1 text-white/70 text-[11px] leading-relaxed">
                    <li>Tap the <strong>three dots menu (⋮)</strong> in Chrome or your mobile browser.</li>
                    <li>Select <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li>
                    <li>Confirm installation to create the home screen icon.</li>
                  </ol>
                </div>
              )}

              {/* Bookmark note */}
              <div className="p-3 bg-white/5 rounded-xl border border-white/5 text-white/60 text-[11px] space-y-1">
                <span className="font-semibold text-white/80">Direct URL Access:</span>
                <p className="break-all text-cyan-400 font-mono text-[10px]">
                  {window.location.origin}
                </p>
                <p className="text-[10px] text-white/40">
                  Bookmark or share this link to access your assistant from any device.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Export Codebase */}
              <div className="p-3 bg-white/5 border border-white/10 rounded-xl space-y-2">
                <div className="font-semibold text-white flex items-center justify-between">
                  <span>Run Locally or Export to Cloud</span>
                  <button
                    onClick={copyCommands}
                    className="text-white/60 hover:text-white flex items-center gap-1 text-[11px] cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedCode ? 'Copied' : 'Copy Commands'}</span>
                  </button>
                </div>
                <div className="p-2.5 bg-black rounded-lg font-mono text-[11px] text-emerald-400 leading-relaxed overflow-x-auto border border-white/10">
                  npm install<br />
                  npm run build<br />
                  npm start
                </div>
                <p className="text-white/50 text-[11px]">
                  Requires Node.js 18+. Runs an Express + Vite server with full audio TTS and Gemini/Claude integration.
                </p>
              </div>

              {/* Export Memories */}
              <div className="p-3 bg-white/5 border border-white/10 rounded-xl space-y-2">
                <div className="font-semibold text-white">Download Learned Memory Matrix</div>
                <p className="text-white/60 text-[11px]">
                  Export all projects, tech stacks, and workflows Rollins has learned into a portable JSON backup.
                </p>
                <button
                  onClick={handleExportMemories}
                  className="w-full py-1.5 bg-white/10 hover:bg-white/20 text-white font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-all text-xs"
                >
                  {exportedJson ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{exportedJson ? 'Exported Successfully' : 'Download Memories JSON'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-full bg-white text-black text-xs font-medium hover:bg-white/90 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
