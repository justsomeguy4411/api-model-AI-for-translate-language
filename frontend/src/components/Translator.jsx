import React, { useRef, useState } from "react";
import { History as HistoryIcon, Sparkles, Loader2, AlertCircle, SlidersHorizontal } from "lucide-react";
import { useTranslator } from "../hooks/useTranslator.js";
import LanguageSelector from "./LanguageSelector.jsx";
import { SourceBox, OutputBox } from "./TranslationBox.jsx";
import HistoryPanel from "./History.jsx";
import Settings from "./Settings.jsx";
import { MODES, CONTEXTS } from "../data/modes.js";

export default function Translator() {
  const t = useTranslator();
  const [showHistory, setShowHistory] = useState(false);
  const [showContext, setShowContext] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const textareaRef = useRef(null);

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      t.doTranslate();
    }
  };

  return (
    <div className="translator-root">
      <div className="wrap">
        <div className="top-row">
          <div className="brand">
            <span className="brand-mark">
              Say<span className="accent">It</span>
            </span>
            <span className="brand-sub">AI translation, tuned for natural Khmer</span>
          </div>
          <div className="top-actions">
            <button className="hist-toggle" onClick={() => setShowSettings(true)}>
              <SlidersHorizontal size={14} /> Settings
            </button>
            <button className="hist-toggle" onClick={() => setShowHistory((s) => !s)}>
              <HistoryIcon size={14} /> History{t.history.length ? ` (${t.history.length})` : ""}
            </button>
          </div>
        </div>

        <div className="modes">
          {MODES.map((m) => (
            <button
              key={m.id}
              className={"mode-pill" + (t.mode === m.id ? " on" : "")}
              onClick={() => t.setMode(m.id)}
              title={m.desc}
              type="button"
            >
              {m.label}
            </button>
          ))}
        </div>

        <button className="context-toggle" onClick={() => setShowContext((s) => !s)} type="button">
          {showContext ? "Hide context" : "Add context (optional)"}
        </button>
        {showContext && (
          <div className="context-row">
            <select value={t.context} onChange={(e) => t.setContext(e.target.value)}>
              {CONTEXTS.map((c) => (
                <option key={c || "none"} value={c}>
                  {c || "No preset context"}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Or describe the context yourself, e.g. “texting a close friend”"
              value={CONTEXTS.includes(t.context) ? "" : t.context}
              onChange={(e) => t.setContext(e.target.value)}
            />
          </div>
        )}

        <LanguageSelector
          sourceLang={t.sourceLang}
          targetLang={t.targetLang}
          onSourceChange={t.setSourceLang}
          onTargetChange={t.setTargetLang}
          onSwap={t.handleSwap}
        />

        {t.detected && (
          <div className="detected-badge">
            <Sparkles size={12} /> Detected: {t.detected}
          </div>
        )}

        <div className="panels">
          <SourceBox
            sourceLang={t.sourceLang}
            value={t.sourceText}
            onChange={t.setSourceText}
            onKeyDown={handleKeyDown}
            charCount={t.charCount}
            maxChars={t.MAX_CHARS}
            overLimit={t.overLimit}
            onClear={t.handleClear}
            textareaRef={textareaRef}
          />
          <OutputBox targetLang={t.targetLang} value={t.translatedText} loading={t.status === "loading"} />
        </div>

        <div className="status-line" role="status">
          {t.status === "loading" && (
            <>
              <Loader2 size={13} style={{ animation: "spin 0.8s linear infinite" }} />
              Translating…
            </>
          )}
          {t.status === "done" && <>Translation completed</>}
          {t.status === "error" && (
            <span className="err" style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <AlertCircle size={13} /> {t.errorMsg}
            </span>
          )}
        </div>

        <div className="action-row">
          <span className="hint">Press Enter to translate · Shift+Enter for a new line</span>
          <button className="translate-btn" onClick={t.doTranslate} disabled={t.status === "loading" || !t.sourceText.trim()}>
            {t.status === "loading" ? <Loader2 size={16} style={{ animation: "spin 0.8s linear infinite" }} /> : null}
            {t.status === "loading" ? "Translating" : "Translate"}
          </button>
        </div>

        </div>

<HistoryPanel
  open={showHistory}
  onClose={() => setShowHistory(false)}
  history={t.history}
  onReopen={(item) => {
    t.reopenHistoryItem(item);
    setShowHistory(false);
  }}
  onToggleFavorite={t.toggleFavorite}
  onDelete={t.deleteHistoryItem}
/>

<Settings open={showSettings} onClose={() => setShowSettings(false)} settings={t.settings} onChange={t.setSettings} />
    </div>
  );
}
