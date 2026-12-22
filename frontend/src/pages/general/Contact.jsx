import React, { useState } from "react";

import "../../styles/pages/general/Contact.css";

import Navbar from "../../components/Navbar.jsx";
import Footer from "../../components/Footer.jsx";

export default function Contact() {

  // ===== FORM STATES =====

  const [subject, setSubject] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [agreed, setAgreed] = useState(false);

  // ===== VALIDATIE =====
  // Form is geldig als alle velden ingevuld zijn + checkbox is aangevinkt
  const isFormValid =
    subject.trim() !== "" &&
    email.trim() !== "" &&
    message.trim() !== "" &&
    agreed;

  return (
    <>
      {/* Navbar bovenaan */}
      <Navbar />

      {/* Hoofdcontainer contactpagina */}
      <div className="contact-page">
        <h1>Contacteer ons</h1>

        <div className="contact-form-container">
          <div className="contact-wrapper">

            {/* Contact formulier */}
            <form
              className="contact-form"
              onSubmit={async (e) => {

                // Voorkomt dat de pagina herlaadt
                e.preventDefault();

                // Als formulier niet geldig is, niets doen
                if (!isFormValid) return;

                try {
                  // POST request naar backend om contactbericht te versturen
                  const res = await fetch("/api/contact", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ subject, email, message }),
                  });

                  // Als response niet ok is: error tekst proberen lezen en error gooien
                  if (!res.ok) {
                    const txt = await res.text();
                    throw new Error(txt || "Verzenden mislukt");
                  }

                  // Succesmelding
                  alert("Formulier succesvol verzonden!");

                  // Form velden resetten
                  setSubject("");
                  setEmail("");
                  setMessage("");
                  setAgreed(false);
                } catch (err) {
                  // Foutmelding tonen
                  alert("Fout: " + err.message);
                }
              }}
            >
              {/* Onderwerp */}
              <label>Onderwerp:</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Vul het onderwerp in..."
                required
              />

              {/* Email */}
              <label>E-mailadres:</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Vul je e-mailadres in..."
                required
              />

              {/* Bericht */}
              <label>Bericht:</label>
              <textarea
                rows="5"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Typ hier je bericht..."
                required
              />

              {/* Privacy checkbox + link */}
              <div className="privacy-row">
                <input
                  type="checkbox"
                  id="privacy"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <label htmlFor="privacy">
                  Ik ga akkoord met het{" "}
                  <a
                    href="/privacybeleid.pdf"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="privacy-link"
                  >
                    privacybeleid
                  </a>
                </label>
              </div>

              {/* Submit knop: disabled zolang formulier niet geldig is */}
              <button
                className="contact-btn"
                disabled={!isFormValid}
                style={!isFormValid ? { opacity: 0.6, cursor: "not-allowed" } : {}}
              >
                Verzenden
              </button>
            </form>
          </div>
        </div>

        {/* Footer onderaan */}
        <Footer />
      </div>
    </>
  );
}