// API-adres van de lokale Ollama AI
const OLLAMA_URL = "http://localhost:11434/api/generate";
const OLLAMA_TIMEOUT_MS = 30_000;

// Maakt tekst proper zonder structuur te breken
export function cleanText(text) {
  return String(text)          // Zorgt dat het altijd tekst is
    .replace(/\r/g, "")        // Verwijdert \r (Windows newlines)
    .replace(/[ \t]+/g, " ")   // Meerdere spaties → 1 spatie
    .trim();                   // Spaties voor/achter weg
}

// Controleert of er VRAAG en ANTWOORD in de tekst staan
function hasQA(text) {
  return text.includes("VRAAG:") && text.includes("ANTWOORD:");
}

// Haalt flashcards uit VRAAG/ANTWOORD-tekst
function extractFlashcardsFromQA(text) {

  // Regex om vraag en antwoord te vinden
  const regex =
    /VRAAG:\s*([\s\S]*?)\s*ANTWOORD:\s*([\s\S]*?)(?=\s*VRAAG:|$)/gi;

  const cards = [];            // Opslag voor flashcards
  let match;                   // Huidige regex-match

  // Blijft zoeken tot geen match meer is
  while ((match = regex.exec(text)) !== null) {
    const question = match[1].trim(); // Vraag
    const answer = match[2].trim();   // Antwoord

    if (!question || !answer) continue; // Lege overslaan

    cards.push({ question, answer });  // Kaart toevoegen
  }

  if (cards.length === 0) {    // Geen kaarten gevonden
    throw new Error("Geen geldige QA-paren");
  }

  return cards.slice(0, 8);    // Max 8 kaarten
}

// Probeert AI-output veilig om te zetten naar JSON
function parseAIJson(raw) {
  if (!raw) throw new Error("Geen AI-antwoord");

  try {
    return JSON.parse(raw);    // Normaal parsen
  } catch {
    const match = raw.match(/\[[\s\S]*\]/); // Alleen array pakken
    if (!match) throw new Error("Geen geldige JSON");
    return JSON.parse(match[0]); // Array parsen
  }
}

// Maakt AI-flashcards correct en bruikbaar
function cleanAIFlashcards(cards) {
  if (!Array.isArray(cards)) throw new Error("Geen array");

  const cleaned = cards
    .map(c => ({
      question: String(c.question || "").trim(), // Vraag opschonen
      answer: String(c.answer || "").trim(),     // Antwoord opschonen
    }))
    .filter(c => c.question && c.answer)         // Lege weg
    .filter(c => c.question !== c.answer)        // Dubbele weg
    .filter(c => !/wat betekent/i.test(c.question)); // Simpel weg

  if (cleaned.length < 2) throw new Error("Te weinig kaarten");

  return cleaned.slice(0, 8);  // Max 8 kaarten
}

// Hoofdfunctie die flashcards maakt
export async function generateFlashcardsFromText(text) {

  const cleanedText = cleanText(text); // Tekst opschonen

  if (cleanedText.length < 30) {       // Te korte tekst
    throw new Error("Te weinig tekst");
  }

  // Als er al VRAAG/ANTWOORD is → geen AI
  if (hasQA(cleanedText)) {
    return extractFlashcardsFromQA(cleanedText);
  }

  const MAX_CHARS = 3500;              // Max lengte voor AI
  const limitedText =
    cleanedText.slice(0, MAX_CHARS);   // Tekst inkorten

  const prompt = `Maak flashcards:\n${limitedText}`; // AI-prompt

  const signal = AbortSignal.timeout(OLLAMA_TIMEOUT_MS);
  const response = await fetch(OLLAMA_URL, {
    signal,
    method: "POST",                    // POST request
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "llama3.2",               // AI-model
      prompt,                          // Inhoud
      stream: false,                   // Geen stream
      options: {
        temperature: 0.1,              // Weinig creativiteit
        num_predict: 600,              // Max output
      },
    }),
  });

  if (!response.ok) {                  // Serverfout
    throw new Error("Ollama fout");
  }

  // Ook als alleen de headers binnen zijn, geldt dezelfde deadline voor de inhoud.
  const data = await response.json().catch(error => {
    signal.throwIfAborted();
    throw error;
  });
  const parsed = parseAIJson(data.response); // JSON maken

  return cleanAIFlashcards(parsed);    // Resultaat opschonen
}
