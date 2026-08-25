import { useState, useRef, useCallback, useEffect } from "react";
import { translate as apiTranslate, translateStream } from "../services/translationApi.js";
import { langMeta } from "../data/languages.js";

const MAX_CHARS = 5000;
const HISTORY_KEY = "ai-translator:history";
const SETTINGS_KEY = "ai-translator:settings";

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — non-fatal */
  }
}

export function useTranslator() {
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("Khmer");
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [detected, setDetected] = useState(null);
  const [mode, setMode] = useState("standard");
  const [context, setContext] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const [errorMsg, setErrorMsg] = useState("");
  const [history, setHistory] = useState(() => loadJSON(HISTORY_KEY, []));
  const [settings, setSettings] = useState(() => loadJSON(SETTINGS_KEY, { provider: "", model: "", streaming: false }));

  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  useEffect(() => saveJSON(HISTORY_KEY, history), [history]);
  useEffect(() => saveJSON(SETTINGS_KEY, settings), [settings]);

  const charCount = sourceText.length;
  const overLimit = charCount > MAX_CHARS;

  const addHistoryEntry = useCallback((entry) => {
    setHistory((prev) => [entry, ...prev].slice(0, 50));
  }, []);

  const runNonStreaming = useCallback(
    async (autoDetect, myId) => {
      const result = await apiTranslate({
        text: sourceText,
        sourceLanguage: autoDetect ? "auto" : sourceLang,
        targetLanguage: targetLang,
        mode,
        context,
        settings,
      });
      if (requestIdRef.current !== myId) return;
      setTranslatedText(result.translation);
      setDetected(autoDetect ? result.detectedLanguage : null);
      setStatus("done");
      addHistoryEntry({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sourceLanguage: autoDetect ? result.detectedLanguage || "Auto" : sourceLang,
        targetLanguage: targetLang,
        original: sourceText,
        translated: result.translation,
        mode,
        timestamp: Date.now(),
        favorite: false,
      });
    },
    [sourceText, sourceLang, targetLang, mode, context, settings, addHistoryEntry]
  );

  const runStreaming = useCallback(
    async (myId) => {
      // Streaming requires a resolved source language.
      let resolvedSource = sourceLang;
      if (sourceLang === "auto") {
        const detectResult = await apiTranslate({
          text: sourceText.slice(0, 500),
          sourceLanguage: "auto",
          targetLanguage: targetLang,
          mode,
          context,
          settings,
        });
        if (requestIdRef.current !== myId) return;
        resolvedSource = detectResult.detectedLanguage || "English";
        setDetected(resolvedSource);
      }

      abortRef.current = new AbortController();
      let acc = "";
      setTranslatedText("");
      await translateStream({
        text: sourceText,
        sourceLanguage: resolvedSource,
        targetLanguage: targetLang,
        mode,
        context,
        settings,
        signal: abortRef.current.signal,
        onChunk: (delta) => {
          if (requestIdRef.current !== myId) return;
          acc += delta;
          setTranslatedText(acc);
        },
      });

      if (requestIdRef.current !== myId) return;
      setStatus("done");
      addHistoryEntry({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sourceLanguage: resolvedSource,
        targetLanguage: targetLang,
        original: sourceText,
        translated: acc,
        mode,
        timestamp: Date.now(),
        favorite: false,
      });
    },
    [sourceText, sourceLang, targetLang, mode, context, settings, addHistoryEntry]
  );

  const doTranslate = useCallback(async () => {
    if (!sourceText.trim()) {
      setStatus("error");
      setErrorMsg("Please enter some text to translate.");
      return;
    }
    if (overLimit) {
      setStatus("error");
      setErrorMsg(`Your text is too long. Please keep it under ${MAX_CHARS.toLocaleString()} characters.`);
      return;
    }

    const myId = ++requestIdRef.current;
    setStatus("loading");
    setErrorMsg("");
    setDetected(null);

    try {
      const autoDetect = sourceLang === "auto";
      if (settings.streaming && !autoDetect) {
        await runStreaming(myId);
      } else if (settings.streaming && autoDetect) {
        await runStreaming(myId); // will detect first, then stream
      } else {
        await runNonStreaming(autoDetect, myId);
      }
    } catch (e) {
      if (requestIdRef.current !== myId) return;
      setStatus("error");
      setErrorMsg(e?.message || "Translation failed. Please try again.");
    }
  }, [sourceText, sourceLang, overLimit, settings.streaming, runStreaming, runNonStreaming]);

  const handleSwap = useCallback(() => {
    if (sourceLang === "auto") return;
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setSourceText(translatedText);
    setTranslatedText(sourceText);
    setDetected(null);
    setStatus("idle");
  }, [sourceLang, targetLang, sourceText, translatedText]);

  const handleClear = useCallback(() => {
    setSourceText("");
    setTranslatedText("");
    setDetected(null);
    setStatus("idle");
    setErrorMsg("");
  }, []);

  const toggleFavorite = useCallback((id) => {
    setHistory((prev) => prev.map((h) => (h.id === id ? { ...h, favorite: !h.favorite } : h)));
  }, []);

  const deleteHistoryItem = useCallback((id) => {
    setHistory((prev) => prev.filter((h) => h.id !== id));
  }, []);

  const reopenHistoryItem = useCallback((item) => {
    setSourceLang(langMeta(item.sourceLanguage).code === item.sourceLanguage ? item.sourceLanguage : "auto");
    setTargetLang(item.targetLanguage);
    setSourceText(item.original);
    setTranslatedText(item.translated);
    setMode(item.mode || "standard");
    setDetected(null);
    setStatus("done");
  }, []);

  return {
    sourceLang, setSourceLang,
    targetLang, setTargetLang,
    sourceText, setSourceText,
    translatedText,
    detected,
    mode, setMode,
    context, setContext,
    status, errorMsg,
    charCount, overLimit, MAX_CHARS,
    history, toggleFavorite, deleteHistoryItem, reopenHistoryItem,
    settings, setSettings,
    doTranslate, handleSwap, handleClear,
  };
}
