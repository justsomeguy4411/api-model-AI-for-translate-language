import React from "react";
import { ChevronDown, ArrowLeftRight } from "lucide-react";
import { LANGUAGES, TARGET_LANGUAGES } from "../data/languages.js";

function Select({ value, onChange, options }) {
  return (
    <div className="lang-select">
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((l) => (
          <option key={l.code} value={l.code}>
            {l.name}
            {l.native ? ` · ${l.native}` : ""}
          </option>
        ))}
      </select>
      <ChevronDown size={15} className="chev" />
    </div>
  );
}

export default function LanguageSelector({ sourceLang, targetLang, onSourceChange, onTargetChange, onSwap }) {
  return (
    <div className="lang-bar">
      <Select value={sourceLang} onChange={onSourceChange} options={LANGUAGES} />
      <button className="swap-btn" onClick={onSwap} title="Swap languages" disabled={sourceLang === "auto"}>
        <ArrowLeftRight size={16} />
      </button>
      <Select value={targetLang} onChange={onTargetChange} options={TARGET_LANGUAGES} />
    </div>
  );
}
