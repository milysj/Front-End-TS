"use client";

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QrCode, Copy, Check, X, Share2, Loader2 } from "lucide-react";
import { copyToClipboard } from "@/app/services/trilhaAcessoService";
import { getTrailQrContent, getQrImageUrl } from "@/app/utils/qrCode";

export interface QRCodeModalProps {
  visible: boolean;
  onClose: () => void;
  trilhaId?: string;
  trilhaTitulo?: string;
  codigoAcesso?: string;
}

export default function QRCodeModal({
  visible,
  onClose,
  trilhaId = "",
  trilhaTitulo = "Trilha EstudeMy",
  codigoAcesso = "",
}: QRCodeModalProps) {
  const [loadingImg, setLoadingImg] = useState(true);
  const [copiedType, setCopiedType] = useState<"code" | "link" | null>(null);

  useEffect(() => {
    if (visible) {
      setLoadingImg(true);
      setCopiedType(null);
    }
  }, [visible, trilhaId, codigoAcesso]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, onClose]);

  const qrContent = getTrailQrContent(trilhaId, codigoAcesso);
  const qrImageUrl = getQrImageUrl(qrContent, 320);

  const handleCopyCode = async () => {
    if (!codigoAcesso) return;
    await copyToClipboard(codigoAcesso);
    setCopiedType("code");
    setTimeout(() => setCopiedType(null), 2400);
  };

  const handleCopyLink = async () => {
    await copyToClipboard(qrContent);
    setCopiedType("link");
    setTimeout(() => setCopiedType(null), 2400);
  };

  return (
    <AnimatePresence>
      {visible && (
        <div
          className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="QR Code da Trilha"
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
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center shadow">
                  <QrCode className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                  QR Code da Trilha
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-input)] transition cursor-pointer"
                aria-label="Fechar modal de QR Code"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-base font-bold text-[var(--text-primary)] line-clamp-2 mb-1">
              {trilhaTitulo}
            </p>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-5">
              Apresente este QR Code em sala de aula ou compartilhe o link/código para que os alunos desbloqueiem a trilha diretamente:
            </p>

            {/* Moldura branca de alto contraste */}
            <div className="mx-auto w-56 h-56 rounded-2xl bg-white border-2 border-slate-900 shadow-lg flex items-center justify-center p-3 mb-5 relative">
              {loadingImg && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-600">
                  <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
                  <span className="text-xs font-semibold">Gerando QR Code...</span>
                </div>
              )}
              <img
                src={qrImageUrl}
                alt={`QR Code de acesso para ${trilhaTitulo}`}
                onLoad={() => setLoadingImg(false)}
                className={`w-full h-full object-contain transition-opacity duration-200 ${
                  loadingImg ? "opacity-0" : "opacity-100"
                }`}
              />
            </div>

            {/* Código em destaque */}
            {codigoAcesso && (
              <div className="mb-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Código de Acesso Exclusivo
                </p>
                <div className="inline-block px-5 py-2.5 rounded-xl bg-zinc-950 border-2 border-dashed border-amber-500 shadow-inner">
                  <span className="text-xl font-black tracking-[0.22em] text-amber-300 font-mono">
                    {codigoAcesso}
                  </span>
                </div>
              </div>
            )}

            {/* Ações */}
            <div className="flex flex-col sm:flex-row gap-2.5 mb-3">
              {codigoAcesso && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow transition cursor-pointer"
                >
                  {copiedType === "code" ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Código Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copiar Código</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow transition cursor-pointer"
              >
                {copiedType === "link" ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Link Copiado!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Copiar Link</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-xl bg-[var(--bg-input)] hover:opacity-90 border border-[var(--border-color)] text-sm font-bold text-[var(--text-primary)] transition cursor-pointer"
            >
              Fechar
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
