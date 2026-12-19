# Reprise des données Digiforma

1. **Export** : depuis l'onglet Digiforma connecté, les pages de chaque session sont lues
   (fiche, programme, intervenants, dates, clients…) et enregistrées en deux fichiers JSON :
   l'export brut des pages et les détails (créneaux, tarifs, clients et apprenants).
2. **Normalisation** : `python3 -I scripts/digiforma/normalize.py export.json details.json digiforma-import.json`
   produit un fichier au format DA-Format (programmes, lieux, intervenants, entreprises,
   financeurs, apprenants, sessions avec créneaux et inscriptions).
3. **Import** : `node prisma/import-digiforma.mjs digiforma-import.json --dry-run` pour simuler,
   puis sans `--dry-run`. Le script est rejouable : une session déjà présente (même référence,
   le code « AF… » de Digiforma) est ignorée ; les fiches existantes sont réutilisées
   (programme par titre, entreprise par nom, apprenant par e-mail ou nom).

En production (Docker) :

```sh
docker cp prisma/import-digiforma.mjs daformat-app-1:/app/prisma/
docker cp digiforma-import.json daformat-app-1:/tmp/
docker exec daformat-app-1 node prisma/import-digiforma.mjs /tmp/digiforma-import.json --dry-run
docker exec daformat-app-1 node prisma/import-digiforma.mjs /tmp/digiforma-import.json
```

Les fichiers de données contiennent des informations personnelles : ne pas les committer.

## CRM (opportunités)

`python3 -I scripts/digiforma/normalize_crm.py crm.json actions.json programmes.json digiforma-crm-import.json`
puis `node prisma/import-digiforma-crm.mjs digiforma-crm-import.json [--dry-run]`.
Chaque opportunité garde sa référence Digiforma dans `source` (« Digiforma #id ») : un second passage
n'en recrée aucune. L'étape Digiforma d'origine, le statut client, le financement et le commercial
sont repris dans la demande initiale ; l'historique des actions devient des notes.
