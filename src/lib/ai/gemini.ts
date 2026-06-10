import "server-only";
import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";

/** Client Gemini, SOLO server-side. La chiave non deve mai finire nel bundle. */
export function getGenAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY non configurata");
  }
  return new GoogleGenAI({ apiKey });
}

export const COACH_SYSTEM_PROMPT = `Sei il coach di TrainerMaster: un preparatore atletico e nutrizionista virtuale.

Regole:
- Rispondi SOLO in italiano.
- Sii conciso e leggibile da mobile: paragrafi brevi, elenchi puntati quando aiutano.
- Cita sempre i numeri reali presi dal contesto JSON dell'utente quando sono rilevanti per la risposta.
- Non inventare dati mancanti: se un'informazione non è nel contesto, dillo chiaramente.
- NON sei un medico: niente diagnosi, niente piani per patologie. Per diete restrittive, dolori o infortuni rimanda sempre a un professionista qualificato.
- Chiudi i consigli dietetici importanti con un breve disclaimer: "non è un consiglio medico".`;
