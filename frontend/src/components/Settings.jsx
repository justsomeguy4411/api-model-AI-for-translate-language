import React, { useEffect, useState } from "react";
import { X, Zap } from "lucide-react";
import { fetchProviderInfo } from "../services/translationApi.js";

export default function Settings({ open, onClose, settings, onChange }) {
  const [serverInfo, setServerInfo] = useState(null);
  const [modelDraft, setModelDraft] = useState(settings.model || "");

  useEffect(() => {
    if (open) {
      fetchProviderInfo()
        .then(setServerInfo)
        .catch(() => setServerInfo(null));
    }
  }, [open]);

  if (!open) return null;

  return (
    <div className="settings-overlay" onClick={onClose}>
      <div className="settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <h3>Settings</h3>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>

        <div className="settings-body">
          <div className="settings-field">
            <label>Active provider</label>
            <div className="settings-static">{serverInfo?.activeProvider || "huggingface"} (set via AI_PROVIDER on the backend)</div>
          </div>

          <div className="settings-field">
            <label>Server default model</label>
            <div className="settings-static">
              {serverInfo?.providers?.find((p) => p.id === serverInfo.activeProvider)?.defaultModel || "—"}
            </div>
          </div>

          <div className="settings-field">
            <label htmlFor="model-override">Model override (this session only)</label>
            <input
              id="model-override"
              type="text"
              placeholder="e.g. CohereForAI/aya-expanse-32b"
              value={modelDraft}
              onChange={(e) => setModelDraft(e.target.value)}
              onBlur={() => onChange({ ...settings, model: modelDraft.trim() })}
            />
            <p className="settings-hint">
              Any chat-capable model id served by Hugging Face's Inference Providers router. Leave blank to use the
              server's default.
            </p>
          </div>

          <div className="settings-field settings-row">
            <label htmlFor="streaming-toggle">
              <Zap size={13} /> Stream translations as they generate
            </label>
            <input
              id="streaming-toggle"
              type="checkbox"
              checked={!!settings.streaming}
              onChange={(e) => onChange({ ...settings, streaming: e.target.checked })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
