import { apiFetch, readApiJson } from "../../utils/apiFetch";
import React, { useEffect, useState } from "react";
import AdminSideNav from "../../components/AdminSideNav";

import "../../styles/pages/admin/AdminDashboard.css";

export default function AdminDashboard() {

  // State voor dashboard statistieken (initieel null)
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);

  // State voor de naam van de admin
  const [adminName, setAdminName] = useState("");

  // useEffect wordt één keer uitgevoerd bij het laden van de pagina
  useEffect(() => {

    // Token ophalen uit localStorage
    const token = localStorage.getItem("token");

    // API call om dashboard data op te halen
    apiFetch("http://localhost:3000/api/admin/dashboard", {
      headers: {
        // Authorization header met Bearer token
        Authorization: `Bearer ${token}`,
      },
    })
      .then(readApiJson)
      .then(data => {
        // Als er data is, stats opslaan in state
        if (data) setStats(data);

        // Adminnaam instellen (fallback = "Admin")
        setAdminName(data.admin?.name || "Admin");
      })
      .catch(err => setError(err.message));
  }, []);

  // Zolang stats nog niet geladen zijn, loading tekst tonen
  if (error) return <p role="alert">{error}</p>;
  if (!stats) {
    return <p>Dashboard laden...</p>;
  }

  // JSX rendering van het dashboard
  return (
    <div className="dashboard-layout">
      
      {/* Sidebar navigatie */}
      <AdminSideNav />

      <main className="dashboard-main">
        
        {/* Header met welkom tekst */}
        <header className="dashboard-header">
          <h1>Welkom terug, {adminName}</h1>
          <p>Overzicht van het admin panel</p>
        </header>

        {/* Sectie met gebruikersstatistieken */}
        <section className="dashboard-section">
          <h2>Gebruikersoverzicht</h2>

          <div className="dashboard-stats">
            
            {/* Totaal aantal gebruikers */}
            <div className="stat-card success">
              <p className="stat-number">{stats.users.total}</p>
              <p className="stat-label">Totaal</p>
            </div>

            {/* Aantal admins */}
            <div className="stat-card neutral">
              <p className="stat-number">{stats.users.admins}</p>
              <p className="stat-label">Admins</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}