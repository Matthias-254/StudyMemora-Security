import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";

import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";

import "../../styles/pages/general/Login.css";

export default function Login() {

  const navigate = useNavigate();

  // Location object (om state door te geven tussen routes)
  const location = useLocation();

  // ===== FORM STATE =====
  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const successMessage = location.state?.message;

  // ===== FORM INPUT HANDLER =====
  function handleChange(e) {

    // Form state updaten op basis van input name
    setForm({ ...form, [e.target.name]: e.target.value });

    // Error resetten bij nieuwe input
    setError("");
  }

  // ===== FORM SUBMIT =====
  async function handleSubmit(e) {

    // Voorkom page reload
    e.preventDefault();

    // Reset error en zet loading aan
    setError("");
    setLoading(true);

    try {
      // POST request naar login endpoint
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      // Response JSON uitlezen
      const data = await response.json();

      // Als login mislukt is
      if (!response.ok) {
        setError(data.error || "Inloggen mislukt.");
        setLoading(false);
        return;
      }

      // ===== LOGIN SUCCES =====

      // Token en user opslaan in localStorage
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      // Redirect op basis van gebruikersrol
      if (data.user.role === "admin") {
        navigate("/admin/dashboard");
      } else {
        navigate("/user/dashboard");
      }

    } catch (err) {
      // Netwerk- of serverfout
      setError("Kan geen verbinding maken met de server.");
      setLoading(false);
    }
  }

  return (
    <div className="login-page">

      {/* Navbar bovenaan */}
      <Navbar />

      <div className="login-container">
        <h1 className="login-title">Log in</h1>

        {/* Login formulier */}
        <form className="login-form" onSubmit={handleSubmit}>

          {/* Succesmelding (bv. na registratie) */}
          {successMessage && (
            <p className="login-success">{successMessage}</p>
          )}

          {/* Foutmelding */}
          {error && <p className="login-error">{error}</p>}

          {/* Email input */}
          <input
            type="email"
            name="email"
            placeholder="E-mailadres"
            className="login-input"
            value={form.email}
            onChange={handleChange}
            required
          />

          {/* Wachtwoord input */}
          <input
            type="password"
            name="password"
            placeholder="Wachtwoord"
            className="login-input"
            value={form.password}
            onChange={handleChange}
            required
          />

          {/* Submit knop */}
          <button
            className="login-btn"
            type="submit"
            disabled={loading}
          >
            {loading ? "Bezig..." : "Inloggen"}
          </button>

          {/* Kleine tekst onder formulier */}
          <p className="login-small-text">
            Nog geen account?
          </p>

          {/* Navigatie naar signup */}
          <button
            className="register-btn"
            type="button"
            onClick={() => navigate("/signup")}
          >
            Account aanmaken
          </button>
        </form>
      </div>

      {/* Footer onderaan */}
      <Footer />
    </div>
  );
}