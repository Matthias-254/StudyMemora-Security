// Alleen een geweigerde Bearer-sessie vraagt om opnieuw inloggen.
// Een fout bevestigingswachtwoord (401) of onvoldoende rechten (403) behoudt de sessie.
export async function apiFetch(url, options = {}) {
  const response = await fetch(url, options);
  if (response.status === 401 && /^Bearer\b/i.test(response.headers.get("WWW-Authenticate") || "")) {
    const sent = new Headers(options.headers).get("Authorization");
    const current = localStorage.getItem("token");
    // Een late response van een oude sessie mag een nieuwe login niet wissen.
    if (!current || sent === `Bearer ${current}`) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.replace("/login");
    }
  }
  return response;
}

export function apiError(response) {
  if (response.status === 403) return "Je hebt onvoldoende rechten voor deze actie.";
  if (response.status === 401) return "Log opnieuw in om verder te gaan.";
  return "De aanvraag is mislukt. Probeer opnieuw.";
}

// Verwerk een foutresponse nooit als profiel, dashboard of lijst.
export function readApiJson(response) {
  if (!response.ok) throw new Error(apiError(response));
  return response.json();
}
