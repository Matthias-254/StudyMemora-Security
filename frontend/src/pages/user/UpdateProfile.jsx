import { apiFetch, apiError, readApiJson } from "../../utils/apiFetch";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import UserSideNav from "../../components/UserSideNav";
import "../../styles/pages/user/UpdateProfile.css";

const API_BASE = "http://localhost:3000";

export default function UpdateProfile() {
  const navigate = useNavigate();

  // State voor usergegevens die van backend komen
  const [user, setUser] = useState(null);

  // Autocomplete lijsten die van backend geladen worden
  const [schools, setSchools] = useState([]);
  const [programmes, setProgrammes] = useState([]);

  // Form state — alle velden die gebruiker kan wijzigen
  const [form, setForm] = useState({
    name: "",
    email: "",
    school: "",
    study_program: "",
    password: "",
  });

  // Fouten van validatie of backend tonen in UI
  const [error, setError] = useState("");

  /* =============================
     1. User gegevens ophalen
     =============================
     Dit gebeurt bij component mount.
     Backend geeft huidige ingelogde user terug op basis van token.
  */
  useEffect(() => {
    const token = localStorage.getItem("token");

    apiFetch(`${API_BASE}/api/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readApiJson)
      .then(data => {
        setUser(data); // User info opslaan
        // Form meteen invullen met bestaande waarden (UX → niet opnieuw typen)
        setForm(f => ({
          ...f,
          name: data.name,
          email: data.email,
          school: data.school_name || "",
          study_program: data.study_program || "",
        }));
      })
      .catch(err => setError(err.message));
  }, []);

  /* ==========================================
     2. Autocomplete data ophalen
     ==========================================
     Deze route levert lijsten van scholen & opleidingen
     zodat de gebruiker geen fouten hoeft te typen.
  */
  useEffect(() => {
    const token = localStorage.getItem("token");

    apiFetch(`${API_BASE}/api/users/profile-options`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readApiJson)
      .then(data => {
        setSchools(data.schools || []);
        setProgrammes(data.programmes || []);
      })
      .catch(err => setError(err.message));
  }, []);

  /* =============================
     3. Profiel opslaan (PUT)
     =============================
     Frontend stuurt gewijzigde velden door naar backend.
     Backend verwerkt + valideert.
  */
  const submit = async () => {
    if (!form.password) {
      // Minimale beveiliging: wachtwoord verplicht als wijziging bevestigd wordt
      setError("Wachtwoord is verplicht");
      return;
    }

    const token = localStorage.getItem("token");

    const res = await apiFetch(`${API_BASE}/api/users/me`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json", // JSON body
        Authorization: `Bearer ${token}`,   // token voor beveiligde route
      },
      body: JSON.stringify(form),            // Form data meegeven
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.message || apiError(res));
      return;
    }

    // Na succesvol updaten terug naar profielpagina
    navigate("/user/profile");
  };

  // Terwijl user nog geladen wordt tijdelijk loading state tonen
  if (!user && error) return <p role="alert">{error}</p>;
  if (!user) return <p>Laden...</p>;

  /* ==========================================
     4. Suggestie filters (autocomplete)
     ==========================================
     Filteren op basis van wat de gebruiker typt
  */
  const filteredSchools = schools.filter(s =>
    s.toLowerCase().includes(form.school.toLowerCase())
  );

  const filteredProgrammes = programmes.filter(p =>
    p.toLowerCase().includes(form.study_program.toLowerCase())
  );

  return (
    <div className="dashboard-layout">
      {/* Zijkolom met navigatie voor gebruiker */}
      <UserSideNav active="profile" username={user.name} />

      <main className="dashboard-main">
        <header className="dashboard-header">
          <h1>Mijn profiel bewerken</h1>
        </header>

        <section className="dashboard-section">
          {/* Naam */}
          <div className="form-group">
            <label>Naam</label>
            <input
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
            />
          </div>

          {/* Email */}
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={e => setForm({ ...form, email: e.target.value })}
            />
          </div>

          {/* School met suggestions */}
          <div className="form-group">
            <label>School</label>
            <input
              value={form.school}
              onChange={e => setForm({ ...form, school: e.target.value })}
              placeholder="Typ je school"
            />
            {form.school && (
              <div className="suggestions">
                {filteredSchools.map(s => (
                  <div
                    key={s}
                    onClick={() => setForm({ ...form, school: s })}
                  >
                    {s}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Opleiding met suggestions */}
          <div className="form-group">
            <label>Opleiding</label>
            <input
              value={form.study_program}
              onChange={e =>
                setForm({ ...form, study_program: e.target.value })
              }
              placeholder="Typ je opleiding"
            />
            {form.study_program && (
              <div className="suggestions">
                {filteredProgrammes.map(p => (
                  <div
                    key={p}
                    onClick={() =>
                      setForm({ ...form, study_program: p })
                    }
                  >
                    {p}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Wachtwoord — verplicht voor wijziging */}
          <div className="form-group">
            <label>Wachtwoord (verplicht)</label>
            <input
              type="password"
              value={form.password}
              onChange={e =>
                setForm({ ...form, password: e.target.value })
              }
            />
          </div>

          {/* Error feedback */}
          {error && <p className="form-error">{error}</p>}

          {/* Actieknoppen */}
          <div className="form-actions">
            <button className="save" onClick={submit}>
              Bewerkingen opslaan
            </button>
            <button className="cancel" onClick={() => navigate("/user/profile")}>
              Annuleren
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
