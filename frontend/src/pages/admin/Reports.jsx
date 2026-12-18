import { apiFetch, readApiJson } from "../../utils/apiFetch";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminSideNav from "../../components/AdminSideNav";

import "../../styles/pages/admin/Reports.css";

export default function AdminReports() {

  const [error, setError] = useState("");
  const [reports, setReports] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [tab, setTab] = useState("reports");
  const navigate = useNavigate();

  // Token ophalen uit localStorage (voor Authorization header)
  const token = localStorage.getItem("token");

  // ===== REPORTS OPHALEN =====
  useEffect(() => {

    // API call om gerapporteerde flashcard sets op te halen
    apiFetch("http://localhost:3000/api/admin/reports", {
      headers: {
        // Token meegeven zodat backend weet dat dit een admin request is
        Authorization: `Bearer ${token}`,
      },
    })
      // Response naar JSON omzetten
      .then(readApiJson)
      // Data opslaan in state
      .then((data) => setReports(data))
      .catch(err => setError(err.message));
  }, [token]);

  // ===== CONTACTBERICHTEN OPHALEN =====
  useEffect(() => {

    // API call om contactberichten op te halen
    apiFetch("http://localhost:3000/api/admin/contact", {
      headers: {
        // Token meegeven voor auth
        Authorization: `Bearer ${token}`,
      },
    })
      // Response naar JSON
      .then(readApiJson)
      // Data opslaan in state
      .then((data) => setContacts(data))
      .catch(err => setError(err.message));
  }, [token]);

  // Boolean: zitten we in de reports tab?
  const isReports = tab === "reports";

  // Items die we tonen hangen af van de actieve tab
  const items = isReports ? reports : contacts;

  return (
    <div className="admin-layout">

      {/* Sidebar links */}
      <AdminSideNav />

      <main className="admin-content">
        {error && <p role="alert">{error}</p>}
        <header className="reports-header">

          {/* Korte uitleg bovenaan */}
          <p>Beheer gerapporteerde flashcard sets en contactberichten</p>
        </header>

        {/* Tabs om te switchen tussen "Meldingen" en "Contact" */}
        <div className="reports-tabs">

          {/* Tab knop: Reports */}
          <button
            className={`tab-btn ${tab === "reports" ? "active" : ""}`}
            onClick={() => setTab("reports")}
          >
            Meldingen
          </button>

          {/* Tab knop: Contact */}
          <button
            className={`tab-btn ${tab === "contact" ? "active" : ""}`}
            onClick={() => setTab("contact")}
          >
            Contact
          </button>
        </div>

        {/* Card container voor de lijst */}
        <section className="reports-card">
          <div className="reports-card-header">

            {/* Titel en count afhankelijk van tab */}
            <h2>
              {tab === "reports"
                ? `Meldingenlijst (${reports.length})`
                : `Contactberichten (${contacts.length})`}
            </h2>
          </div>

          <div className="reports-list">

            {/* Lijst van items (reports of contacts) */}
            {items.map((item) => (
              <div
                key={item.id}
                className="report-row"

                // Klik op hele rij → ga naar detailpagina
                onClick={() =>
                  navigate(
                    isReports
                      ? `/admin/reports/${item.id}`
                      : `/admin/contact/${item.id}`
                  )
                }
              >
                <div className="report-info">

                  {/* Titel verschilt: set_title bij reports, subject bij contact */}
                  <h3>{isReports ? item.set_title : item.subject}</h3>

                  {/* Inhoud verschilt afhankelijk van tab */}
                  {isReports ? (
                    <>
                      {/* Reden van report */}
                      <p className="report-reason">
                        <strong>Reden:</strong> {item.reason}
                      </p>

                      {/* Metadata: wie heeft gerapporteerd */}
                      <p className="report-meta">
                        Gerapporteerd door {item.reported_by}
                      </p>
                    </>
                  ) : (
                    <>
                      {/* Bij contact: email en status tonen */}
                      <p className="report-meta">{item.email}</p>
                      <p className="report-meta">Status: {item.status}</p>
                    </>
                  )}
                </div>

                <div className="report-actions">

                  {/* Datum weergeven (alleen dag/maand/jaar) */}
                  <span className="report-date">
                    {new Date(item.created_at).toLocaleDateString()}
                  </span>

                  {/* Openen knop */}
                  <button
                    className="report-open"
                    onClick={(e) => {

                      // Zorgen dat klik op knop niet ook de rij-click triggert
                      e.stopPropagation();

                      // Navigeren naar de juiste detailpagina
                      navigate(
                        isReports
                          ? `/admin/reports/${item.id}`
                          : `/admin/contact/${item.id}`
                      );
                    }}
                  >
                    👁 Openen
                  </button>
                </div>
              </div>
            ))}

            {/* Vereenvoudigde empty state als er geen items zijn */}
            {items.length === 0 && (
              <div className="no-reports">
                {isReports
                  ? "Geen meldingen gevonden"
                  : "Geen contactberichten gevonden"}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}