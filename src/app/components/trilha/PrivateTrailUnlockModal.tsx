"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Lock, Key, X, CheckCircle2, ArrowRight, AlertCircle } from "lucide-react";
import { validateAndUnlockTrail } from "@/app/services/trilhaAcessoService";

export interface PrivateTrailUnlockModalProps {
  visible: boolean;
  onClose: () => void;
  trilha: {
    _id: string;
    titulo: string;
    materia?: string;
    codigoAcesso?: string;
  } | null;
  onUnlocked: (trilhaId: string) => void;
}

export default function PrivateTrailUnlockModal({
  visible,
  onClose,
  trilha,
  onUnlocked,
}: PrivateTrailUnlockModalProps) {
  const [codeInput, setCodeInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (visible) {
      setCodeInput("");
      setError(null);
      setSuccess(false);
    }
  }, [visible, trilha?._id]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trilha) return;
    if (!codeInput.trim()) {
      setError("Digite o código de acesso fornecido pelo professor.");
      return;
    }

    const ok = validateAndUnlockTrail(trilha, codeInput);
    if (ok) {
      setSuccess(true);
      setError(null);
      setTimeout(() => {
        onUnlocked(trilha._id);
      }, 650);
    } else {
      setError("Código de acesso incorreto. Verifique com seu professor.");
    }
  };

  return (
    <AnimatePresence>
      {visible && trilha && (
        <div
          className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Desbloquear Trilha Privada"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[var(--bg-card)] border-2 border-b-0 sm:border-b-2 border-[var(--border-color)] shadow-2xl p-5 sm:p-6 text-center"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-color)",
            }}
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-input)] transition cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              className={`w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center shadow-lg ${
                success
                  ? "bg-emerald-500 shadow-emerald-500/30"
                  : "bg-violet-600 shadow-violet-600/30"
              }`}
            >
              {success ? (
                <CheckCircle2 className="w-9 h-9 text-white" />
              ) : (
                <Lock className="w-8 h-8 text-white" />
              )}
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-500 text-[11px] font-extrabold uppercase tracking-wider mb-2">
              <Key className="w-3 h-3" /> Trilha Privada
            </span>

            <h2 className="text-xl font-extrabold text-[var(--text-primary)] mb-1">
              {success ? "Trilha Desbloqueada!" : trilha.titulo}
            </h2>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-5">
              {success
                ? "Código validado com sucesso! Redirecionando para sua jornada..."
                : "Esta trilha requer o código de acesso exclusivo fornecido pelo seu professor."}
            </p>

            {!success && (
              <form onSubmit={handleSubmit} className="space-y-3">
                {error && (
                  <div className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-500 text-xs font-bold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    setError(null);
                  }}
                  placeholder="Ex: TRL-8K4M9Q"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl border-2 border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-center font-mono text-base font-black tracking-[0.18em] uppercase focus:outline-none focus:border-violet-500"
                />

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-sm font-bold text-[var(--text-primary)] hover:opacity-90 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-[1.4] flex items-center justify-center gap-2 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-extrabold shadow-lg transition cursor-pointer"
                  >
                    <span>Desbloquear</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
