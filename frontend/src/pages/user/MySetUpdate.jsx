import { apiFetch, apiError, readApiJson } from "../../utils/apiFetch";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "../../styles/pages/user/MySetUpdate.css";

const API_URL = "http://localhost:3000/api/flashcard-sets";
const SCHOOLS_URL = "http://localhost:3000/api/flashcard-sets/schools";

export default function MySetUpdate() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const [isSchoolSet, setIsSchoolSet] = useState(false);
  const [isPrivate, setIsPrivate] = useState(true);

  const [schools, setSchools] = useState([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [year, setYear] = useState("");
  const [opleiding, setOpleiding] = useState("");
  const [subjectText, setSubjectText] = useState("");

  const [cards, setCards] = useState([]);

  /* =========================
     🆕 Bestaande set ophalen
     ========================= */
  useEffect(() => {
    const token = localStorage.getItem("token");

    apiFetch(`${API_URL}/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readApiJson)
      .then(data => {
        const set = data.set;

        setTitle(set.title);
        setDescription(set.description || "");
        setSubjectText(set.subject || "");
        setIsPrivate(set.visibility === "private");
        setCards(data.cards || []);

        if (set.subject) setIsSchoolSet(true);
      })
      .catch(err => alert(err.message));
  }, [id]);

  /* =========================
     🏫 Scholen ophalen
     ========================= */
  useEffect(() => {
    const token = localStorage.getItem("token");
    apiFetch(SCHOOLS_URL, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(readApiJson)
      .then(data => setSchools(data || []))
      .catch(err => alert(err.message));
  }, []);

  const subjectFinal = useMemo(() => {
    if (!isSchoolSet) return "";
    return subjectText.trim();
  }, [subjectText, isSchoolSet]);

  const updateCard = (i, field, value) => {
    setCards(prev => {
      const copy = [...prev];
      copy[i] = { ...copy[i], [field]: value };
      return copy;
    });
  };

  const addCard = () =>
    setCards(prev => [...prev, { question: "", answer: "" }]);

  const removeCard = (i) =>
    setCards(prev => prev.filter((_, index) => index !== i));

  const toggleSchoolSet = () => {
    setIsSchoolSet(prev => {
      const next = !prev;
      if (!next) {
        setSelectedSchoolId("");
        setYear("");
        setOpleiding("");
        setSubjectText("");
      }
      return next;
    });
  };

  /* =========================
     🆕 UPDATE (PUT)
     ========================= */
  const handleSave = async () => {
    const cleanedCards = cards
      .map(c => ({
        question: c.question.trim(),
        answer: c.answer.trim(),
      }))
      .filter(c => c.question || c.answer);

    if (!title.trim()) return alert("Titel is verplicht");
    if (cleanedCards.length === 0)
      return alert("Minstens één kaart is verplicht");
    if (cleanedCards.some(c => !c.question || !c.answer))
      return alert("Vul voor elke kaart zowel de vraag als het antwoord in.");

    const token = localStorage.getItem("token");

    const selectedSchoolName =
      isSchoolSet && selectedSchoolId
        ? schools.find(s => String(s.id) === String(selectedSchoolId))?.name || ""
        : "";

    const payload = {
      title: title.trim(),
      description: description.trim(),
      visibility: isPrivate ? "private" : "community",
      school: isSchoolSet ? selectedSchoolName : "",
      year,
      opleiding,
      subject: subjectFinal,
      cards: cleanedCards,
    };

    const res = await apiFetch(`${API_URL}/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return alert(apiError(res));
    navigate("/user/my-sets");
  };

  return (
    <div className="mysetupdate-page">
      <header className="mysetupdate-topbar">
        <button
          className="mysetupdate-back-link"
          onClick={() => navigate("/user/my-sets")}
        >
          ← Mijn Sets
        </button>
        <h1 className="mysetupdate-title">Set Bewerken</h1>
      </header>

      <div className="mysetupdate-wrapper">
        <section className="mysetupdate-card">
          <h2>Set Informatie</h2>

          <div className="mysetupdate-form-row">
            <label>Titel</label>
            <input value={title} onChange={e => setTitle(e.target.value)} />
          </div>

          <div className="mysetupdate-form-row">
            <label>Beschrijving</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div className="mysetupdate-form-row checkbox-row">
            <label className="checkbox-label">
              Privé
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={() => setIsPrivate(p => !p)}
              />
            </label>
          </div>

          <div className="mysetupdate-form-row checkbox-row">
            <label className="checkbox-label">
              Deel van School
              <input
                type="checkbox"
                checked={isSchoolSet}
                onChange={toggleSchoolSet}
              />
            </label>
          </div>
        </section>

        <h2 className="mysetupdate-section-title">
          Flashcards: {cards.length}
        </h2>

        {cards.map((card, i) => (
          <section className="mysetupdate-card" key={i}>
            <div className="mysetupdate-card-header">
              <h3>Kaart {i + 1}</h3>
              <button
                className="mysetupdate-delete"
                onClick={() => removeCard(i)}
              >
                Wissen
              </button>
            </div>

            <div className="mysetupdate-two-col">
              <input
                value={card.question}
                onChange={e => updateCard(i, "question", e.target.value)}
                placeholder="Vraag"
              />
              <input
                value={card.answer}
                onChange={e => updateCard(i, "answer", e.target.value)}
                placeholder="Antwoord"
              />
            </div>
          </section>
        ))}

        <button className="mysetupdate-add-btn" onClick={addCard}>
          + Kaart toevoegen
        </button>

        <div className="mysetupdate-actions">
          <button onClick={() => navigate("/user/my-sets")}>
            Annuleren
          </button>
          <button className="primary" onClick={handleSave}>
            Wijzigingen opslaan
          </button>
        </div>
      </div>
    </div>
  );
}
