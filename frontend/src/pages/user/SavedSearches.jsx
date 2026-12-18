import { apiFetch } from "../../utils/apiFetch";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FiTrash2, FiHome, FiBook, FiCalendar, FiBookOpen, FiSearch, FiStar } from "react-icons/fi";
import UserSideNav from "../../components/UserSideNav.jsx";
import "../../styles/pages/user/SavedSearches.css";

const API_URL = "http://localhost:3000/api/saved-searches";

export default function SavedSearches() {
  const navigate = useNavigate();
  const [searches, setSearches] = useState([]);     // Opslag voor opgeslagen zoekopdrachten
  const [loading, setLoading] = useState(true);     // Loading state voor UX feedback
  const [error, setError] = useState("");           // Error staat voor eventuele API fouten

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  // Haalt ingelogde gebruiker uit localStorage zonder crash als hij ontbreekt

  useEffect(() => {
    fetchSavedSearches(); // Initieel data ophalen bij mount
  }, []);

  async function fetchSavedSearches() {
    try {
      const token = localStorage.getItem("token");
      const response = await apiFetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`, // Auth token meesturen richting backend
        },
      });

      if (!response.ok) {
        throw new Error("Kon opgeslagen zoekopdrachten niet ophalen");
      }

      const data = await response.json();
      setSearches(data); // Data injecteren in React state
    } catch (err) {
      setError(err.message); // Error doorgeven aan UI
    } finally {
      setLoading(false); // Altijd stoppen met laden, ook bij fouten
    }
  }

  async function handleDelete(id) {
    if (!confirm("Weet je zeker dat je deze zoekopdracht wilt verwijderen?")) {
      return; // UX bevestiging om accidental deletes te vermijden
    }

    try {
      const token = localStorage.getItem("token");
      const response = await apiFetch(`${API_URL}/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Kon niet verwijderen");
      }

      setSearches(searches.filter((s) => s.id !== id));
      // Optimistische update: meteen verwijderen uit UI zonder opnieuw fetchen
    } catch (err) {
      alert(err.message); // Simpele fout feedback
    }
  }

  function handleApply(search) {
    // Hergebruikt opgeslagen filters om opnieuw een zoekopdracht uit te voeren
    const params = new URLSearchParams();

    if (search.school_id) params.append("school_id", search.school_id);
    if (search.study_year) params.append("study_year", search.study_year);
    if (search.programme_name) params.append("programme_name", search.programme_name);
    if (search.course_name) params.append("course_name", search.course_name);
    if (search.title_query) params.append("search", search.title_query);

    // Navigatie naar community met querystring
    navigate(`/community?${params.toString()}`);
  }

  return (
    <div className="dashboard-layout">
      <UserSideNav active="saved-searches" username={user.name} />
      {/* Zijkolom navigatie met highlight op huidige sectie */}

      <main className="dashboard-main">
        <header className="dashboard-header">
          <h1>Opgeslagen Zoekopdrachten</h1>
          <p>Snel toegang tot je favoriete zoekopdrachten</p>
          {/* UX context beschrijving */}
        </header>

        <section className="saved-searches-section">
          {loading && <p className="loading">Laden...</p>}
          {/* Loading indicator */}

          {error && <p className="error">{error}</p>}
          {/* Error feedback */}

          {!loading && !error && searches.length === 0 && (
            <div className="empty-state">
              <FiStar className="empty-icon" />
              <h3>Nog geen opgeslagen zoekopdrachten</h3>
              <p>Ga naar de Community pagina, zoek met filters en sla een zoekopdracht op.</p>
              <button onClick={() => navigate("/community")}>
                Naar Community
              </button>
              {/* Lege staat met call-to-action */}
            </div>
          )}

          {!loading && !error && searches.length > 0 && (
            <div className="searches-grid">
              {/* Grid layout van opgeslagen zoekopdrachten */}
              {searches.map((search) => (
                <div key={search.id} className="search-card">
                  <div className="search-card-header">
                    <h3>{search.name}</h3>
                    <button
                      className="delete-btn"
                      onClick={() => handleDelete(search.id)}
                      title="Verwijderen"
                    >
                      <FiTrash2 />
                    </button>
                  </div>

                  <div className="search-filters">
                    {/* We tonen alleen relevante filters die aanwezig zijn */}
                    {search.school_name && (
                      <span className="filter-tag"><FiHome /> {search.school_name}</span>
                    )}
                    {search.programme_name && (
                      <span className="filter-tag"><FiBook /> {search.programme_name}</span>
                    )}
                    {search.study_year && (
                      <span className="filter-tag"><FiCalendar /> Jaar {search.study_year}</span>
                    )}
                    {search.course_name && (
                      <span className="filter-tag"><FiBookOpen /> {search.course_name}</span>
                    )}
                    {search.title_query && (
                      <span className="filter-tag"><FiSearch /> "{search.title_query}"</span>
                    )}
                    {!search.school_name && !search.programme_name && !search.study_year && !search.course_name && !search.title_query && (
                      <span className="filter-tag muted">Geen filters</span>
                      // Fallback label wanneer zoekopdracht geen filters bevatte
                    )}
                  </div>

                  <button
                    className="apply-btn"
                    onClick={() => handleApply(search)}
                  >
                    Zoeken →
                  </button>
                  {/* Eén klik → zoekopdracht opnieuw toepassen */}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
