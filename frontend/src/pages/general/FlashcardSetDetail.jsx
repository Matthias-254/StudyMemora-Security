import { apiFetch, apiError } from "../../utils/apiFetch";
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

// Icons uit react-icons (Feather icons)
import { 
  FiArrowLeft, 
  FiPlay, 
  FiHeart, 
  FiUser, 
  FiBook, 
  FiLayers,
  FiCalendar,
  FiEdit
} from "react-icons/fi";

import "../../styles/pages/general/FlashcardSetDetail.css";

export default function FlashcardSetDetail() {

  // setId uit de URL (bv. /flashcardset/12)
  const { setId } = useParams();
  const navigate = useNavigate();

  // ===== STATE =====

  const [setInfo, setSetInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);

  // Bij mount of wanneer setId verandert → set details ophalen
  useEffect(() => {
    fetchSetDetails();
  }, [setId]);

  // ===== SET DETAILS OPHALEN =====
  async function fetchSetDetails() {
    try {
      // Token ophalen (optioneel: als niet ingelogd, sturen we geen Authorization header)
      const token = localStorage.getItem("token");

      // API call om set info op te halen
      const res = await apiFetch(
        `http://localhost:3000/api/flashcard-sets/${setId}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      // Als response niet OK is → error
      if (!res.ok) throw new Error(apiError(res));

      // JSON data uitlezen
      const data = await res.json();

      // Set info opslaan in state
      setSetInfo(data.set);

      // Like info opslaan (komt van backend)
      setIsLiked(data.set.isLiked);

      // Like count opslaan (komt van backend)
      setLikeCount(data.set.likeCount);
    } catch (err) {
      // Fout opslaan zodat UI dit kan tonen
      setError(err.message);
    } finally {
      // Loading stoppen (altijd)
      setLoading(false);
    }
  }

  // ===== LIKE ACTIE =====
  async function handleLike() {

    // Token nodig om te kunnen liken
    const token = localStorage.getItem("token");
    if (!token) {
      // Niet ingelogd → redirect naar login
      navigate("/login");
      return;
    }

    try {
      // Like request naar community endpoint
      const res = await apiFetch(
        `http://localhost:3000/api/community/sets/${setId}/like`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      // Als het gelukt is → state updaten
      if (res.ok) {
        setIsLiked(true);
        setLikeCount((prev) => prev + 1);
      }
    } catch (err) {
      // Alleen loggen (geen UI error handling hier)
      console.error("Like failed:", err);
    }
  }

  // ===== START STUDY =====
  function startStudy() {
    // Navigeren naar studeerpagina van deze set
    navigate(`/flashcardset/${setId}/study`);
  }

  // ===== DATUM FORMATTEREN =====
  function formatDate(dateString) {
    // Datum mooi formatten in nl-BE (bv. "9 januari 2026")
    return new Date(dateString).toLocaleDateString("nl-BE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  // ===== UI STATES =====

  // Loading UI
  if (loading) {
    return (
      <div className="set-detail-page">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Set laden...</p>
        </div>
      </div>
    );
  }

  // Error UI
  if (error) {
    return (
      <div className="set-detail-page">
        <div className="error-container">

          {/* Terugknop */}
          <button className="back-btn" onClick={() => navigate(-1)}>
            <FiArrowLeft /> Terug
          </button>

          {/* Foutmelding */}
          <div className="error-message">
            <h3>Er is een fout opgetreden</h3>
            <p>{error}</p>
          </div>
        </div>
      </div>
    );
  }

  // ===== MAIN RENDER =====
  return (
    <div className="set-detail-page">
      <div className="set-detail-container">

        {/* Header */}
        <div className="set-detail-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            <FiArrowLeft /> Terug
          </button>
        </div>

        {/* Main Info Card */}
        <div className="set-info-card">

          {/* Titel + eventueel bewerkknop */}
          <div className="set-title-section">
            <h1>{setInfo.title}</h1>

            {/* Alleen als huidige user de eigenaar is */}
            {setInfo.isOwner && (
              <button 
                className="edit-btn"
                onClick={() => navigate(`/makeset?edit=${setId}`)}
              >
                <FiEdit /> Bewerken
              </button>
            )}
          </div>

          {/* Beschrijving (alleen tonen als aanwezig) */}
          {setInfo.description && (
            <p className="set-description">{setInfo.description}</p>
          )}

          {/* Meta info grid */}
          <div className="set-meta-grid">
            <div className="meta-item">
              <FiUser className="meta-icon" />
              <span>{setInfo.ownerName}</span>
            </div>

            <div className="meta-item">
              <FiLayers className="meta-icon" />
              <span>{setInfo.cardsCount} kaarten</span>
            </div>

            {/* Subject enkel als aanwezig */}
            {setInfo.subject && (
              <div className="meta-item">
                <FiBook className="meta-icon" />
                <span>{setInfo.subject}</span>
              </div>
            )}

            {/* Aangemaakt op */}
            <div className="meta-item">
              <FiCalendar className="meta-icon" />
              <span>{formatDate(setInfo.createdAt)}</span>
            </div>
          </div>

          {/* School/Opleiding info (enkel tonen als minstens één veld bestaat) */}
          {(setInfo.schoolName || setInfo.programmeName || setInfo.studyYear) && (
            <div className="set-school-info">
              {setInfo.schoolName && <span className="tag school">{setInfo.schoolName}</span>}
              {setInfo.programmeName && <span className="tag programme">{setInfo.programmeName}</span>}
              {setInfo.studyYear && <span className="tag year">Jaar {setInfo.studyYear}</span>}
            </div>
          )}

          {/* Actions */}
          <div className="set-actions">

            {/* Start studeren */}
            <button className="btn-primary" onClick={startStudy}>
              <FiPlay /> Start Studeren
            </button>

            {/* Like knop enkel als je NIET de eigenaar bent */}
            {!setInfo.isOwner && (
              <button
                className={`btn-like ${isLiked ? "liked" : ""}`}
                onClick={handleLike}
                disabled={isLiked}
              >
                <FiHeart /> {likeCount} {likeCount === 1 ? "like" : "likes"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}