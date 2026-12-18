import { apiFetch, readApiJson } from "../../utils/apiFetch";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiFileText, FiEdit2, FiHeart } from "react-icons/fi";
import UserSideNav from "../../components/UserSideNav";
import "../../styles/pages/user/UserDashboard.css";

const API_BASE = "http://localhost:3000";

export default function UserDashboard() {
  const navigate = useNavigate();

  //warnings van admin
  const [warnings, setWarnings] = useState([]);

  //  mobiel toggle open/closed
  const [warningsOpen, setWarningsOpen] = useState(false);

  // Ingelogde gebruiker (van backend)
  const [profileError, setProfileError] = useState("");
  const [user, setUser] = useState(null);

  // Statistieken voor UI
  const [stats, setStats] = useState({
    setsCreated: 0,
    likesReceived: 0,
  });

  // Favoriete community-sets
  const [favorites, setFavorites] = useState([]);

  // Voorkomt race conditions bij like acties
  const [likingIds, setLikingIds] = useState(new Set());

  /**
   * 📌 warnings ophalen
   */
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    apiFetch(`${API_BASE}/api/user/warnings`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(readApiJson)
      .then(setWarnings)
      .catch((err) => {
        console.error("Failed to load warnings", err);
      });
  }, []);

  /**
   * User ophalen
   */
  useEffect(() => {
    const token = localStorage.getItem("token");

    apiFetch(`${API_BASE}/api/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readApiJson)
      .then((data) => {
        if (data) setUser(data);
      })
      .catch((err) => setProfileError(err.message));
  }, [navigate]);

  /**
   * Stats ophalen
   */
  async function fetchStats() {
    const token = localStorage.getItem("token");

    const res = await apiFetch(`${API_BASE}/api/users/dashboard/stats`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await readApiJson(res);
    setStats(data);
  }

  useEffect(() => {
    fetchStats().catch((err) => console.error("Stats error:", err));
  }, []);

  /**
   * Favorieten ophalen
   */
  useEffect(() => {
    const token = localStorage.getItem("token");

    apiFetch(`${API_BASE}/api/users/dashboard/favorites`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readApiJson)
      .then((data) =>
        setFavorites(
          (Array.isArray(data) ? data : []).map((s) => ({
            ...s,
            is_liked: s.is_liked ?? 1,
            like_count: s.like_count ?? 0,
          }))
        )
      )
      .catch((err) => console.error("Favorites error:", err));
  }, []);

  const goToManual = () => navigate("/user/makeset");

  const favCountLabel = useMemo(() => {
    if (!favorites?.length) return "";
    return favorites.length === 1 ? "1 favoriet" : `${favorites.length} favorieten`;
  }, [favorites]);

  /**
   * Nieuw dismiss voor waarschuwing
   */
  function dismissWarning(id) {
    setWarnings((prev) => prev.filter((w) => w.id !== id));
  }

  async function toggleLike(setId) {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    if (likingIds.has(setId)) return;

    const currentIndex = favorites.findIndex((s) => s.id === setId);
    const current = favorites[currentIndex];
    if (!current) return;

    const wasLiked = !!current.is_liked;

    if (wasLiked) {
      const ok = window.confirm("Weet je zeker dat je deze set uit je favorieten wilt verwijderen?");
      if (!ok) return;
    }

    setLikingIds((prev) => new Set(prev).add(setId));

    if (wasLiked) {
      setFavorites((prev) => prev.filter((s) => s.id !== setId));
    } else {
      setFavorites((prev) =>
        prev.map((s) =>
          s.id !== setId
            ? s
            : {
                ...s,
                is_liked: 1,
                like_count: (s.like_count || 0) + 1,
              }
        )
      );
    }

    try {
      const res = await apiFetch(`${API_BASE}/api/community/sets/${setId}/like`, {
        method: wasLiked ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Like actie mislukt");

      await fetchStats();
    } catch (e) {
      if (wasLiked) {
        setFavorites((prev) => {
          const next = [...prev];
          next.splice(currentIndex, 0, { ...current, is_liked: 1 });
          return next;
        });
      } else {
        setFavorites((prev) =>
          prev.map((s) =>
            s.id !== setId
              ? s
              : {
                  ...s,
                  is_liked: 0,
                  like_count: Math.max(0, (s.like_count || 0) - 1),
                }
          )
        );
      }
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(setId);
        return next;
      });
    }
  }

  if (profileError) return <p role="alert">{profileError}</p>;
  if (!user) return <p className="dashboard-loading">Laden...</p>;

  return (
    <div className="dashboard-layout">
      <UserSideNav active="dashboard" username={user.name} />

      <main className="dashboard-main">

        
        {warnings.length > 0 && (
          <section className={`dashboard-warnings ${warningsOpen ? "is-open" : ""}`}>

            <div
              className="dashboard-warnings-toggle"
              onClick={() => setWarningsOpen((v) => !v)}
            >
              ⚠ {warnings.length} waarschuwing{warnings.length > 1 ? "en" : ""}
             <span className="warnings-arrow">{warningsOpen ? "▲" : "▼"}</span>

            </div>

            <div className="dashboard-warnings-list">
              {warnings.map((w) => (
                <div key={w.id} className="dashboard-warning-item">
                  <button
                    className="dashboard-warning-dismiss"
                    onClick={() => dismissWarning(w.id)}
                  >
                    ×
                  </button>
                  <div className="dashboard-warning-header">
                    <span className="dashboard-warning-badge">Waarschuwing</span>
                    {w.set_title && (
                      <span className="dashboard-warning-set">
                        Set: <strong>{w.set_title}</strong>
                      </span>
                    )}
                  </div>
                  <p className="dashboard-warning-message">{w.message}</p>
                  {w.created_at && (
                    <span className="dashboard-warning-date">
                      {new Date(w.created_at).toLocaleString()}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <header className="dashboard-header">
          <h1>Welkom terug, {user.name}</h1>
          <p className="info">Klaar om vandaag te studeren?</p>
        </header>

        <section className="dashboard-section">
          <div className="section-inner">
            <h2>Flashcards set maken</h2>

            <div className="dashboard-actions">
              <button className="btn ai-btn" onClick={() => navigate("/user/ai-generate")}>
                <FiFileText size={18} /> AI Generator upload PDF
              </button>

              <button className="btn manual-btn" onClick={goToManual}>
                <FiEdit2 size={18} /> Handmatig aanmaken
              </button>
            </div>

            <div className="dashboard-stats">
              <div className="stat-card">
                <p className="stat-number">{stats.setsCreated}</p>
                <p className="stat-label">Sets gemaakt</p>
              </div>

              <div className="stat-card">
                <p className="stat-number">{stats.likesReceived}</p>
                <p className="stat-label">Likes ontvangen</p>
              </div>
            </div>
          </div>
        </section>

        <section className="dashboard-section">
          <div className="section-inner">
            <div className="section-head">
              <h2>Favoriete sets uit community</h2>
              {favCountLabel && <span className="section-sub">{favCountLabel}</span>}
            </div>

            {favorites.length === 0 ? (
              <div className="empty-state">
                <p className="empty-title">Nog geen favorieten</p>
                <p className="empty-text">Like sets in de community om ze hier terug te vinden.</p>
                <button className="btn manual-btn" onClick={() => navigate("/community")}>
                  Naar community
                </button>
              </div>
            ) : (
              <div className="favorites-grid">
                {favorites.map((set) => (
                  <button
                    key={set.id}
                    type="button"
                    className="fav-card"
                    onClick={() => navigate(`/flashcardset/${set.id}`)}
                  >
                    <button
                      type="button"
                      className={`like-btn ${set.is_liked ? "liked" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLike(set.id);
                      }}
                      disabled={likingIds.has(set.id)}
                      title={set.is_liked ? "Unlike" : "Like"}
                    >
                      <FiHeart
                        size={18}
                        className="heart-icon"
                        fill={set.is_liked ? "currentColor" : "none"}
                      />
                    </button>

                    <div className="fav-top">
                      <span className="fav-tag">{set.programme_name}</span>
                    </div>

                    <h3 className="fav-title">{set.title}</h3>

                    <p className="fav-desc">
                      {set.description?.trim() ? set.description : "Geen beschrijving."}
                    </p>

                    <div className="fav-footer">
                      <div className="fav-meta">
                        <span>{set.cards_count} kaarten</span>
                        <span>•</span>
                        <span className="fav-owner">{set.owner_name}</span>
                      </div>
                      <span className="fav-cta" aria-hidden="true">
                        Bekijk →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
