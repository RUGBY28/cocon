# Cocon

Appli web personnelle pour iPad : habitudes, tâches, agenda, budget, liste d'envies, planning de ménage, repas et courses. Tout reste sur l'appareil, rien n'est envoyé.

- **Essayer sur un ordinateur :** `python3 -m http.server 8123` puis http://localhost:8123
- **Tests :** `node --test tests/`
- **Mettre à jour :** changer `VERSION` dans `sw.js` à chaque mise en ligne
- **Ajouter une page :** créer un fichier dans `js/pages/`, l'ajouter dans `js/pages.js` et dans la liste de `sw.js`
- **Changer la forme des données :** augmenter `VERSION` dans `js/etat.js` et ajouter une étape dans `MIGRATIONS`, sans rien supprimer

Les relevés (PDF ou CSV) sont lus sur l'appareil avec [PDF.js](https://mozilla.github.io/pdf.js/) de Mozilla (licence Apache 2.0, dossier `lib/`). Ceux des tests sont inventés et fabriqués par `tests/releves-inventes.mjs`.

Ne jamais ajouter ici de relevé de compte, de sauvegarde ou d'information personnelle.
