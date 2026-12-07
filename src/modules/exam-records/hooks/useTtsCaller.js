import { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";

const STORAGE_KEYS = {
  AUTO_CALL: "nvqs_tts_auto_call",
  TEMPLATE: "nvqs_tts_template",
  RATE: "nvqs_tts_rate",
  VOICE_URI: "nvqs_tts_voice_uri",
};

export const DEFAULT_TTS_TEMPLATE = "Mời thanh niên {fullName}, thôn {village}";

export const formatTtsMessage = (template, record) => {
  const citizen = record?.citizen || {};
  const fullName = citizen.fullName || "";
  const village = record?.village || citizen.village || "";
  const stt = citizen.idx ?? citizen.index ?? "";

  const tpl = (template || DEFAULT_TTS_TEMPLATE).trim() || DEFAULT_TTS_TEMPLATE;
  return tpl
    .replace(/\{fullName\}/g, fullName)
    .replace(/\{village\}/g, village)
    .replace(/\{stt\}/g, String(stt));
};

export const useTtsCaller = () => {
  const isSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const [autoCallNext, setAutoCallNextState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.AUTO_CALL);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  const [template, setTemplateState] = useState(() => {
    try {
      return (
        localStorage.getItem(STORAGE_KEYS.TEMPLATE) || DEFAULT_TTS_TEMPLATE
      );
    } catch {
      return DEFAULT_TTS_TEMPLATE;
    }
  });

  const [rate, setRateState] = useState(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_KEYS.RATE));
      return saved && saved >= 0.5 && saved <= 2 ? saved : 1.0;
    } catch {
      return 1.0;
    }
  });

  const [voiceURI, setVoiceURIState] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.VOICE_URI) || "";
    } catch {
      return "";
    }
  });

  const [voices, setVoices] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!isSupported) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setVoices(list);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [isSupported]);

  const setAutoCallNext = useCallback((val) => {
    setAutoCallNextState(!!val);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTO_CALL, String(!!val));
    } catch {}
  }, []);

  const setTemplate = useCallback((val) => {
    setTemplateState(val);
    try {
      localStorage.setItem(STORAGE_KEYS.TEMPLATE, val);
    } catch {}
  }, []);

  const setRate = useCallback((val) => {
    setRateState(val);
    try {
      localStorage.setItem(STORAGE_KEYS.RATE, String(val));
    } catch {}
  }, []);

  const setVoiceURI = useCallback((val) => {
    setVoiceURIState(val);
    try {
      localStorage.setItem(STORAGE_KEYS.VOICE_URI, val || "");
    } catch {}
  }, []);

  const stopSpeaking = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, [isSupported]);

  const speakText = useCallback(
    (text) => {
      if (!isSupported) {
        toast.warning("Trình duyệt không hỗ trợ đọc giọng nói (Text-to-Speech)");
        return false;
      }
      const cleanText = (text || "").trim();
      if (!cleanText) return false;

      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = "vi-VN";
      utterance.rate = rate;

      const availableVoices =
        voices.length > 0 ? voices : window.speechSynthesis.getVoices() || [];

      let chosenVoice = null;
      if (voiceURI) {
        chosenVoice = availableVoices.find((v) => v.voiceURI === voiceURI);
      }
      if (!chosenVoice) {
        chosenVoice = availableVoices.find(
          (v) =>
            v.lang?.toLowerCase().includes("vi") ||
            v.name?.toLowerCase().includes("vietnam")
        );
      }
      if (chosenVoice) {
        utterance.voice = chosenVoice;
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      window.speechSynthesis.speak(utterance);
      return true;
    },
    [isSupported, rate, voiceURI, voices]
  );

  const speakCitizen = useCallback(
    (record, customTemplate) => {
      if (!record) return false;
      const msg = formatTtsMessage(customTemplate || template, record);
      const ok = speakText(msg);
      if (ok) {
        toast.info(`🔊 ${msg}`, {
          toastId: `tts-call-${record._id || Date.now()}`,
          autoClose: 3500,
        });
      }
      return ok;
    },
    [template, speakText]
  );

  return {
    isSupported,
    autoCallNext,
    setAutoCallNext,
    template,
    setTemplate,
    rate,
    setRate,
    voiceURI,
    setVoiceURI,
    voices,
    isSpeaking,
    speakText,
    speakCitizen,
    stopSpeaking,
  };
};

export default useTtsCaller;
