"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Cpu,
  RefreshCw,
  Save,
  Sparkles,
  RotateCcw,
} from "lucide-react";

const API_BASE = "/api/proxy";

export type AnthropicModelOption = {
  id: string;
  name: string;
  description?: string;
  createdAt?: string;
};

export type PublicAiConfig = {
  provider: "anthropic";
  hasApiKey: boolean;
  apiKeyMasked: string | null;
  apiKeySource: "database" | "env" | "none";
  model: string;
  modelSource: "database" | "env" | "default";
  updatedAt: string | null;
  availableModels: AnthropicModelOption[];
};

function sourceBadge(source: "database" | "env" | "default" | "none") {
  switch (source) {
    case "database":
      return {
        label: "Configurado en panel",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
      };
    case "env":
      return {
        label: "Variable de entorno (.env)",
        className: "bg-sky-50 text-sky-700 border-sky-200",
      };
    case "default":
      return {
        label: "Por defecto",
        className: "bg-slate-100 text-slate-600 border-slate-200",
      };
    default:
      return {
        label: "Sin configurar",
        className: "bg-amber-50 text-amber-700 border-amber-200",
      };
  }
}

export default function AiConfigPanel() {
  const [config, setConfig] = useState<PublicAiConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showApiKey, setShowApiKey] = useState(false);
  const [selectedModel, setSelectedModel] = useState("");
  const [customModelMode, setCustomModelMode] = useState(false);
  const [customModelInput, setCustomModelInput] = useState("");

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch(`${API_BASE}/config/ai`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.config) {
        throw new Error(data?.error || "No se pudo cargar la configuración de IA.");
      }
      const cfg: PublicAiConfig = data.config;
      setConfig(cfg);
      setSelectedModel(cfg.model);
      setCustomModelInput(cfg.model);
      setCustomModelMode(false);
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : "No se pudo conectar con el backend de IA."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleTestConnection = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const payload: { anthropicApiKey?: string } = {};
      if (apiKeyInput.trim()) {
        payload.anthropicApiKey = apiKeyInput.trim();
      }
      const res = await fetch(`${API_BASE}/config/ai/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data?.valid) {
        if (Array.isArray(data.models) && data.models.length > 0) {
          setConfig((prev) =>
            prev ? { ...prev, availableModels: data.models } : prev
          );
        }
        setFeedback({
          type: "success",
          message: `Conexión exitosa con Anthropic. Se cargaron ${data.models?.length ?? 0} modelos disponibles.`,
        });
      } else {
        setFeedback({
          type: "error",
          message:
            data?.error ||
            "El token no es válido o no se pudo conectar con Anthropic.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        message: "Error de red al probar la conexión con Anthropic.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const modelToSave = (customModelMode ? customModelInput : selectedModel).trim();
    if (!modelToSave) {
      setFeedback({
        type: "error",
        message: "Debes seleccionar o escribir un modelo de Anthropic.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload: { anthropicApiKey?: string; anthropicModel: string } = {
        anthropicModel: modelToSave,
      };
      if (apiKeyInput.trim()) {
        payload.anthropicApiKey = apiKeyInput.trim();
      }

      const res = await fetch(`${API_BASE}/config/ai`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "No se pudo guardar la configuración.");
      }

      const updated: PublicAiConfig = data.config;
      setConfig(updated);
      setSelectedModel(updated.model);
      setCustomModelInput(updated.model);
      setApiKeyInput("");
      setShowApiKey(false);
      setFeedback({
        type: "success",
        message:
          data.message ||
          "Configuración guardada. El bot ya está usando los nuevos ajustes.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "Ocurrió un error al guardar la configuración.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRevertToEnvKey = async () => {
    if (
      !confirm(
        "¿Eliminar el token guardado en el panel y volver a usar ANTHROPIC_API_KEY del servidor (.env)?"
      )
    ) {
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/config/ai`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clearApiKey: true }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || "No se pudo restaurar el token.");
      }
      setConfig(data.config);
      setApiKeyInput("");
      setFeedback({
        type: "success",
        message: "Token del panel eliminado. Ahora se usa el token del servidor (.env).",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Error al restaurar el token.",
      });
    } finally {
      setSaving(false);
    }
  };

  const activeModelMeta = config?.availableModels.find(
    (m) => m.id === (customModelMode ? customModelInput : selectedModel)
  );
  const keyBadge = config ? sourceBadge(config.apiKeySource) : null;
  const modelBadge = config ? sourceBadge(config.modelSource) : null;

  return (
    <div className="flex flex-1 flex-col bg-[#F2FAEC] overflow-hidden">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-4 md:px-6 py-4 bg-white border-b border-slate-200 shrink-0 gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">
            Configuración de IA — Anthropic
          </h2>
          <p className="text-xs text-slate-500">
            Administra el token de API y el modelo de Claude que utiliza el agente en tiempo real.
          </p>
        </div>
        <button
          type="button"
          onClick={loadConfig}
          disabled={loading}
          className="flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-[#F2FAEC] transition-colors shadow-sm w-full sm:w-auto shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 text-slate-400 ${loading ? "animate-spin" : ""}`} />
          Actualizar
        </button>
      </div>

      {/* Main scrollable content */}
      <div className="flex-1 overflow-y-auto w-full max-w-4xl mx-auto p-4 md:p-6 space-y-5">
        {loading && !config ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-slate-400 shadow-sm">
            <div className="w-6 h-6 border-2 border-[#467173] border-t-transparent rounded-full animate-spin" />
            <p className="text-sm">Cargando configuración de Anthropic…</p>
          </div>
        ) : loadError && !config ? (
          <div className="bg-white border border-red-200 rounded-2xl p-8 flex flex-col items-center justify-center gap-3 text-center shadow-sm">
            <AlertCircle className="w-8 h-8 text-red-500" />
            <p className="text-sm font-medium text-slate-800">
              No se pudo cargar la configuración
            </p>
            <p className="text-xs text-slate-500 max-w-md">{loadError}</p>
            <button
              type="button"
              onClick={loadConfig}
              className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-[#467173] hover:bg-[#355759] rounded-xl transition-colors"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <>
            {/* Status summary card */}
            {config && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-[#F2FAEC] border border-[#D9EFB5] flex items-center justify-center text-[#467173]">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">
                        Estado actual del proveedor
                      </h3>
                      <p className="text-xs text-slate-400">
                        Proveedor activo: <span className="font-medium text-slate-600">Anthropic (Claude)</span>
                      </p>
                    </div>
                  </div>
                  {config.updatedAt && (
                    <span className="text-[11px] text-slate-400">
                      Último cambio:{" "}
                      {new Date(config.updatedAt).toLocaleString("es-MX", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#F2FAEC]/60 border border-slate-100 p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Token API
                      </span>
                      {keyBadge && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${keyBadge.className}`}
                        >
                          {keyBadge.label}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-mono text-slate-700 truncate">
                      {config.hasApiKey
                        ? config.apiKeyMasked
                        : "No hay token configurado"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#F2FAEC]/60 border border-slate-100 p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Modelo activo
                      </span>
                      {modelBadge && (
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${modelBadge.className}`}
                        >
                          {modelBadge.label}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-mono text-slate-700 truncate">
                      {config.model}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Feedback banner */}
            {feedback && (
              <div
                className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border text-sm ${
                  feedback.type === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {feedback.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                )}
                <span>{feedback.message}</span>
              </div>
            )}

            {/* Form card */}
            <form
              onSubmit={handleSave}
              className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
            >
              <div className="p-5 md:p-6 space-y-6">
                {/* Token section */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="anthropic-api-key"
                      className="flex items-center gap-2 text-sm font-semibold text-slate-800"
                    >
                      <KeyRound className="w-4 h-4 text-[#467173]" />
                      Token de Anthropic (API Key)
                    </label>
                    {config?.apiKeySource === "database" && (
                      <button
                        type="button"
                        onClick={handleRevertToEnvKey}
                        disabled={saving}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-amber-700 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Usar token de .env
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        id="anthropic-api-key"
                        type={showApiKey ? "text" : "password"}
                        value={apiKeyInput}
                        onChange={(e) => setApiKeyInput(e.target.value)}
                        placeholder={
                          config?.hasApiKey
                            ? "Ingresa un nuevo token para reemplazar el actual (sk-ant-...)"
                            : "sk-ant-api03-..."
                        }
                        autoComplete="off"
                        className="w-full rounded-xl border border-slate-300 bg-white pl-4 pr-11 py-2.5 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#467173] focus:outline-none focus:ring-1 focus:ring-[#467173]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((v) => !v)}
                        aria-label={showApiKey ? "Ocultar token" : "Mostrar token"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showApiKey ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleTestConnection}
                      disabled={testing || (!apiKeyInput.trim() && !config?.hasApiKey)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#467173] bg-[#F2FAEC] hover:bg-[#D9EFB5] border border-[#D9EFB5] rounded-xl transition-colors disabled:opacity-50 shrink-0"
                    >
                      {testing ? (
                        <div className="w-4 h-4 border-2 border-[#467173]/30 border-t-[#467173] rounded-full animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      Probar token
                    </button>
                  </div>

                  <p className="text-xs text-slate-500">
                    Déjalo vacío si solo deseas cambiar el modelo sin modificar el token actual. Probar el token no consume créditos.
                  </p>
                </div>

                <hr className="border-slate-100" />

                {/* Model section */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="anthropic-model"
                      className="flex items-center gap-2 text-sm font-semibold text-slate-800"
                    >
                      <Cpu className="w-4 h-4 text-[#467173]" />
                      Modelo de Anthropic
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomModelMode((v) => {
                          const next = !v;
                          if (next) setCustomModelInput(selectedModel);
                          return next;
                        });
                      }}
                      className="text-xs font-medium text-[#467173] hover:underline"
                    >
                      {customModelMode
                        ? "Elegir de la lista"
                        : "Escribir ID personalizado"}
                    </button>
                  </div>

                  {customModelMode ? (
                    <input
                      id="anthropic-model"
                      type="text"
                      value={customModelInput}
                      onChange={(e) => setCustomModelInput(e.target.value)}
                      placeholder="Ej. claude-sonnet-4-5-20250929"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#467173] focus:outline-none focus:ring-1 focus:ring-[#467173]"
                    />
                  ) : (
                    <select
                      id="anthropic-model"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#467173] focus:outline-none focus:ring-1 focus:ring-[#467173]"
                    >
                      {(config?.availableModels ?? []).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name !== m.id ? `${m.name} (${m.id})` : m.id}
                        </option>
                      ))}
                    </select>
                  )}

                  {activeModelMeta?.description && !customModelMode && (
                    <p className="text-xs text-slate-500">
                      {activeModelMeta.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Footer actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 md:px-6 py-4 bg-slate-50 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  Los cambios se aplican inmediatamente a las nuevas respuestas del bot sin reiniciar el servidor.
                </p>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-white bg-[#467173] hover:bg-[#355759] rounded-xl transition-colors shadow-sm disabled:opacity-50 shrink-0"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Guardar Configuración
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
