import { apiFetch, apiError } from "../../utils/apiFetch";
// React hooks
import React, { useState, useEffect } from "react";

// Navigatie tussen pagina’s
import { useNavigate } from "react-router-dom";

// Iconen
import {
  FiGlobe,
  FiLock,
  FiLayers,
  FiHeart,
  FiX,
  FiUser,
  FiBook,
  FiCalendar
} from "react-icons/fi";

// Sidebar component
import UserSideNav from "../../components/UserSideNav";

// CSS
import "../../styles/pages/user/MySets.css";

// Component: Mijn flashcard sets
export default function MySets() {

  // Navigatie functie
  const navigate = useNavigate();

  // Alle sets van de gebruiker
  const [sets, setSets] = useState([]);

  // Laadstatus
  const [loading, setLoading] = useState(true);

  // Foutmelding
  const [error, setError] = useState("");

  // ID van open ⋮ menu
  const [openMenuId, setOpenMenuId] = useState(null);

  // Info modal zichtbaar of niet
  const [showInfoModal, setShowInfoModal] = useState(false);

  // Geselecteerde set info
  const [infoSet, setInfoSet] = useState(null);

  // Laadstatus van modal
  const [infoLoading, setInfoLoading] = useState(false);

  // Haalt sets op bij laden van pagina
  useEffect(() => {
    fetchMySets();
  }, []);

  // Haalt alle sets van de gebruiker op
  async function fetchMySets() {
    try {
      const token = localStorage.getItem("token");

      const response = await apiFetch(
        "http://localhost:3000/api/flashcard-sets/my",
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!response.ok) {
        throw new Error("Kon sets niet ophalen");
      }

      const data = await response.json();
      setSets(data);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Opent/sluit het ⋮ menu
  const toggleMenu = (id) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
  };

  // Wisselt set tussen privé en community
  const toggleVisibility = async (setId) => {
    const token = localStorage.getItem("token");

    const res = await apiFetch(
      `http://localhost:3000/api/flashcard-sets/${setId}/visibility`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) return setError(apiError(res));

    fetchMySets();
  };

  // Verwijdert een set
  const deleteSet = async (setId) => {
    if (!window.confirm("Weet je zeker dat je deze set wil verwijderen?")) return;

    const token = localStorage.getItem("token");

    const res = await apiFetch(
      `http://localhost:3000/api/flashcard-sets/${setId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) return setError(apiError(res));

    fetchMySets();
  };

  // Haalt extra info van een set op voor modal
  async function fetchSetInfo(setId) {
    setInfoLoading(true);
    setShowInfoModal(true);

    try {
      const token = localStorage.getItem("token");

      const res = await apiFetch(
        `http://localhost:3000/api/flashcard-sets/${setId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!res.ok) throw new Error("Kon info niet laden");

      const data = await res.json();
      setInfoSet(data.set);

    } catch (err) {
      console.error(err);
      setInfoSet(null);
    } finally {
      setInfoLoading(false);
    }
  }

  return (
    <div className="dashboard-layout">

      {/* Sidebar */}
      <UserSideNav active="my-sets" />

      <main className="dashboard-main">

        {/* Pagina header */}
        <header className="dashboard-header">
          <h1>Mijn Sets</h1>
          <p>Bekijk en beheer al je flashcard sets</p>
        </header>

        <section className="mysets-section">

          {/* Titel + nieuwe set */}
          <div className="mysets-header">
            <h2>{sets.length} Sets</h2>
            <button
              className="btn manual-btn"
              onClick={() => navigate("/user/makeset")}
            >
              Nieuwe Set maken
            </button>
          </div>

          {/* Statusmeldingen */}
          {loading && <p>Laden...</p>}
          {error && <p className="error">{error}</p>}

          {!loading && !error && sets.length > 0 && (
            <p className="click-hint">Klik op een set voor meer info</p>
          )}

          {/* Sets grid */}
          <div className="mysets-grid">
            {sets.map((set) => (
              <div
                key={set.id}
                className="set-card clickable"
                onClick={() => fetchSetInfo(set.id)}
              >

                {/* ⋮ menu */}
                <div
                  className="set-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    className="menu-btn"
                    onClick={() => toggleMenu(set.id)}
                  >
                    ⋮
                  </button>

                  {openMenuId === set.id && (
                    <div className="menu-dropdown">
                      <button
                        onClick={() => {
                          setOpenMenuId(null);
                          navigate(`/user/sets/${set.id}/edit`);
                        }}
                      >
                        Bewerken
                      </button>

                      <button
                        onClick={async () => {
                          setOpenMenuId(null);
                          await toggleVisibility(set.id);
                        }}
                      >
                        {set.visibility === "community"
                          ? "Privé maken"
                          : "Delen"}
                      </button>

                      <button
                        className="danger"
                        onClick={async () => {
                          setOpenMenuId(null);
                          await deleteSet(set.id);
                        }}
                      >
                        Verwijderen
                      </button>
                    </div>
                  )}
                </div>

                {/* Set info */}
                <div className="set-card-header">
                  <span className={`visibility-tag ${set.visibility}`}>
                    {set.visibility === "community"
                      ? <><FiGlobe size={14} /> Community</>
                      : <><FiLock size={14} /> Privé</>}
                  </span>

                  {set.subject && (
                    <span className="subject-tag">{set.subject}</span>
                  )}
                </div>

                <h3>{set.title}</h3>
                <p>{set.description || "Geen beschrijving"}</p>

                {/* Footer */}
                <div className="set-card-footer">
                  <span className="cards-count">
                    <FiLayers size={14} /> {set.cardsCount} kaarten
                  </span>

                  <span className="likes">
                    <FiHeart size={14} /> {set.likes || 0}
                  </span>

                  <button
                    className="btn-study"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/flashcardset/${set.id}`);
                    }}
                  >
                    Studeren →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Info modal */}
        {showInfoModal && (
          <div
            className="modal-overlay"
            onClick={() => setShowInfoModal(false)}
          >
            <div
              className="modal-content info-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                className="modal-close"
                onClick={() => setShowInfoModal(false)}
              >
                <FiX />
              </button>

              {infoLoading ? (
                <p>Laden...</p>
              ) : infoSet ? (
                <>
                  <h2>{infoSet.title}</h2>
                  {infoSet.description && <p>{infoSet.description}</p>}

                  <div className="info-meta">
                    <span><FiLayers /> {infoSet.cardsCount} kaarten</span>
                    <span><FiHeart /> {infoSet.likeCount || 0} likes</span>
                    {infoSet.createdAt && (
                      <span>
                        <FiCalendar />{" "}
                        {new Date(infoSet.createdAt).toLocaleDateString("nl-BE")}
                      </span>
                    )}
                  </div>

                  <button
                    className="btn-study"
                    onClick={() =>
                      navigate(`/flashcardset/${infoSet.id}`)
                    }
                  >
                    Start Studeren
                  </button>
                </>
              ) : (
                <p>Kon info niet laden.</p>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
