// Point d'entrée de l'appli installable : Tempo, plus la synchro montre , le compte, les amis et les groupes.
import './main';
import './pwa/erreurs';
import './pwa/sync';
import './pwa/groups.svelte';
import './pwa/health';
import './pwa/sauvegarde';
import './pwa/onboarding.svelte';

// Les cartes hors ligne ont été retirées de Tempo : on libère la place qu'elles prenaient sur le téléphone
// (base « tempo-cartes », parfois des centaines de Mo). Sans effet si elle n'existe pas.
try { indexedDB.deleteDatabase('tempo-cartes'); } catch { /* navigateur sans IndexedDB */ }
