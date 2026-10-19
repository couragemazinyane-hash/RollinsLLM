import React, { useState } from 'react';
import {
  X,
  Database,
  Plus,
  Trash2,
  RefreshCw,
  Cpu,
  CheckCircle2,
  Bookmark,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { RollinsMemory, MemoryCategory } from '../types/rollins.js';
import { INITIAL_MEMORIES } from '../utils/rollinsLogic.js';

interface MemoryCoreDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  memories: RollinsMemory[];
  onAddMemory: (memory: RollinsMemory) => void;
  onDeleteMemory: (id: string) => void;
  onResetMemories: () => void;
}

export const MemoryCoreDrawer: React.FC<MemoryCoreDrawerProps> = ({
  isOpen,
  onClose,
  memories,
  onAddMemory,
  onDeleteMemory,
  onResetMemories,
}) => {
  const [filter, setFilter] = useState<string>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState<MemoryCategory>('project');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');

  if (!isOpen) return null;

  const filteredMemories = filter === 'all'
    ? memories
    : memories.filter((m) => m.category === filter);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;

    const newMem: RollinsMemory = {
      id: `mem-user-${Date.now()}`,
      category: newCategory,
      key: newKey.trim(),
      value: newValue.trim(),
      confidence: 1.0,
      timestamp: Date.now(),
      source: 'Operator Directive',
    };

    onAddMemory(newMem);
    setNewKey('');
    setNewValue('');
    setShowAddForm(false);
  };

  const getCategoryIcon = (category: MemoryCategory) => {
    switch (category) {
      case 'project':
        return <Layers className="w-3.5 h-3.5 text-cyan-400" />;
      case 'codebase':
        return <Cpu className="w-3.5 h-3.5 text-emerald-400" />;
      case 'workflow':
        return <RefreshCw className="w-3.5 h-3.5 text-blue-400" />;
      case 'schedule':
        return <Calendar className="w-3.5 h-3.5 text-amber-400" />;
      case 'preference':
        return <Sparkles className="w-3.5 h-3.5 text-purple-400" />;
      default:
        return <Bookmark className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/75 backdrop-blur-sm transition-opacity"
      role="dialog"
      aria-modal="true"
      aria-label="Rollins Memory Matrix"
    >
      <div className="w-full max-w-lg h-full bg-[#04080e] border-l border-cyan-500/30 flex flex-col shadow-2xl overflow-hidden font-mono text-xs">
        {/* Drawer Header */}
        <div className="p-4 border-b border-cyan-500/20 bg-black/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400 animate-pulse" />
            <div>
              <h2 className="font-hud font-bold text-sm tracking-wider text-white text-glow-cyan">
                ROLLINS MEMORY MATRIX
              </h2>
              <p className="text-[10px] text-cyan-400/70">
                ACTIVE COGNITIVE RETRIEVAL CORE • {memories.length} PARAMS
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-white hover:border-slate-600 cursor-pointer"
            aria-label="Close Memory Drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Informational Subtext */}
        <div className="p-3 bg-cyan-950/20 border-b border-cyan-500/10 text-[11px] text-slate-300 leading-relaxed">
          Rollins automatically ingests projects, technical stacks, workflows, and constraints from your dialogue. These parameters persist across queries so Rollins never needs reminders.
        </div>

        {/* Filter Pills & Add CTA */}
        <div className="p-3 border-b border-cyan-500/20 flex flex-wrap items-center justify-between gap-2 bg-black/40">
          <div className="flex flex-wrap items-center gap-1">
            {['all', 'project', 'codebase', 'workflow', 'schedule', 'preference'].map((cat) => (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`px-2 py-1 rounded text-[10px] uppercase font-bold tracking-wider transition-all cursor-pointer ${
                  filter === cat
                    ? 'bg-cyan-500 text-black shadow-[0_0_8px_rgba(0,243,255,0.4)]'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400 text-cyan-300 hover:bg-cyan-500/30 transition-all cursor-pointer font-bold text-[10px]"
          >
            <Plus className="w-3 h-3" />
            <span>INJECT DIRECTIVE</span>
          </button>
        </div>

        {/* Add Memory Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="p-3 bg-slate-950 border-b border-cyan-500/30 space-y-2 animate-fadeIn"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-cyan-400 font-bold tracking-wider">
                NEW CONTEXT PARAMETER
              </span>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
                className="bg-slate-900 border border-slate-700 text-white rounded px-2 py-0.5 text-[10px] outline-none"
              >
                <option value="project">Project</option>
                <option value="codebase">Codebase</option>
                <option value="workflow">Workflow</option>
                <option value="schedule">Schedule</option>
                <option value="preference">Preference</option>
              </select>
            </div>
            <input
              type="text"
              placeholder="Key (e.g., Latency Constraint, Repository Branch)"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              className="w-full bg-black border border-slate-800 rounded px-2.5 py-1.5 text-white placeholder-slate-600 outline-none focus:border-cyan-400 text-xs"
              required
            />
            <textarea
              placeholder="Value (e.g., Target sub-40ms P99, Docker multi-stage build enabled)"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              rows={2}
              className="w-full bg-black border border-slate-800 rounded px-2.5 py-1.5 text-white placeholder-slate-600 outline-none focus:border-cyan-400 text-xs"
              required
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-2.5 py-1 rounded text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded bg-cyan-400 text-black font-bold hover:bg-cyan-300 cursor-pointer"
              >
                Commit Parameter
              </button>
            </div>
          </form>
        )}

        {/* Memories List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {filteredMemories.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              No context parameters indexed for category "{filter}".
            </div>
          ) : (
            filteredMemories.map((mem) => (
              <div
                key={mem.id}
                className="p-3 rounded-lg bg-black/60 border border-cyan-500/20 hover:border-cyan-400/50 transition-all group relative"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    {getCategoryIcon(mem.category)}
                    <span className="font-bold text-white text-[11px] tracking-wide">
                      {mem.key}
                    </span>
                    <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-slate-900 border border-slate-800 text-slate-400">
                      {mem.category}
                    </span>
                  </div>
                  <button
                    onClick={() => onDeleteMemory(mem.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-rose-400 hover:text-rose-300 transition-opacity cursor-pointer"
                    title="Purge parameter"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed break-words">
                  {mem.value}
                </p>
                <div className="mt-2 pt-1.5 border-t border-slate-900 flex items-center justify-between text-[9px] text-slate-500">
                  <span>Source: {mem.source}</span>
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" />
                    CONFIDENCE {Math.round(mem.confidence * 100)}%
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-3 border-t border-cyan-500/20 bg-black/80 flex items-center justify-between">
          <button
            onClick={onResetMemories}
            className="flex items-center gap-1 text-[10px] text-slate-500 hover:text-amber-400 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Restore Factory Defaults</span>
          </button>
          <div className="text-[10px] text-cyan-400/80">
            RAM ALLOCATION: NOMINAL
          </div>
        </div>
      </div>
    </div>
  );
};
