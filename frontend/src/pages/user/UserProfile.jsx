import { apiFetch, apiError, readApiJson } from "../../utils/apiFetch";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import UserSideNav from "../../components/UserSideNav";
import "../../styles/pages/user/UserProfile.css";

const API_BASE = "http://localhost:3000";

export default function UserProfile() {
  const navigate = useNavigate();

  const [profileError, setProfileError] = useState("");
  const [user, setUser] = useState(null); // ingelogde gebruiker
  const [showDelete, setShowDelete] = useState(false); // delete venster tonen
  const [deletePassword, setDeletePassword] = useState(""); // wachtwoord voor bevestiging
  const [deleteError, setDeleteError] = useState(""); // foutmelding bij verkeerd wachtwoord

  /* User info ophalen bij laden van de pagina */
  useEffect(() => {
    const token = localStorage.getItem("token");

    apiFetch(`${API_BASE}/api/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readApiJson)
      .then(data => {
        if (data) setUser(data); // data in state zetten
      })
      .catch(err => setProfileError(err.message));
  }, [navigate]);

  /* Account verwijderen met extra bevestiging via wachtwoord */
  const confirmDelete = async () => {
    const token = localStorage.getItem("token");
    setDeleteError("");

    const res = await apiFetch(`${API_BASE}/api/users/me`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ password: deletePassword }), // wachtwoord meesturen
    });

    if (res.ok) {
      // na verwijderen -> uitloggen en terug naar login
      if (localStorage.getItem("token") === token) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
      }
    } else {
      const data = await res.json();
      setDeleteError(data.message || apiError(res));
    }
  };

  /* Datum mooi tonen */
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("nl-BE", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  // zolang user nog niet opgehaald is
  if (profileError) return <p role="alert">{profileError}</p>;
  if (!user) return <p>Laden...</p>;

  return (
    <div className="dashboard-layout">
      {/* navigatie aan de linkerkant */}
      <UserSideNav active="profile" username={user.name} />

      <main className="dashboard-main">
        <header className="dashboard-header">
          <h1>Mijn profiel</h1>
        </header>

        <div className="profile-layout">

          {/* basisgegevens van gebruiker */}
          <section className="dashboard-section profile-card">
            <p><strong>Naam:</strong> {user.name}</p>
            <p><strong>Email:</strong> {user.email}</p>
            <p><strong>School:</strong> {user.school_name || "—"}</p>
            <p><strong>Opleiding:</strong> {user.study_program || "—"}</p>
            <p><strong>Lid sinds:</strong> {user.created_at ? formatDate(user.created_at) : "—"}</p>
          </section>

          {/* knop om profiel te bewerken */}
          <div className="profile-actions">
            <button onClick={() => navigate("/user/profile/edit")}>
              Bewerken
            </button>
          </div>

          {/* account verwijderen - gevaarlijke actie */}
          <section className="dashboard-section profile-danger">
            <button onClick={() => setShowDelete(!showDelete)}>
              Account verwijderen
            </button>

            {showDelete && (
              <div className="delete-box">
                <p><strong>Bevestiging vereist</strong></p>
                <p>Geef je wachtwoord in om je account te verwijderen.</p>

                {/* wachtwoord input */}
                <input
                  type="password"
                  placeholder="Wachtwoord"
                  value={deletePassword}
                  onChange={e => setDeletePassword(e.target.value)}
                />

                {/* foutmelding tonen */}
                {deleteError && (
                  <p style={{ color: "red", marginTop: "8px" }}>
                    {deleteError}
                  </p>
                )}

                <div className="delete-actions">
                  {/* verwijderen pas mogelijk na invullen wachtwoord */}
                  <button
                    className="confirm"
                    disabled={!deletePassword}
                    onClick={confirmDelete}
                  >
                    Verwijderen
                  </button>

                  {/* annuleren -> venster sluiten en input resetten */}
                  <button
                    className="cancel"
                    onClick={() => {
                      setShowDelete(false);
                      setDeletePassword("");
                      setDeleteError("");
                    }}
                  >
                    Annuleren
                  </button>
                </div>
              </div>
            )}
          </section>

        </div>
      </main>
    </div>
  );
}
