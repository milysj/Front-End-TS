/**
 * adaptiveRecommendationService.ts (Web)
 * Motor de registro de sessões de quiz/batalha e recomendação adaptativa via localStorage.
 */

export type DificuldadeAlvo = "Facil" | "Medio" | "Dificil";

export interface UserPerformanceSession {
  trilhaId?: string;
  faseId?: string;
  acertos: number;
  erros: number;
  vitoria: boolean;
  dificuldade?: string;
  timestamp: number;
}

const STORAGE_KEY_PERFORMANCE = "estudemy_ml_performance_sessions";

function getStoredSessions(): UserPerformanceSession[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PERFORMANCE);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveStoredSessions(sessions: UserPerformanceSession[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY_PERFORMANCE,
      JSON.stringify(sessions.slice(-50))
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function registrarSessaoQuiz(dados: {
  trilhaId?: string;
  faseId?: string;
  acertos: number;
  erros: number;
  vitoria: boolean;
  dificuldade?: string;
}): Promise<void> {
  try {
    const sessions = getStoredSessions();
    sessions.push({
      trilhaId: dados.trilhaId,
      faseId: dados.faseId,
      acertos: Math.max(0, dados.acertos),
      erros: Math.max(0, dados.erros),
      vitoria: !!dados.vitoria,
      dificuldade: dados.dificuldade,
      timestamp: Date.now(),
    });
    saveStoredSessions(sessions);
  } catch {
    // ignore
  }
}

