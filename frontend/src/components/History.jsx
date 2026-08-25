import React, { useState } from "react";
import { Star, Copy, X, ArrowLeftRight } from "lucide-react";

export default function History({ open, onClose, history, onReopen, onToggleFavorite, onDelete }) {
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const visible = favoritesOnly ? history.filter((h) => h.favorite) : history;

  if (!open) return null;

  return (
    <div className="history-overlay" onClick={onClose}>
      <div className="history-panel" onClick={(e) => e.stopPropagation()}>
      <div className="history-head">
        <h3>Recent translations</h3>
        <div className="history-head-actions">
          <button className={"fav-filter" + (favoritesOnly ? " on" : "")} onClick={() => setFavoritesOnly((f) => !f)}>
            <Star size={12} fill={favoritesOnly ? "currentColor" : "none"} /> Favorites
          </button>
          <button className="icon-btn" onClick={onClose} title="Close">
            <X size={16} />
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="history-empty">{favoritesOnly ? "No favorites yet." : "Your translations will show up here."}</div>
      ) : (
        <div className="history-list">
          {visible.map((item) => (
            <div key={item.id} className="history-item" onClick={() => onReopen(item)}>
              <div className="hi-top">
                <span className="hi-langs">
                  {item.sourceLanguage} <ArrowLeftRight size={10} /> {item.targetLanguage}
                </span>
                <div className="hi-actions" onClick={(e) => e.stopPropagation()}>
                  <button className={"icon-btn" + (item.favorite ? " active" : "")} title="Favorite" onClick={() => onToggleFavorite(item.id)}>
                    <Star size={13} fill={item.favorite ? "currentColor" : "none"} />
                  </button>
                  <button
                    className="icon-btn"
                    title="Copy translation"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(item.translated);
                      } catch {
                        /* ignore */
                      }
                    }}
                  >
                    <Copy size={13} />
                  </button>
                  <button className="icon-btn" title="Delete" onClick={() => onDelete(item.id)}>
                    <X size={14} />
                  </button>
                </div>
              </div>
              <div className="hi-text">{item.original}</div>
              <div className="hi-time">{new Date(item.timestamp).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}
      </div>
    </div>
  );
}