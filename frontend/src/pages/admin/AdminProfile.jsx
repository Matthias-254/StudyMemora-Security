import { apiFetch, apiError } from "../../utils/apiFetch";
import React, { useEffect, useState } from "react";
import AdminSideNav from "../../components/AdminSideNav";
import { passwordHint, validateNewPassword } from "../../../../shared/passwordPolicy.mjs";

import "../../styles/pages/admin/AdminProfile.css";

export default function AdminProfile() {

  // ===== PROFIELGEGEVENS =====

  const [admin, setAdmin] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // ===== WACHTWOORD WIJZIGEN =====

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState(null);

  // ===== PROFIEL OPHALEN =====

  // useEffect wordt één keer uitgevoerd bij component mount
  useEffect(() => {

    // Asynchrone functie om profieldata op te halen
    const fetchProfile = async () => {
      try {
        // Token ophalen uit localStorage
        const token = localStorage.getItem("token");

        // Als er geen token is → foutmelding
        if (!token) {
          setError("Niet ingelogd");
          return;
        }

        // API call om profielgegevens op te halen
        const res = await apiFetch("http://localhost:3000/api/admin/profile", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!res.ok) return setError(apiError(res));

        // Profieldata opslaan in state
        setAdmin(await res.json());
      } catch {
        // Foutmelding tonen bij mislukte request
        setError("Fout bij laden van profiel");
      } finally {
        // Loading status stoppen (succes of fout)
        setLoading(false);
      }
    };

    // Profiel ophalen uitvoeren
    fetchProfile();
  }, []);

  // ===== WACHTWOORD WIJZIGEN FUNCTIE =====

  const changePassword = async () => {

    // Oude melding resetten
    setMessage(null);

    const passwordError = validateNewPassword(newPassword);
    if (passwordError) {
      setMessage(passwordError);
      return;
    }

    // Controleren of nieuwe wachtwoorden overeenkomen
    if (newPassword !== confirmPassword) {
      setMessage("Nieuwe wachtwoorden komen niet overeen");
      return;
    }

    try {
      // Token ophalen
      const token = localStorage.getItem("token");

      // API call om wachtwoord te wijzigen
      const res = await apiFetch("http://localhost:3000/api/change-password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      // Response uitlezen
      const data = await res.json();

      // Als server fout retourneert → melding tonen
      if (!res.ok) {
        setMessage(data.message || apiError(res));
        return;
      }

      // Alle oude sessies zijn ingetrokken. Laat een latere login in een ander tabblad intact.
      if (localStorage.getItem("token") === token) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.replace("/login");
      }
    } catch {
      // Foutmelding bij exception
      setMessage("Fout bij wijzigen van wachtwoord");
    }
  };

  // ===== RENDER =====

  return (
    <div className="dashboard-layout">

      {/* Zijmenu */}
      <AdminSideNav />

      <main className="dashboard-main">

        {/* Titel */}
        <header className="profile-header">
          <h1>Mijn profiel</h1>
          <p className="profile-subtitle">Beheer je persoonlijke gegevens</p>
        </header>

        {/* Meldingen */}
        {loading && <p>Profiel laden...</p>}
        {error && <p className="error">{error}</p>}
        {message && <p className="info-message">{message}</p>}

        {/* Profielgegevens */}
        {admin && (
          <section className="profile-wrapper">
            <div className="profile-card">

              {/* Bovenkant profiel */}
              <div className="profile-top">
                <div className="profile-avatar" />
                <div>
                  <h2>{admin.name}</h2>
                  <span className="profile-role">{admin.role}</span>
                </div>
              </div>

              {/* Profielinfo */}
              <div className="profile-info">
                <div className="profile-row">
                  <span>Naam</span>
                  <strong>{admin.name}</strong>
                </div>
                <div className="profile-row">
                  <span>E-mail</span>
                  <strong>{admin.email}</strong>
                </div>
                <div className="profile-row">
                  <span>Rol</span>
                  <strong>{admin.role}</strong>
                </div>
              </div>

              {/* Wachtwoord wijzig formulier */}
              {showPasswordForm && (
                <div className="password-form">
                  <input
                    type="password"
                    placeholder="Huidig wachtwoord"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                  <input
                    type="password"
                    placeholder="Nieuw wachtwoord"
                    aria-describedby="new-password-hint"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                  <small id="new-password-hint">{passwordHint}</small>
                  <input
                    type="password"
                    placeholder="Nieuw wachtwoord bevestigen"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                  <button onClick={changePassword}>Opslaan</button>
                </div>
              )}

              {/* Acties */}
              <div className="profile-actions">
                <button onClick={() => setShowPasswordForm(!showPasswordForm)}>
                  Wachtwoord wijzigen
                </button>

                <button
                  className="danger"
                  onClick={() => {
                    // Uitloggen: localStorage leegmaken en redirect
                    localStorage.clear();
                    window.location.href = "/login";
                  }}
                >
                  Uitloggen
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
