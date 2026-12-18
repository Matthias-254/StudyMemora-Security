import { apiFetch, apiError, readApiJson } from "../../utils/apiFetch";
import React, { useEffect, useState } from "react";
import AdminSideNav from "../../components/AdminSideNav";

import "../../styles/pages/admin/Users.css";

// Alleen een succesvolle response als gebruikerslijst verwerken.
async function fetchUsers() {
  const token = localStorage.getItem("token");
  const response = await apiFetch("http://localhost:3000/api/users", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return readApiJson(response);
}

export default function Users() {

  // ===== STATE =====

  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [error, setError] = useState(null);

  // Huidige ingelogde admin (om te voorkomen dat admin zichzelf blokkeert)
  const currentUser = JSON.parse(localStorage.getItem("user") || "{}");

  // ===== FILTERS =====

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] = useState("Alle");

  // Gebruikers ophalen bij laden van de pagina
  useEffect(() => {
    fetchUsers().then(setUsers).catch(err => setError(err.message));
  }, []);

  // ===== BLOKKEREN / DEBLOKKEREN VAN GEBRUIKER =====
  const toggleStatus = async (userId) => {
    try {
      // Token ophalen
      const token = localStorage.getItem("token");

      // API call om status te wijzigen
      const response = await apiFetch(
        `http://localhost:3000/api/users/${userId}/status`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // Als het mislukt → error
      if (!response.ok) {
        return setError(apiError(response));
      }

      // Gebruikers opnieuw ophalen om de lijst te verversen
      setUsers(await fetchUsers());

      // Geselecteerde gebruiker sluiten
      setSelectedUser(null);
    } catch (err) {
      console.error(err);
      alert("Kon status niet wijzigen");
    }
  };

  // ===== FILTEREN + ZOEKEN =====
  const filteredUsers = users.filter((user) => {

    // Zoekfilter: naam of e-mail
    const matchesSearch =
      user.name.toLowerCase().includes(search.toLowerCase()) ||
      user.email.toLowerCase().includes(search.toLowerCase());

    // Statusfilter: Alle of specifieke status
    const matchesStatus =
      statusFilter === "Alle" || user.status === statusFilter;

    // Alleen tonen als beide matchen
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="dashboard-layout">

      {/* Sidebar links */}
      <AdminSideNav />

      <main className="dashboard-main">

        {/* Header */}
        <header className="users-header">
          <h1>Gebruikersbeheer</h1>
        </header>

        {/* Foutmelding */}
        {error && <p className="error">{error}</p>}

        {/* FILTERS */}
        <section className="users-filters">

          {/* Zoek input */}
          <input
            type="text"
            placeholder="Zoek op naam of e-mail..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {/* Status select */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option>Alle</option>
            <option>Actief</option>
            <option>Geblokkeerd</option>
          </select>
        </section>

        {/* USERS LIJST */}
        <section className="users-section">
          <h2>Gebruikers ({filteredUsers.length})</h2>

          <div className="users-list">
            {filteredUsers.map((user) => (
              <div key={user.id} className="user-card">

                {/* Avatar placeholder */}
                <div className="user-avatar" />

                {/* Gebruiker info */}
                <div className="user-info">
                  <h3>{user.name}</h3>
                  <p>{user.email}</p>

                  {/* Status badge */}
                  <span className={`status ${user.status.toLowerCase()}`}>
                    {user.status}
                  </span>
                </div>

                {/* Acties openen (zijpaneel) */}
                <div
                  className="user-actions"
                  onClick={() => setSelectedUser(user)}
                >
                  ⋮
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ZIJPANEEL MET GEBRUIKERSPROFIEL */}
        {selectedUser && (
          <aside className="user-profile">
            <h3>Gebruikersprofiel</h3>

            <p><strong>Naam:</strong> {selectedUser.name}</p>
            <p><strong>E-mail:</strong> {selectedUser.email}</p>
            <p><strong>Status:</strong> {selectedUser.status}</p>

            <div className="profile-actions">

              {/* Waarschuwen knop - niet voor jezelf */}
              {selectedUser.id !== currentUser.id && (
                <button onClick={() => setShowWarningModal(true)}>
                  Waarschuwen
                </button>
              )}

              {/* Blokkeren / Deblokkeren - niet voor jezelf */}
              {selectedUser.id !== currentUser.id && (
                <button
                  onClick={() => toggleStatus(selectedUser.id)}
                >
                  {selectedUser.status === "Actief"
                    ? "Blokkeren"
                    : "Deblokkeren"}
                </button>
              )}

              {/* Zijpaneel sluiten */}
              <button onClick={() => setSelectedUser(null)}>
                Sluiten
              </button>
            </div>
          </aside>
        )}

        {/* WAARSCHUWING MODAL */}
        {showWarningModal && (
          <div className="modal-overlay">
            <div className="modal">
              <h3>Gebruiker waarschuwen</h3>

              {/* Bericht invoeren */}
              <textarea placeholder="Reden voor waarschuwing..." />

              <div className="modal-actions">
                {/* Modal sluiten */}
                <button onClick={() => setShowWarningModal(false)}>
                  Annuleren
                </button>

                {/* Waarschuwing versturen (nog niet gekoppeld) */}
                <button className="primary">Versturen</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
