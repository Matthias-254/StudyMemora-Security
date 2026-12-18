import { apiFetch } from "../../utils/apiFetch";
// React hooks
import { useEffect, useMemo, useState } from "react";

// Navigatie en locatie
import { useNavigate, useLocation } from "react-router-dom";

// CSS voor deze pagina
import "../../styles/pages/user/MakeSet.css";

// API endpoints
const API_URL = "http://localhost:3000/api/flashcard-sets";
const SCHOOLS_URL = "http://localhost:3000/api/flashcard-sets/schools";

// Component om een set aan te maken
export default function MakeSet() {

  // Navigatie functie
  const navigate = useNavigate();

  // Haalt eventuele AI flashcards op
  const location = useLocation();

  // Titel van set
  const [title, setTitle] = useState("");

  // Beschrijving van set
  const [description, setDescription] = useState("");

  // Privé of community set
  const [isPrivate, setIsPrivate] = useState(true);

  // Is dit een school-set?
  const [isSchoolSet, setIsSchoolSet] = useState(false);

  // School naam (tekstveld)
  const [schoolText, setSchoolText] = useState("");

  // Lijst van scholen
  const [schools, setSchools] = useState([]);

  // Laden van scholen
  const [schoolsLoading, setSchoolsLoading] = useState(false);

  // Fout bij ophalen scholen
  const [schoolsError, setSchoolsError] = useState("");

  // Extra school info
  const [year, setYear] = useState("");
  const [opleiding, setOpleiding] = useState("");
  const [subjectText, setSubjectText] = useState("");

  // Flashcards (AI of lege start)
  const [cards, setCards] = useState(() => {
    return location.state?.flashcards?.length
      ? location.state.flashcards
      : [
          { question: "", answer: "" },
          { question: "", answer: "" },
        ];
  });

  // Vak enkel gebruiken bij school-set
  const subjectFinal = useMemo(
    () => (isSchoolSet ? subjectText.trim() : ""),
    [subjectText, isSchoolSet]
  );

  // Schoolnaam enkel gebruiken bij school-set
  const schoolName = useMemo(
    () => (isSchoolSet ? schoolText.trim() : ""),
    [schoolText, isSchoolSet]
  );

  // Haalt scholen op bij laden van pagina
  useEffect(() => {
    fetchSchools();
  }, []);

  // Ophalen van scholen uit backend
  async function fetchSchools() {
    setSchoolsLoading(true);
    setSchoolsError("");

    try {
      const token = localStorage.getItem("token");
      const res = await apiFetch(SCHOOLS_URL, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Kon scholen niet ophalen");

      const data = await res.json();
      setSchools(Array.isArray(data) ? data : []);

    } catch (e) {
      setSchoolsError(e.message);
    } finally {
      setSchoolsLoading(false);
    }
  }

  // Wijzigt vraag of antwoord van kaart
  const updateCard = (i, field, value) => {
    setCards((prev) => {
      const copy = [...prev];
      copy[i] = { ...copy[i], [field]: value };
      return copy;
    });
  };

  // Voegt een nieuwe lege kaart toe
  const addCard = () =>
    setCards((prev) => [...prev, { question: "", answer: "" }]);

  // Verwijdert een kaart
  const removeCard = (i) =>
    setCards((prev) => prev.filter((_, index) => index !== i));

  // Zet school-set aan/uit
  const toggleSchoolSet = () => {
    setIsSchoolSet((prev) => {
      const next = !prev;
      if (!next) {
        setSchoolText("");
        setYear("");
        setOpleiding("");
        setSubjectText("");
      }
      return next;
    });
  };

  // Slaat de set op in backend
  const handleSave = async () => {

    // Maakt kaarten proper
    const cleanedCards = cards
      .map((c) => ({
        question: c.question.trim(),
        answer: c.answer.trim(),
      }))
      .filter((c) => c.question && c.answer);

    // Basis validatie
    if (!title.trim()) return alert("Titel is verplicht");
    if (cleanedCards.length === 0)
      return alert("Minstens één kaart is verplicht");

    // Extra validatie bij school-set
    if (isSchoolSet) {
      if (!schoolName) return alert("School is verplicht");
      if (!subjectFinal) return alert("Vak is verplicht");
    }

    const token = localStorage.getItem("token");

    // Data voor backend
    const payload = {
      title: title.trim(),
      description: description.trim(),
      visibility: isPrivate ? "private" : "community",
      school: schoolName,
      year: isSchoolSet ? year.trim() : "",
      opleiding: isSchoolSet ? opleiding.trim() : "",
      subject: subjectFinal,
      cards: cleanedCards,
    };

    try {
      const res = await apiFetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error();

      navigate("/user/my-sets");

    } catch {
      alert("Opslaan mislukt");
    }
  };

  // UI renderen
  return (
    <div className="makeset-page">

      {/* Bovenbalk */}
      <header className="makeset-topbar">
        <button className="back-link" onClick={() => navigate("/user/dashboard")}>
          ← Dashboard
        </button>
        <h1 className="topbar-title">Nieuwe Set Aanmaken</h1>
      </header>

      <div className="makeset-wrapper">

        {/* Info bij AI flashcards */}
        {location.state?.flashcards && (
          <div className="ai-info">
            🤖 Deze flashcards zijn automatisch gegenereerd. Controleer ze.
          </div>
        )}

        {/* Set informatie */}
        <section className="card">
          <h2>Set Informatie</h2>

          <div className="form-row">
            <label>Titel</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="form-row">
            <label>Beschrijving</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-row checkbox-row">
            <label className="checkbox-label">
              Privé
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={() => setIsPrivate((p) => !p)}
              />
            </label>
          </div>

          <div className="form-row checkbox-row">
            <label className="checkbox-label">
              Deel van School
              <input
                type="checkbox"
                checked={isSchoolSet}
                onChange={toggleSchoolSet}
              />
            </label>
          </div>

          {/* Extra velden bij school-set */}
          {isSchoolSet && (
            <>
              <div className="form-row">
                <label>School</label>
                <input
                  list="schools-list"
                  value={schoolText}
                  onChange={(e) => setSchoolText(e.target.value)}
                />
                <datalist id="schools-list">
                  {schools.map((s) => (
                    <option key={s.id} value={s.name} />
                  ))}
                </datalist>
                {schoolsError && (
                  <div className="error">{schoolsError}</div>
                )}
              </div>

              <div className="grid-2">
                <div className="form-row">
                  <label>Jaar</label>
                  <select value={year} onChange={(e) => setYear(e.target.value)}>
                    <option value="">Selecteer</option>
                    <option value="1">1</option>
                    <option value="2">2</option>
                    <option value="3">3</option>
                  </select>
                </div>

                <div className="form-row">
                  <label>Vak</label>
                  <input
                    value={subjectText}
                    onChange={(e) => setSubjectText(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <label>Opleiding</label>
                <input
                  value={opleiding}
                  onChange={(e) => setOpleiding(e.target.value)}
                />
              </div>
            </>
          )}
        </section>

        {/* Flashcards */}
        <h2 className="section-title">Flashcards: {cards.length}</h2>

        {cards.map((card, i) => (
          <section className="card" key={i}>
            <div className="card-header">
              <h3>Kaart {i + 1}</h3>
              <button className="delete" onClick={() => removeCard(i)}>
                Wissen
              </button>
            </div>

            <div className="two-col">
              <input
                placeholder="Vraag"
                value={card.question}
                onChange={(e) =>
                  updateCard(i, "question", e.target.value)
                }
              />
              <input
                placeholder="Antwoord"
                value={card.answer}
                onChange={(e) =>
                  updateCard(i, "answer", e.target.value)
                }
              />
            </div>
          </section>
        ))}

        {/* Nieuwe kaart toevoegen */}
        <button className="add-btn" onClick={addCard}>
          + Kaart toevoegen
        </button>

        {/* Acties */}
        <div className="actions">
          <button onClick={() => navigate("/user/dashboard")}>
            Annuleren
          </button>
          <button className="primary" onClick={handleSave}>
            Set Opslaan
          </button>
        </div>
      </div>
    </div>
  );
}
