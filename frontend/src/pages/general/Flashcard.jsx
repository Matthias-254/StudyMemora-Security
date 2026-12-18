import { apiFetch, apiError } from "../../utils/apiFetch";
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import "../../styles/pages/general/Flashcard.css";

export default function Flashcard() {

  // setId uit de URL (bv. /flashcardset/12)
  const { setId } = useParams();

  // Navigatie functie (bv. navigate(-1) = terug)
  const navigate = useNavigate();

  // ===== FLASHCARD STATE =====

  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isOwner, setIsOwner] = useState(false); // Is ingelogde user de eigenaar?

  // Check of user ingelogd is
  const isLoggedIn = !!localStorage.getItem("token");

  // ===== REPORT STATE =====

  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportMessage, setReportMessage] = useState("");
  const [reportStatus, setReportStatus] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bij wijzigen van setId → flashcards ophalen
  useEffect(() => {
    fetchFlashcards();
  }, [setId]);

  // ===== FLASHCARDS OPHALEN =====
  async function fetchFlashcards() {
    try {
      // Token ophalen (auth)
      const token = localStorage.getItem("token");

      // User data ophalen om owner check te doen
      const userData = localStorage.getItem("user");
      const currentUserId = userData ? JSON.parse(userData).id : null;

      // API call om set + cards op te halen
      const res = await apiFetch(
        `http://localhost:3000/api/flashcard-sets/${setId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Als response niet OK is → error
      if (!res.ok) throw new Error(apiError(res));

      // JSON data uitlezen
      const data = await res.json();

      // Cards opslaan in state
      setCards(data.cards);

      // Check of ingelogde user de eigenaar is van deze set
      // (set.ownerId of set.owner_id afhankelijk van backend response)
      if (currentUserId && data.set) {
        const ownerId = data.set.ownerId || data.set.owner_id;
        setIsOwner(currentUserId === ownerId);
      }
    } catch (err) {
      // Fout opslaan zodat UI dit kan tonen
      setError(err.message);
    } finally {
      // Loading stoppen (altijd)
      setLoading(false);
    }
  }

  // Huidige kaart op basis van index
  const currentCard = cards[currentIndex];

  // ===== NAVIGATIE: VOLGENDE KAART =====
  function nextCard() {

    // Enkel als we niet al op de laatste kaart zitten
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);

      // Kaart terug naar voorkant
      setFlipped(false);

      // Report form sluiten bij nieuwe kaart
      setShowReportForm(false);
    }
  }

  // ===== NAVIGATIE: VORIGE KAART =====
  function prevCard() {

    // Enkel als we niet al op de eerste kaart zitten
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);

      // Kaart terug naar voorkant
      setFlipped(false);

      // Report form sluiten bij nieuwe kaart
      setShowReportForm(false);
    }
  }

  // ===== REPORT INDIENEN =====
  async function submitReport() {

    // Validatie: reden is verplicht
    if (!reportReason) {
      setReportStatus("Kies een reden.");
      return;
    }

    // Submit state aanzetten
    setIsSubmitting(true);

    // Status resetten
    setReportStatus(null);

    try {
      // Token ophalen
      const token = localStorage.getItem("token");

      // Niet ingelogd check
      if (!token) {
        setReportStatus("Je moet ingelogd zijn om te rapporteren.");
        setIsSubmitting(false);
        return;
      }

      // Bericht opbouwen: reden + optioneel extra uitleg
      const message =
        reportReason +
        (reportMessage.trim() ? ` - ${reportMessage.trim()}` : "");

      // POST request naar reports endpoint
      const res = await apiFetch("http://localhost:3000/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          // setId als nummer meesturen
          setId: Number(setId),
          message,
        }),
      });

      // Als response niet OK is → error triggeren
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Rapporteren mislukt");
      }

      // Succes status zetten
      setReportStatus("success");

      // Form na korte delay sluiten + resetten
      setTimeout(() => {
        setShowReportForm(false);
        setReportReason("");
        setReportMessage("");
        setReportStatus(null);
      }, 1500);
    } catch (err) {
      // Error status zetten met bericht
      setReportStatus(err.message || "Er ging iets mis");
    } finally {
      // Submit state uitzetten
      setIsSubmitting(false);
    }
  }

  // ===== UI STATES =====

  // Loading UI
  if (loading) {
    return <div className="loading-container">Flashcards laden...</div>;
  }

  // Error UI (met terugknop)
  if (error) {
    return (
      <div className="flashcard-page">
        <button className="back-btn" onClick={() => navigate(-1)}>
          ← Terug
        </button>
        <p>{error}</p>
      </div>
    );
  }

  // ===== MAIN RENDER =====
  return (
    <div className="flashcard-page">

      {/* Header met terugknop + progress */}
      <div className="flashcard-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          ← Terug
        </button>
        <div className="progress-indicator">
          Kaart {currentIndex + 1} van {cards.length}
        </div>
      </div>

      <div className="flashcard-main-content">
        <div className="flashcard-container-wrapper">

          {/* Flashcard container: klik om te flippen */}
          <div
            className={`flashcard ${flipped ? "flipped" : ""}`}
            onClick={() => setFlipped(!flipped)}
          >
            {/* ===== VOORKANT ===== */}
            <div className="flashcard-face front">

              {/* Rapporteren knop: alleen tonen als ingelogd EN niet eigenaar */}
              {isLoggedIn && !isOwner && (
                <button
                  className="report-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowReportForm(true);
                  }}
                >
                  Rapporteren
                </button>
              )}

              <div className="card-label">Vraag</div>
              <div className="card-content">{currentCard?.question}</div>
              <div className="hint">Klik om te draaien</div>
            </div>

            {/* ===== ACHTERKANT ===== */}
            <div className="flashcard-face back">

              {/* Rapporteren knop: alleen tonen als ingelogd EN niet eigenaar */}
              {isLoggedIn && !isOwner && (
                <button
                  className="report-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowReportForm(true);
                  }}
                >
                  Rapporteren
                </button>
              )}

              <div className="card-label">Antwoord</div>
              <div className="card-content">{currentCard?.answer}</div>
              <div className="hint">Klik om te draaien</div>
            </div>
          </div>

          {/* Navigatie knoppen onder de kaart */}
          <div className="navigation-buttons">
            <button
              className="nav-btn prev"
              onClick={prevCard}
              disabled={currentIndex === 0}
            >
              ← Vorige
            </button>

            {/* Kleine progress indicator */}
            <span>{currentIndex + 1} / {cards.length}</span>

            <button
              className="nav-btn next"
              onClick={nextCard}
              disabled={currentIndex === cards.length - 1}
            >
              Volgende →
            </button>
          </div>
        </div>

        {/* ===== REPORT FORM OVERLAY ===== */}
        {showReportForm && (
          <>
            {/* Overlay om buiten de modal te klikken en te sluiten */}
            <div
              className="report-overlay"
              onClick={() => setShowReportForm(false)}
            />

            {/* Form panel */}
            <div className="report-form-panel">

              {/* Dropdown met reden */}
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
              >
                <option value="">Selecteer reden</option>
                <option value="Onjuiste inhoud">Onjuiste inhoud</option>
                <option value="Aanstootgevend">Aanstootgevend</option>
                <option value="Spam">Spam</option>
              </select>

              {/* Extra bericht (optioneel) */}
              <textarea
                placeholder="Extra uitleg (optioneel)"
                value={reportMessage}
                onChange={(e) => setReportMessage(e.target.value)}
              />

              {/* Status melding */}
              {reportStatus && reportStatus !== "success" && (
                <p className="report-error">{reportStatus}</p>
              )}
              {reportStatus === "success" && (
                <p className="report-success">Rapport verzonden!</p>
              )}

              {/* Verzenden knop: disabled tijdens submit */}
              <button onClick={submitReport} disabled={isSubmitting}>
                {isSubmitting ? "Bezig..." : "Versturen"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}