import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { passwordHint, validateNewPassword } from "../../../../shared/passwordPolicy.mjs";

import "../../styles/pages/general/Signup.css";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

export default function Signup() {

  const navigate = useNavigate();

  // ===== FORM STATE =====
  // Alle velden van het registratieformulier
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    username: "",
    school: "",
    opleiding: "",
    password: "",
    confirmPassword: "",
  });

  // Validatiefouten per veld
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  // ===== INPUT CHANGE HANDLER =====
  function handleChange(e) {

    // Form state updaten op basis van input name
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });

    // Specifieke fout voor dit veld resetten
    setErrors({
      ...errors,
      [e.target.name]: "",
    });

    // Serverfout resetten bij nieuwe input
    setServerError("");
  }

  // ===== CLIENT-SIDE VALIDATIE =====
  function validate() {
    let newErrors = {};

    // Verplichte velden controleren
    if (!form.firstName.trim()) newErrors.firstName = "Verplicht veld.";
    if (!form.lastName.trim()) newErrors.lastName = "Verplicht veld.";
    if (!form.email.trim()) newErrors.email = "Verplicht veld.";
    if (!form.username.trim()) newErrors.username = "Verplicht veld.";
    const passwordError = validateNewPassword(form.password);
    if (passwordError) newErrors.password = passwordError;
    if (!form.confirmPassword.trim()) newErrors.confirmPassword = "Verplicht veld.";

    // Wachtwoorden moeten overeenkomen
    if (
      form.password &&
      form.confirmPassword &&
      form.password !== form.confirmPassword
    ) {
      newErrors.confirmPassword = "Wachtwoorden komen niet overeen.";
    }

    // Errors in state zetten
    setErrors(newErrors);

    // true als er geen fouten zijn
    return Object.keys(newErrors).length === 0;
  }

  // ===== FORM SUBMIT =====
  async function handleSubmit(e) {

    // Voorkom page reload
    e.preventDefault();

    // Validatie uitvoeren
    if (!validate()) return;

    // Loading starten en server error resetten
    setLoading(true);
    setServerError("");

    try {
      // POST request naar register endpoint
      const response = await fetch("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      // Response uitlezen
      const data = await response.json();

      // Als registratie mislukt is
      if (!response.ok) {
        setServerError(data.error || "Registratie mislukt.");
        setLoading(false);
        return;
      }

      // ===== REGISTRATIE SUCCES =====
      // Redirect naar login met succesbericht
      navigate("/login", {
        state: { message: "Account aangemaakt! Je kunt nu inloggen." },
      });
    } catch {
      // Server of netwerk fout
      setServerError("Kan geen verbinding maken met de server.");
      setLoading(false);
    }
  }

  return (
    <div className="signup-page">

      {/* Navbar bovenaan */}
      <Navbar />

      <h1 className="signup-title">Account aanmaken</h1>

      {/* Signup formulier */}
      <form className="signup-form" onSubmit={handleSubmit}>

        {/* Server foutmelding */}
        {serverError && (
          <p className="error-msg server-error">{serverError}</p>
        )}

        {/* Voornaam */}
        <div className="form-group">
          <label>Voornaam <span>*</span></label>
          <input
            type="text"
            name="firstName"
            placeholder="Voornaam"
            value={form.firstName}
            onChange={handleChange}
          />
          {errors.firstName && (
            <p className="error-msg">{errors.firstName}</p>
          )}
        </div>

        {/* Achternaam */}
        <div className="form-group">
          <label>Naam <span>*</span></label>
          <input
            type="text"
            name="lastName"
            placeholder="Naam"
            value={form.lastName}
            onChange={handleChange}
          />
          {errors.lastName && (
            <p className="error-msg">{errors.lastName}</p>
          )}
        </div>

        {/* Email */}
        <div className="form-group">
          <label>E-mailadres <span>*</span></label>
          <input
            type="email"
            name="email"
            placeholder="E-mailadres"
            value={form.email}
            onChange={handleChange}
          />
          {errors.email && (
            <p className="error-msg">{errors.email}</p>
          )}
        </div>

        {/* Gebruikersnaam */}
        <div className="form-group">
          <label>Gebruikersnaam <span>*</span></label>
          <input
            type="text"
            name="username"
            placeholder="Gebruikersnaam"
            value={form.username}
            onChange={handleChange}
          />
          {errors.username && (
            <p className="error-msg">{errors.username}</p>
          )}
        </div>

        {/* School + Opleiding */}
        <div className="form-row">
          <div className="form-group">
            <label>School <small>(optioneel)</small></label>
            <input
              type="text"
              name="school"
              placeholder="School"
              value={form.school}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Opleiding</label>
            <input
              type="text"
              name="opleiding"
              placeholder="Opleiding"
              value={form.opleiding}
              onChange={handleChange}
            />
          </div>
        </div>

        {/* Wachtwoord */}
        <div className="form-group">
          <label>Wachtwoord <span>*</span></label>
          <input
            type="password"
            name="password"
            aria-describedby="signup-password-hint"
            placeholder="Wachtwoord"
            value={form.password}
            onChange={handleChange}
          />
          <small id="signup-password-hint">{passwordHint}</small>
          {errors.password && (
            <p className="error-msg">{errors.password}</p>
          )}
        </div>

        {/* Wachtwoord bevestigen */}
        <div className="form-group">
          <label>Wachtwoord bevestiging <span>*</span></label>
          <input
            type="password"
            name="confirmPassword"
            placeholder="Bevestig wachtwoord"
            value={form.confirmPassword}
            onChange={handleChange}
          />
          {errors.confirmPassword && (
            <p className="error-msg">{errors.confirmPassword}</p>
          )}
        </div>

        {/* Submit knop */}
        <button className="signup-btn" type="submit" disabled={loading}>
          {loading ? "Bezig..." : "Account aanmaken"}
        </button>

      </form>

      {/* Footer onderaan */}
      <Footer />
    </div>
  );
}