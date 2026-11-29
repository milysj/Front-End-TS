/**
 * Utilitários Web para Geração, Formatação e Leitura de QR Codes do EstudeMy
 */

export const QR_SERVER_BASE_URL = "https://api.qrserver.com/v1/create-qr-code/";

export function getTrailQrContent(trilhaId: string, codigoAcesso?: string): string {
  const cleanId = trilhaId ? trilhaId.trim() : "";
  const cleanCode = codigoAcesso ? codigoAcesso.trim().toUpperCase() : "";

  if (!cleanId) return cleanCode;

  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://estudemy.com.br";

  const params = new URLSearchParams();
  params.set("trilhaId", cleanId);
  if (cleanCode) params.set("code", cleanCode);

  return `${origin}/trilha?${params.toString()}`;
}

export function getQrImageUrl(content: string, size = 320): string {
  const encoded = encodeURIComponent(content);
  return `${QR_SERVER_BASE_URL}?size=${size}x${size}&data=${encoded}&margin=10&format=png`;
}

export function parseQrCodeData(rawData: string): {
  trilhaId?: string;
  code?: string;
  isUrl: boolean;
} {
  if (!rawData) return { isUrl: false };
  const trimmed = rawData.trim();

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const url = new URL(trimmed);
      const qTrilhaId = url.searchParams.get("trilhaId") || undefined;
      const pathMatch = url.pathname.match(/\/trilha\/([a-zA-Z0-9_-]+)/);
      const trilhaId = qTrilhaId || (pathMatch ? pathMatch[1] : undefined);
      const code = url.searchParams.get("code")?.toUpperCase() || undefined;
      return { trilhaId, code, isUrl: true };
    } catch {
      // ignore invalid url
    }
  }

  if (trimmed.toUpperCase().startsWith("ESTUDEMY:")) {
    const parts = trimmed.split(":");
    if (parts.length >= 3) {
      return { trilhaId: parts[1], code: parts[2].toUpperCase(), isUrl: false };
    }
    if (parts.length === 2) {
      const val = parts[1].toUpperCase();
      return val.startsWith("TRL-")
        ? { code: val, isUrl: false }
        : { trilhaId: val, isUrl: false };
    }
  }

  if (trimmed.toUpperCase().startsWith("TRL-") || trimmed.length === 10) {
    return { code: trimmed.toUpperCase(), isUrl: false };
  }

  if (/^[a-fA-F0-9]{24}$/.test(trimmed)) {
    return { trilhaId: trimmed, isUrl: false };
  }

  return { code: trimmed.toUpperCase(), isUrl: false };
}
