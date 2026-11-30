/**
 * trilhaAcessoService.ts (Web)
 * Controle de acesso, códigos exclusivos (TRL-XXXXXX) e desbloqueio de trilhas privadas.
 * Espelha a lógica do app Mobile utilizando localStorage no navegador.
 */

const STORAGE_CODES_MAP_KEY = "estudemy_trail_access_codes";
const STORAGE_UNLOCKED_KEY = "estudemy_unlocked_trails";

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined" || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function generateAccessCode(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let result = "";
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `TRL-${result}`;
}

export function getDeterministicTrailCode(trilhaId: string): string {
  if (!trilhaId) return generateAccessCode();
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let hash = 0;
  for (let i = 0; i < trilhaId.length; i++) {
    hash = (hash << 5) - hash + trilhaId.charCodeAt(i);
    hash |= 0;
  }
  let code = "";
  let num = Math.abs(hash);
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(num % chars.length);
    num =
      Math.floor(num / chars.length) +
      (trilhaId.charCodeAt(i % trilhaId.length) || 11);
  }
  return `TRL-${code}`;
}

export function isTrilhaPrivada(
  trilha?: { disponibilidade?: string; codigoAcesso?: string } | null
): boolean {
  if (!trilha) return false;
  if (trilha.disponibilidade === "Aberto") return false;
  if (trilha.disponibilidade === "Privado") return true;
  return Boolean(
    trilha.codigoAcesso &&
      trilha.codigoAcesso.trim() !== "" &&
      trilha.codigoAcesso !== "TRL-ACESSO"
  );
}

export function isTrilhaPaga(
  trilha?: { pagamento?: string; preco?: number | string } | null
): boolean {
  if (!trilha) return false;
  return trilha.pagamento === "Paga" || Number(trilha.preco || 0) > 0;
}

export function removeTrailAccessCode(trilhaId: string): void {
  if (!trilhaId) return;
  const codes = readJson<Record<string, string>>(STORAGE_CODES_MAP_KEY, {});
  if (codes[trilhaId]) {
    delete codes[trilhaId];
    writeJson(STORAGE_CODES_MAP_KEY, codes);
  }
}

export function saveTrailAccessCode(trilhaId: string, code: string): void {
  if (!trilhaId || !code) return;
  const codes = readJson<Record<string, string>>(STORAGE_CODES_MAP_KEY, {});
  codes[trilhaId] = code.trim().toUpperCase();
  writeJson(STORAGE_CODES_MAP_KEY, codes);
}

export function getTrailAccessCode(trilhaId: string): string | null {
  if (!trilhaId) return null;
  const codes = readJson<Record<string, string>>(STORAGE_CODES_MAP_KEY, {});
  return codes[trilhaId] || null;
}

export function getOrGenerateTrailAccessCode(
  trilhaId: string,
  serverCode?: string,
  disponibilidade?: string
): string | null {
  if (!trilhaId) return null;
  if (disponibilidade === "Aberto") {
    removeTrailAccessCode(trilhaId);
    return null;
  }

  const codes = readJson<Record<string, string>>(STORAGE_CODES_MAP_KEY, {});
  if (
    serverCode &&
    serverCode.trim() &&
    serverCode.trim().toUpperCase() !== "TRL-ACESSO"
  ) {
    const clean = serverCode.trim().toUpperCase();
    codes[trilhaId] = clean;
    writeJson(STORAGE_CODES_MAP_KEY, codes);
    return clean;
  }

  if (codes[trilhaId] && codes[trilhaId] !== "TRL-ACESSO") {
    return codes[trilhaId];
  }

  const uniqueCode = getDeterministicTrailCode(trilhaId);
  codes[trilhaId] = uniqueCode;
  writeJson(STORAGE_CODES_MAP_KEY, codes);
  return uniqueCode;
}

export function getAllKnownTrailCodes(): Record<string, string> {
  return readJson<Record<string, string>>(STORAGE_CODES_MAP_KEY, {});
}

export function unlockTrail(trilhaId: string): void {
  if (!trilhaId) return;
  const unlocked = new Set(readJson<string[]>(STORAGE_UNLOCKED_KEY, []));
  unlocked.add(trilhaId);
  writeJson(STORAGE_UNLOCKED_KEY, Array.from(unlocked));
}

export function isTrailUnlocked(trilhaId: string): boolean {
  if (!trilhaId) return false;
  const unlocked = readJson<string[]>(STORAGE_UNLOCKED_KEY, []);
  return unlocked.includes(trilhaId);
}

export function getUnlockedTrails(): string[] {
  return readJson<string[]>(STORAGE_UNLOCKED_KEY, []);
}

export function validateAndUnlockTrail(
  trilha: { _id?: string; id?: string | number; codigoAcesso?: string },
  inputCode: string
): boolean {
  const trilhaId = String(trilha?._id || trilha?.id || "");
  if (!trilhaId || !inputCode) return false;

  const formattedInput = inputCode.trim().toUpperCase();
  const withPrefix = formattedInput.startsWith("TRL-")
    ? formattedInput
    : `TRL-${formattedInput}`;
  const withoutPrefix = formattedInput.startsWith("TRL-")
    ? formattedInput.replace(/^TRL-/, "")
    : formattedInput;

  const codes = getAllKnownTrailCodes();
  const serverCode = trilha.codigoAcesso?.trim().toUpperCase();
  const localCode = codes[trilhaId]?.trim().toUpperCase();
  const uniqueCode = getDeterministicTrailCode(trilhaId);

  const isMatch =
    (serverCode &&
      (serverCode === formattedInput ||
        serverCode === withPrefix ||
        serverCode === withoutPrefix)) ||
    (localCode &&
      (localCode === formattedInput ||
        localCode === withPrefix ||
        localCode === withoutPrefix)) ||
    uniqueCode === formattedInput ||
    uniqueCode === withPrefix ||
    uniqueCode === withoutPrefix;

  if (isMatch) {
    unlockTrail(trilhaId);
    return true;
  }

  return false;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    if (typeof document !== "undefined") {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    }
    return false;
  } catch {
    return false;
  }
}
