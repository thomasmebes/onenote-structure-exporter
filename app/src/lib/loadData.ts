import { emptyNotebook, type NotebookData } from "../types";

declare global {
  interface Window {
    __NOTEBOOK_DATA?: NotebookData;
    __NOTEBOOK_LOAD_ERROR?: boolean;
  }
}

export function loadNotebookData(): NotebookData {
  // Daten kommen aus einer separaten <basename>.data.js-Datei, die
  // window.__NOTEBOOK_DATA setzt. Vorteil gegenueber inline: HTML bleibt
  // klein, JSON kann unabhaengig erneuert werden, mehrere Notebooks
  // moeglich.
  const data = window.__NOTEBOOK_DATA;
  if (!data || typeof data !== "object") {
    if (window.__NOTEBOOK_LOAD_ERROR) {
      console.warn(
        "Datenfile (.data.js) konnte nicht geladen werden. " +
          "Bitte sicherstellen, dass die Datei adjacent zur HTML-Datei liegt.",
      );
    }
    return emptyNotebook;
  }
  return data;
}

export function notebookLoadError(): boolean {
  return window.__NOTEBOOK_LOAD_ERROR === true;
}
