// React hook voor state
import { useState } from "react";

// Hook om te navigeren tussen pagina’s
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../../utils/apiFetch";

// CSS voor deze pagina
import "../../styles/pages/user/AIGenerateSet.css";

// Basis URL voor AI API
const API_BASE = "http://localhost:3000/api/ai";

// Component voor AI flashcards genereren
export default function AIGenerateSet() {

  // Navigatie functie
  const navigate = useNavigate();

  // Geselecteerd PDF bestand
  const [file, setFile] = useState(null);

  // Naam van het bestand (voor UI)
  const [fileName, setFileName] = useState("");

  // Geeft aan of AI bezig is
  const [loading, setLoading] = useState(false);

  // Gegeneerde flashcards
  const [flashcards, setFlashcards] = useState([]);

  // Foutmelding
  const [error, setError] = useState("");

  // Wordt uitgevoerd wanneer gebruiker een bestand kiest
  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0]; // Eerste gekozen bestand
    setFile(selectedFile);                  // Bestand opslaan
    setFileName(selectedFile ? selectedFile.name : ""); // Naam tonen
  };

  // Start het AI-generatieproces
  const handleGenerate = async () => {
    if (!file || loading) return; // Stop als geen bestand of al bezig
    const token = localStorage.getItem("token");
    if (!token) return navigate("/login", { replace: true });
    const headers = { Authorization: `Bearer ${token}` };

    setLoading(true);   // Laadstatus aan
    setError("");       // Oude fouten wissen
    setFlashcards([]);  // Oude resultaten wissen

    try {
      // FormData voor PDF upload
      const formData = new FormData();
      formData.append("pdf", file); // PDF toevoegen

      // Stap 1: PDF → tekst
      const pdfRes = await apiFetch(`${API_BASE}/pdf-to-text`, {
        method: "POST",
        headers,
        body: formData,
      });

      if (!pdfRes.ok) throw new Error("PDF verwerken mislukt");

      // Tekst uit PDF response halen
      const { text } = await pdfRes.json();

      // Stap 2: tekst → flashcards (AI)
      const aiRes = await apiFetch(`${API_BASE}/generate-flashcards`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (aiRes.status === 504) throw new Error("Genereren duurde te lang. Probeer opnieuw.");
      if (!aiRes.ok) throw new Error("AI generatie mislukt");

      // Flashcards uit AI response halen
      const aiData = await aiRes.json();
      setFlashcards(aiData.flashcards || []);

    } catch (err) {
      setError(err.message); // Fout tonen
      setFile(null);         // Bestand resetten
      setFileName("");       // Bestandsnaam resetten
    } finally {
      setLoading(false);     // Laadstatus uit
    }
  };

  return (
    <div className="ai-generate-page">
      <div className="ai-container">

        {/* Terug naar dashboard */}
        <button
          className="ai-back-btn"
          onClick={() => navigate("/user/dashboard")}
        >
          ← Terug naar dashboard
        </button>

        {/* Pagina titel */}
        <h1 className="ai-title">AI Flashcards via PDF</h1>

        {/* PDF upload gedeelte */}
        <div className="ai-upload">
          <input
            type="file"                     // Bestandstype
            accept="application/pdf"        // Enkel PDF
            onChange={handleFileChange}     // File handler
            id="pdf-upload"
            hidden                          // Verbergt input
          />

          {/* Klikbare label voor upload */}
          <label htmlFor="pdf-upload" className="ai-file-label">
            Kies PDF bestand
          </label>

          {/* Toon gekozen bestandsnaam */}
          <span className="ai-file-name">
            {fileName || "Geen bestand gekozen"}
          </span>

          {/* Start AI generatie */}
          <button onClick={handleGenerate} disabled={loading || !file}>
            {loading ? "Bezig..." : "Genereer Flashcards"}
          </button>
        </div>

        {/* Foutmelding tonen */}
        {error && <p className="ai-error">{error}</p>}

        {/* Resultaten tonen als er flashcards zijn */}
        {flashcards.length > 0 && (
          <>
            <h2 className="ai-subtitle">Gegenereerde flashcards</h2>

            <div className="ai-results">
              {flashcards.map((card, i) => (
                <div key={i} className="ai-card">
                  <strong>Vraag</strong>
                  <p>{card.question}</p>

                  <strong>Antwoord</strong>
                  <p>{card.answer}</p>
                </div>
              ))}
            </div>

            {/* Gebruik flashcards in nieuwe set */}
            <button
              className="ai-use-btn"
              onClick={() =>
                navigate("/user/makeset", { state: { flashcards } })
              }
            >
              Gebruik deze kaarten
            </button>
          </>
        )}
      </div>
    </div>
  );
}
