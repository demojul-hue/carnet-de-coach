// Bibliothèques chargées par une balise <script> (cdnjs pour l'aperçu, copie locale pour l'appli installable).
declare const d3: any;
declare const pako: any;
interface Window { [key: string]: any }

// feuille de styles importée comme texte (Vite « ?raw »)
declare module '*.css?raw' { const css: string; export default css; }
