export type SdcPhase = "upcoming" | "ongoing" | "ended";

/**
 * Fase da edição mais recente da SDC.
 * Assim como no Countdown, o evento dura 6 dias (segunda a sábado) e termina à meia-noite do domingo.
 */
export function getSdcPhase(startDate: string, now: Date = new Date()): SdcPhase {
  const start = new Date(startDate);
  if (isNaN(start.getTime())) return "ended";

  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  end.setHours(0);

  if (now.getTime() < start.getTime()) return "upcoming";
  if (now.getTime() <= end.getTime()) return "ongoing";

  return "ended";
}
