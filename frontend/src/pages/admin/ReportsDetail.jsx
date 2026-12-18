import { apiFetch, apiError, readApiJson } from "../../utils/apiFetch";
import { useNavigate, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import AdminSideNav from "../../components/AdminSideNav";

import "../../styles/pages/admin/ReportsDetail.css";

export default function ReportsDetail() {

  const navigate = useNavigate();

  const { id } = useParams();

  // State: de geselecteerde melding (report details)
  const [report, setReport] = useState(null);

  // State: laadstatus van de melding
  const [loading, setLoading] = useState(true);

  // State: foutmelding bij het ophalen van de melding
  const [error, setError] = useState(null);

  // State: tekst die admin kan invullen om een waarschuwing te sturen
  const [warningText, setWarningText] = useState("");

  // ===== FLASHCARDS STATE =====

  // State: lijst met flashcards van de gerapporteerde set
  const [flashcards, setFlashcards] = useState([]);

  // State: laadstatus van flashcards
  const [flashcardsLoading, setFlashcardsLoading] = useState(false);

  // State: foutmelding bij flashcards ophalen
  const [flashcardsError, setFlashcardsError] = useState(null);

  // Token ophalen uit localStorage (voor Authorization header)
  const token = localStorage.getItem("token");

  // ===== MELDING (REPORT) OPHALEN =====
  // Wordt uitgevoerd bij openen van de pagina of wanneer id/token wijzigt
  useEffect(() => {
    // Start loading
    setLoading(true);

    // API call om melding details op te halen
    apiFetch(`http://localhost:3000/api/admin/reports/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(readApiJson)
      // Report data in state zetten
      .then(setReport)
      // Fout opslaan in state
      .catch((e) => setError(e.message))
      // Loading stoppen (altijd)
      .finally(() => setLoading(false));
  }, [id, token]);

  // ===== FLASHCARDS OPHALEN VOOR DEZE MELDING =====
  useEffect(() => {

    // Als er geen id is, niets doen
    if (!id) return;

    // Flashcards loading starten + fout resetten
    setFlashcardsLoading(true);
    setFlashcardsError(null);

    // API call om flashcards van de set op te halen
    apiFetch(`http://localhost:3000/api/admin/reports/${id}/flashcards`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(readApiJson)
      // Flashcards opslaan
      .then(setFlashcards)
      // Fout opslaan
      .catch((e) => setFlashcardsError(e.message))
      // Flashcards loading stoppen
      .finally(() => setFlashcardsLoading(false));
  }, [id, token]);

  // ===== ACTIES VOOR ADMIN =====

  // Melding sluiten (melding was niet terecht)
  const closeReport = async () => {
    const res = await apiFetch(`http://localhost:3000/api/admin/reports/${id}/close`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) return setError(apiError(res));
    // Terug naar overzicht
    navigate("/admin/reports");
  };

 

  // Volledige flashcard set verwijderen
  const deleteSet = async () => {
    const res = await apiFetch(`http://localhost:3000/api/admin/reports/${id}/delete-set`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) return setError(apiError(res));
    // Terug naar overzicht
    navigate("/admin/reports");
  };

  // Waarschuwing sturen naar de gebruiker (met warningText als message)
  const sendWarning = async () => {
    const res = await apiFetch(`http://localhost:3000/api/admin/reports/${id}/warn`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      // Body met boodschap die admin heeft ingevuld
      body: JSON.stringify({ message: warningText }),
    });

    if (!res.ok) return setError(apiError(res));
    // Tekstveld leegmaken
    setWarningText("");

    // Feedback popup tonen
    alert("Waarschuwing verstuurd!");
  };

  return (
    <div className="admin-layout">

      {/* Sidebar links */}
      <AdminSideNav />

      <main className="admin-content report-detail">

        {/* Loading state voor report */}
        {loading && <div className="no-reports">Laden...</div>}

        {/* Error state voor report */}
        {error && <div className="no-reports">Fout: {error}</div>}

        {/* Alleen tonen wanneer report data aanwezig is */}
        {report && (
          <>
            {/* Terugknop naar het overzicht */}
            <button
              className="back-link"
              onClick={() => navigate("/admin/reports")}
            >
              ← Terug naar meldingen
            </button>

            {/* Pagina titel */}
            <h1 className="page-title">Melding bekijken</h1>
            <p className="page-subtitle">
              Beoordeel of deze melding terecht is
            </p>

            {/* Report info kaart */}
            <section className="card report-info">
              <div className="info-grid">
                <div>
                  <label>Gerapporteerde set</label>
                  <span>{report?.set_title}</span>
                </div>
                <div>
                  <label>Gerapporteerd door</label>
                  <span>{report?.reported_by}</span>
                </div>
                <div>
                  <label>Reden</label>
                  <span>{report?.reason}</span>
                </div>
                <div>
                  <label>Datum</label>
                  <span>
                    {new Date(report?.created_at).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </section>

            {/* Compacte flashcards preview */}
            <section className="card flashcards">
              <div className="flashcards-header">
                <h2>Flashcards set</h2>

                {/* Bovenaan tonen we meta info afhankelijk van loading/error */}
                <span className="flashcards-meta">
                  {flashcardsLoading
                    ? "Laden..."
                    : flashcardsError
                    ? "Kon flashcards niet laden"
                    : `${flashcards.length} kaart(en) getoond`}
                </span>
              </div>

              {/* Flashcards foutmelding */}
              {flashcardsError && (
                <div className="flashcards-empty">
                  Fout: {flashcardsError}
                </div>
              )}

              {/* Geen flashcards gevonden */}
              {!flashcardsLoading &&
                !flashcardsError &&
                flashcards.length === 0 && (
                  <div className="flashcards-empty">
                    Geen flashcards gevonden voor deze set.
                  </div>
                )}

              {/* Flashcards lijst tonen */}
              {!flashcardsLoading &&
                !flashcardsError &&
                flashcards.length > 0 && (
                  <div className="flashcards-list">
                    {flashcards.map((card) => (
                      <div key={card.id} className="flashcard-row">
                        <div className="flashcard-cell">
                          <label>Vraag</label>
                          <p className="flashcard-text">
                            {card.question}
                          </p>
                        </div>

                        <div className="flashcard-cell">
                          <label>Antwoord</label>
                          <p className="flashcard-text">
                            {card.answer}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </section>

            {/* Actie-sectie */}
            <section className="actions">
              <div className="card action-card">
                <h3>✕ Melding niet terecht</h3>

                {/* Melding sluiten */}
                <button className="btn neutral" onClick={closeReport}>
                  Melding sluiten
                </button>
              </div>

              <div className="card action-card danger">
                <h3>✓ Melding terecht</h3>

                {/* Waarschuwen / modereren acties */}
                <button className="btn warning" onClick={sendWarning}>
                  ⚠ Waarschuwing sturen
                </button>
                <button className="btn delete" onClick={deleteSet}>
                  🗑 Set verwijderen
                </button>

                {/* Waarschuwing tekstbox */}
                <div className="warning-box">
                  <h4>Gebruiker waarschuwen</h4>
                  <p>
                    Stuur een waarschuwing naar Jan Kevin.
                    Geef een duidelijke reden.
                  </p>

                  {/* Input textarea voor waarschuwing */}
                  <textarea
                    placeholder="Reden voor waarschuwing..."
                    value={warningText}
                    onChange={(e) => setWarningText(e.target.value)}
                  />

                  {/* Actieknoppen binnen warning-box */}
                  <div className="warning-actions">
                    {/* Deze knop doet momenteel niets (geen onClick) */}
                    <button className="btn neutral">Annuleren</button>

                    {/* Versturen van waarschuwing */}
                    <button className="btn send" onClick={sendWarning}>
                      Versturen
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}