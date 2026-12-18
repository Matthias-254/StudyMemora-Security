import { apiFetch, apiError, readApiJson } from "../../utils/apiFetch";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AdminSideNav from "../../components/AdminSideNav";

import "../../styles/pages/admin/Reports.css";
import "../../styles/pages/admin/ContactDetail.css";

export default function ContactDetail() {

  // ID van het contactbericht uit de URL halen
  const { id } = useParams();

  // Functie om te navigeren tussen pagina's
  const navigate = useNavigate();

  // State voor de data van het contactbericht
  const [data, setData] = useState(null);

  // State voor laadstatus
  const [loading, setLoading] = useState(true);

  // State voor foutmeldingen
  const [error, setError] = useState(null);

  // Token ophalen uit localStorage
  const token = localStorage.getItem("token");

  // Bij laden van de pagina: contactbericht ophalen
  useEffect(() => {

    // Start loading
    setLoading(true);

    // API call om het contactbericht op te halen
    apiFetch(`http://localhost:3000/api/admin/contact/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(readApiJson)
      // Data opslaan in state
      .then((json) => setData(json))
      // Foutmelding opslaan
      .catch((err) => setError(err.message))
      // Loading stoppen (altijd)
      .finally(() => setLoading(false));
  }, [id, token]);

  return (
    <div className="admin-layout">

      {/* Sidebar links */}
      <AdminSideNav />

      <main className="admin-content contact-detail">

        {/* Terug naar reports overzicht */}
        <button
          className="contact-back"
          onClick={() => navigate("/admin/reports")}
        >
          ← Terug
        </button>

        <div className="contact-center">

          {/* Loading toestand */}
          {loading && <div className="contact-state">Laden...</div>}

          {/* Foutmelding */}
          {error && <div className="contact-state">Fout: {error}</div>}

          {/* Alleen tonen wanneer data beschikbaar is */}
          {data && (
            <div className="contact-card">

              {/* Onderwerp van het contactbericht */}
              <h2 className="contact-title">{data.subject}</h2>

              {/* E-mail label */}
              <span className="contact-label">E-mailadres:</span>

              {(() => {
                // Automatische mailto-link maken voor antwoord
                const subject = `Re: ${data.subject ?? "Contactaanvraag"}`;
                const body =
                  `Hallo,\n\nBedankt voor je bericht.\n\n---\nOrigineel bericht:\n${data.message ?? ""}\n`;

                // Mailto URL samenstellen
                const mailto = `mailto:${data.email}?subject=${encodeURIComponent(
                  subject
                )}&body=${encodeURIComponent(body)}`;

                return (
                  <a href={mailto} className="email-link">
                    {data.email}
                  </a>
                );
              })()}

              {/* Status */}
              <span className="contact-label">Status:</span>
              <p className="contact-meta">{data.status}</p>

              {/* Datum & tijd */}
              <span className="contact-label">Ontvangen op:</span>
              <p className="contact-meta">
                {new Date(data.created_at).toLocaleString()}
              </p>

              {/* Bericht inhoud */}
              <div className="contact-message-wrapper">
                <span className="contact-message-label">Inhoud:</span>
                <div className="contact-message">{data.message}</div>
              </div>

              {/* Admin acties */}
              <div className="contact-actions">

                {/* Bericht markeren als ongelezen */}
                <button
                  className="btn neutral"
                  onClick={async () => {
                    const res = await apiFetch(
                      `http://localhost:3000/api/admin/contact/${id}/unread`,
                      {
                        method: "PATCH",
                        headers: {
                          Authorization: `Bearer ${token}`,
                        },
                      }
                    );
                    if (!res.ok) return setError(apiError(res));
                    // Terug naar overzicht
                    navigate("/admin/reports");
                  }}
                >
                  Markeer als ongelezen
                </button>

                {/* Bericht verwijderen */}
                <button
                  className="btn delete"
                  onClick={async () => {

                    // Bevestiging vragen
                    if (!confirm("Zeker verwijderen?")) return;

                    const res = await apiFetch(
                      `http://localhost:3000/api/admin/contact/${id}`,
                      {
                        method: "DELETE",
                        headers: {
                          Authorization: `Bearer ${token}`,
                        },
                      }
                    );
                    if (!res.ok) return setError(apiError(res));
                    // Terug naar overzicht
                    navigate("/admin/reports");
                  }}
                >
                  Verwijderen
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}