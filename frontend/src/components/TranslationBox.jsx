import React, { useState } from "react";
import { Copy, Check, Volume2, Trash2 } from "lucide-react";
import { langMeta } from "../data/languages.js";

function IconButton({ onClick, title, children, active, disabled }) {
  return (
    <button
      type="button"
      className={"icon-btn" + (active ? " active" : "")}
      onClick={onClick}
      title={title}
      aria-label={title}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function speak(text, langCode, onEnd) {
  if (!text || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const meta = langMeta(langCode);
  utter.lang = meta.tts || "en-US";
  utter.onend = onEnd;
  utter.onerror = onEnd;
  window.speechSynthesis.speak(utter);
}

export function SourceBox({ sourceLang, value, onChange, onKeyDown, charCount, maxChars, overLimit, onClear, textareaRef }) {
  const [speaking, setSpeaking] = useState(false);
  return (
    <div className="panel">
      <div className="panel-head">
        <span>{sourceLang === "auto" ? "Auto-detect" : langMeta(sourceLang).name}</span>
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Enter text to translate…"
        lang={sourceLang === "Khmer" ? "km" : undefined}
      />
      <div className="panel-foot">
        <span className={"char-count" + (overLimit ? " over" : "")}>
          {charCount.toLocaleString()} / {maxChars.toLocaleString()}
        </span>
        <div className="foot-actions">
          <IconButton
            title="Listen"
            active={speaking}
            disabled={!value || speaking}
            onClick={() => {
              setSpeaking(true);
              speak(value, sourceLang === "auto" ? "English" : sourceLang, () => setSpeaking(false));
            }}
          >
            <Volume2 size={15} />
          </IconButton>
          <IconButton title="Clear" onClick={onClear} disabled={!value}>
            <Trash2 size={15} />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

export function OutputBox({ targetLang, value, loading }) {
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <span>{langMeta(targetLang).name}</span>
      </div>
      <div className={"panel-output" + (targetLang === "Khmer" ? " khmer" : "")} lang={targetLang === "Khmer" ? "km" : undefined}>
        {loading && !value ? (
          <span className="placeholder-text">Translating…</span>
        ) : value ? (
          value
        ) : (
          <span className="placeholder-text">Translation will appear here…</span>
        )}
      </div>
      <div className="panel-foot">
        <span className="char-count">{value.length.toLocaleString()} chars</span>
        <div className="foot-actions">
          <IconButton
            title="Listen"
            active={speaking}
            disabled={!value || speaking}
            onClick={() => {
              setSpeaking(true);
              speak(value, targetLang, () => setSpeaking(false));
            }}
          >
            <Volume2 size={15} />
          </IconButton>
          <IconButton title={copied ? "Copied" : "Copy"} onClick={handleCopy} disabled={!value} active={copied}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </IconButton>
        </div>
      </div>
    </div>
  );
}
