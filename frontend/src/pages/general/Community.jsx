import { apiFetch } from "../../utils/apiFetch";
import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

// Icons uit react-icons (Feather icons)
import { FiX, FiUser, FiLayers, FiBook, FiCalendar, FiHeart, FiSearch, FiSave } from "react-icons/fi";

import "../../styles/pages/general/Community.css";

import Navbar from "../../components/Navbar.jsx";
import Footer from "../../components/Footer.jsx";
import UserSideNav from "../../components/UserSideNav.jsx";

// API endpoints
const API_URL = "http://localhost:3000/api/community/sets";
const SAVED_SEARCHES_URL = "http://localhost:3000/api/saved-searches";

export default function Community() {

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // ===== LOGIN CHECK =====

  const [isLoggedIn, setIsLoggedIn] = useState(false);

  // User object (uit localStorage)
  const [user, setUser] = useState(null);

  // Lijst van scholen voor de filter dropdown
  const [schools, setSchools] = useState([]);

  // Check bij mount of er token + user data in localStorage staat
  useEffect(() => {
    const token = localStorage.getItem("token");
    const userData = localStorage.getItem("user");
    if (token && userData) {
      setIsLoggedIn(true);
      setUser(JSON.parse(userData));
    }
  }, []);

  // Scholen ophalen bij mount (voor de filter dropdown)
  useEffect(() => {
    async function fetchSchools() {
      try {
        const res = await fetch("http://localhost:3000/api/community/schools");
        if (!res.ok) throw new Error("Kon scholen niet laden");
        const data = await res.json();
        setSchools(data);
      } catch (err) {
        console.error(err);
      }
    }

    fetchSchools();
  }, []);

  // ===== STATE VOOR SETS + UI =====

  const [sets, setSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Zoekterm (initieel uit URL param "search")
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");

  // ===== FILTERS (initieel uit URL query params) =====

  const [schoolId, setSchoolId] = useState(searchParams.get("school_id") || "");
  const [studyYear, setStudyYear] = useState(searchParams.get("study_year") || "");
  const [programmeName, setProgrammeName] = useState(searchParams.get("programme_name") || "");
  const [courseName, setCourseName] = useState(searchParams.get("course_name") || "");

  // ===== SAVE SEARCH STATE =====

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveSearchName, setSaveSearchName] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  // ===== INFO MODAL STATE =====

  const [showInfoModal, setShowInfoModal] = useState(false);
  const [infoSet, setInfoSet] = useState(null);
  const [infoLoading, setInfoLoading] = useState(false);

  // ===== LIKE "BUSY" STATE =====
  // Set met setId's die momenteel "liking/unliking" bezig zijn
  // (om spammen / dubbelklikken te vermijden)
  const [likingIds, setLikingIds] = useState(new Set());

  // ===== SETS OPHALEN =====
  // Bij laden pagina en wanneer URL params veranderen → sets opnieuw ophalen
  useEffect(() => {
    fetchSets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Functie om sets op te halen met filters + search
  async function fetchSets() {
    try {
      setLoading(true);
      setError("");

      // Query params opbouwen voor API call
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.append("search", searchQuery.trim());
      if (schoolId) params.append("school_id", schoolId);
      if (studyYear) params.append("study_year", studyYear);
      if (programmeName.trim()) params.append("programme_name", programmeName.trim());
      if (courseName.trim()) params.append("course_name", courseName.trim());

      // URL bepalen (met of zonder query string)
      const url = params.toString() ? `${API_URL}?${params}` : API_URL;

      // Token meesturen als ingelogd zodat backend extra info kan geven (bv is_liked)
      const token = localStorage.getItem("token");
      const response = await apiFetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!response.ok) throw new Error("Kon sets niet ophalen");

      // Sets opslaan in state
      const data = await response.json();
      setSets(data);
    } catch (err) {
      // Fout opslaan voor UI
      setError(err.message || "Er is iets misgelopen");
    } finally {
      // Loading stoppen
      setLoading(false);
    }
  }

  // Form submit handler voor zoeken
  function handleSearch(e) {
    e.preventDefault();
    fetchSets();
  }

  // ===== INFO VOOR MODAL OPHALEN =====
  async function fetchSetInfo(setId) {
    // Modal openen en loading starten
    setInfoLoading(true);
    setShowInfoModal(true);

    try {
      const token = localStorage.getItem("token");

      // Detail info van flashcard set ophalen
      const res = await apiFetch(`http://localhost:3000/api/flashcard-sets/${setId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!res.ok) throw new Error("Kon info niet laden");

      const data = await res.json();

      // Enkel set object opslaan (data.set)
      setInfoSet(data.set);
    } catch (err) {
      console.error(err);
      // Reset info als er een fout is
      setInfoSet(null);
    } finally {
      // Loading stoppen
      setInfoLoading(false);
    }
  }

  // Check of er actieve filters of zoekterm is
  function hasActiveFilters() {
    return searchQuery.trim() || schoolId || studyYear || programmeName.trim() || courseName.trim();
  }

  // ===== ZOEKOPDRACHT OPSLAAN =====
  async function handleSaveSearch(e) {
    e.preventDefault();
    setSaveError("");
    setSaveSuccess("");

    // Validatie: naam moet ingevuld zijn
    if (!saveSearchName.trim()) {
      setSaveError("Geef je zoekopdracht een naam.");
      return;
    }

    try {
      const token = localStorage.getItem("token");

      // POST request naar saved searches endpoint
      const response = await apiFetch(SAVED_SEARCHES_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          // Opgeslagen naam
          name: saveSearchName.trim(),

          // Filters opslaan (of null indien leeg)
          school_id: schoolId || null,
          study_year: studyYear || null,
          programme_name: programmeName.trim() || null,
          course_name: courseName.trim() || null,

          // Zoekterm opslaan (title query)
          title_query: searchQuery.trim() || null,
        }),
      });

      // Als server fout geeft → foutbericht tonen
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Kon niet opslaan");
      }

      // Succes
      setSaveSuccess("Zoekopdracht opgeslagen!");
      setSaveSearchName("");

      // Modal automatisch sluiten na korte tijd
      setTimeout(() => {
        setShowSaveModal(false);
        setSaveSuccess("");
      }, 1500);
    } catch (err) {
      setSaveError(err.message);
    }
  }

  // ===== LIKE TOGGLE (LIKE/UNLIKE) =====
  async function toggleLike(setId) {

    // Token nodig om te liken
    const token = localStorage.getItem("token");
    if (!token) {
      // Niet ingelogd → redirect naar login
      navigate("/login");
      return;
    }

    // Als deze set al bezig is met liken/unliken → niets doen
    if (likingIds.has(setId)) return;

    // Huidige set in state opzoeken
    const current = sets.find((s) => s.id === setId);
    if (!current) return;

    // Was de set al geliked?
    const wasLiked = !!current.is_liked;

    // Markeer deze setId als "busy"
    setLikingIds((prev) => new Set(prev).add(setId));

    // Optimistic update: UI meteen updaten alsof het gelukt is
    setSets((prev) =>
      prev.map((s) => {
        if (s.id !== setId) return s;
        return {
          ...s,
          is_liked: wasLiked ? 0 : 1,
          like_count: Math.max(0, (s.like_count || 0) + (wasLiked ? -1 : 1)),
        };
      })
    );

    try {
      // API call om like/unlike effectief te doen
      const res = await apiFetch(`${API_URL}/${setId}/like`, {
        method: wasLiked ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Like actie mislukt");
    } catch (e) {
      // Rollback: als het mislukt, UI terugzetten naar vorige toestand
      setSets((prev) =>
        prev.map((s) => {
          if (s.id !== setId) return s;
          return {
            ...s,
            is_liked: wasLiked ? 1 : 0,
            like_count: Math.max(0, (s.like_count || 0) + (wasLiked ? +1 : -1)),
          };
        })
      );
    } finally {
      // Busy flag verwijderen zodat user opnieuw kan klikken
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(setId);
        return next;
      });
    }
  }

  // ===== GEDEELDE CONTENT (voor beide layouts) =====
  // Wordt zowel gebruikt in ingelogde view (dashboard layout)
  // als in niet-ingelogde view (community page met navbar/footer)
  const communityContent = (
    <>
      <h1>Ontdek Flashcards</h1>
      <p className="subtitle">
        Vind de perfecte flashcardsets van medestudenten en verbeter je leerervaring.
      </p>

      {/* Filter + zoekbalk */}
      <form className="filter-row" onSubmit={handleSearch}>
        <div className="search-input-wrapper">
          <FiSearch className="search-icon" />
          <input
            className="search-input"
            placeholder="Zoek flashcards"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* School dropdown */}
        <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
          <option value="">School / Universiteit</option>
          {schools.map((school) => (
            <option key={school.id} value={school.id}>
              {school.name}
            </option>
          ))}
        </select>

        {/* Opleiding filter */}
        <input
          className="filter-input"
          placeholder="Opleiding"
          value={programmeName}
          onChange={(e) => setProgrammeName(e.target.value)}
        />

        {/* Studiejaar filter */}
        <select value={studyYear} onChange={(e) => setStudyYear(e.target.value)}>
          <option value="">Jaar</option>
          <option value="1">1e jaar</option>
          <option value="2">2e jaar</option>
          <option value="3">3e jaar</option>
        </select>

        {/* Vaknaam filter */}
        <input
          className="filter-input"
          placeholder="Vaknaam"
          value={courseName}
          onChange={(e) => setCourseName(e.target.value)}
        />

        {/* Zoeken knop */}
        <button type="submit" className="search-btn">
          Zoeken
        </button>

        {/* Opslaan knop enkel als ingelogd + er filters actief zijn */}
        {isLoggedIn && hasActiveFilters() && (
          <button
            type="button"
            className="save-search-btn"
            onClick={() => setShowSaveModal(true)}
            title="Zoekopdracht opslaan"
          >
            <FiSave size={18} />
          </button>
        )}
      </form>

      {/* ===== SAVE SEARCH MODAL ===== */}
      {showSaveModal && (
        <div className="modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Zoekopdracht opslaan</h2>
            <form onSubmit={handleSaveSearch}>
              <input
                type="text"
                placeholder="Naam voor deze zoekopdracht"
                value={saveSearchName}
                onChange={(e) => setSaveSearchName(e.target.value)}
                autoFocus
              />
              {saveError && <p className="modal-error">{saveError}</p>}
              {saveSuccess && <p className="modal-success">{saveSuccess}</p>}
              <div className="modal-buttons">
                <button type="button" onClick={() => setShowSaveModal(false)}>
                  Annuleren
                </button>
                <button type="submit" className="primary">
                  Opslaan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== UI STATES (loading/error/empty) ===== */}
      {loading && <p className="community-loading">Laden...</p>}
      {error && <p className="community-error">{error}</p>}
      {!loading && !error && sets.length === 0 && (
        <p className="community-empty">Geen flashcard sets gevonden.</p>
      )}

      {/* ===== SETS TONEN ===== */}
      {!loading && !error && sets.length > 0 && (
        <>
          <p className="click-hint">Klik op een set voor meer info</p>
          <div className="set-grid">
            {sets.map((set) => (
              <div
                key={set.id}
                className="set-card clickable"

                // Klik op kaart → info modal openen
                onClick={() => fetchSetInfo(set.id)}
              >
                {/* Tag bovenaan (vaknaam) */}
                <span className="tag">{set.course_name || "Algemeen"}</span>

                {/* Titel */}
                <h3>{set.title}</h3>

                {/* Beschrijving */}
                <p>{set.description || "Geen beschrijving"}</p>

                {/* Meta info + like knop */}
                <div className="set-card-meta">
                  <span><FiLayers size={14} /> {set.cards_count || 0} kaarten</span>

                  {/* Like knop (met stopPropagation zodat kaart onClick niet mee triggert) */}
                  <button
                    type="button"
                    className={`like-btn ${set.is_liked ? "liked" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleLike(set.id);
                    }}
                    disabled={likingIds.has(set.id)}
                    title={
                      !isLoggedIn
                        ? "Log in om te liken"
                        : set.is_liked
                          ? "Unlike"
                          : "Like"
                    }
                  >
                    {/* Heart icon: fill enkel als geliked */}
                    <FiHeart
                      size={16}
                      className="heart-icon"
                      fill={set.is_liked ? "currentColor" : "none"}
                    />
                    <span>{set.like_count || 0}</span>
                  </button>
                </div>

                {/* Owner naam */}
                <p className="set-owner">Door: {set.owner_name}</p>

                {/* Direct naar studeerpagina */}
                <button
                  className="open-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/flashcardset/${set.id}`);
                  }}
                >
                  Studeren
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ===== INFO MODAL ===== */}
      {showInfoModal && (
        <div className="modal-overlay" onClick={() => setShowInfoModal(false)}>
          <div className="modal-content info-modal" onClick={(e) => e.stopPropagation()}>

            {/* Sluitknop */}
            <button className="modal-close" onClick={() => setShowInfoModal(false)}>
              <FiX />
            </button>

            {/* Loading state */}
            {infoLoading ? (
              <div className="info-loading">
                <div className="spinner"></div>
                <p>Laden...</p>
              </div>
            ) : infoSet ? (
              <>
                {/* Titel + beschrijving */}
                <h2>{infoSet.title}</h2>
                {infoSet.description && <p className="info-desc">{infoSet.description}</p>}

                {/* Meta info */}
                <div className="info-meta">
                  <div className="info-item">
                    <FiUser /> <span>{infoSet.ownerName}</span>
                  </div>
                  <div className="info-item">
                    <FiLayers /> <span>{infoSet.cardsCount} kaarten</span>
                  </div>
                  {infoSet.subject && (
                    <div className="info-item">
                      <FiBook /> <span>{infoSet.subject}</span>
                    </div>
                  )}
                  <div className="info-item">
                    <FiHeart /> <span>{infoSet.likeCount} likes</span>
                  </div>
                  {infoSet.createdAt && (
                    <div className="info-item">
                      <FiCalendar />{" "}
                      <span>{new Date(infoSet.createdAt).toLocaleDateString("nl-BE")}</span>
                    </div>
                  )}
                </div>

                {/* Extra tags (school/opleiding/jaar) */}
                {(infoSet.school || infoSet.programme_name || infoSet.study_year) && (
                  <div className="info-tags">
                    {infoSet.school && <span className="tag school">{infoSet.school}</span>}
                    {infoSet.programme_name && (
                      <span className="tag programme">{infoSet.programme_name}</span>
                    )}
                    {infoSet.study_year && <span className="tag year">Jaar {infoSet.study_year}</span>}
                  </div>
                )}

                {/* Naar studeerpagina */}
                <button className="open-btn" onClick={() => navigate(`/flashcardset/${infoSet.id}`)}>
                  Start Studeren
                </button>
              </>
            ) : (
              // Als info niet geladen kon worden
              <p>Kon info niet laden.</p>
            )}
          </div>
        </div>
      )}
    </>
  );

  // ===== LAYOUT SWITCH =====

  // Als user ingelogd is → dashboard layout met sidebar
  if (isLoggedIn) {
    return (
      <div className="dashboard-layout">
        <UserSideNav active="community" />
        <main className="dashboard-main community-content">{communityContent}</main>
      </div>
    );
  }

  // Als user niet ingelogd is → community pagina met navbar + footer
  return (
    <div className="community-page">
      <Navbar />
      {communityContent}
      <Footer />
    </div>
  );
}