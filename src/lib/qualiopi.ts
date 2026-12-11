/** Référentiel national qualité (Qualiopi) : 7 critères, 32 indicateurs. Libellés résumés. */
export const criteria = [
  { n: 1, title: "Information du public sur les prestations, les délais d'accès et les résultats" },
  { n: 2, title: "Identification précise des objectifs et adaptation aux publics" },
  { n: 3, title: "Adaptation aux publics bénéficiaires des modalités d'accueil, d'accompagnement, de suivi et d'évaluation" },
  { n: 4, title: "Adéquation des moyens pédagogiques, techniques et d'encadrement" },
  { n: 5, title: "Qualification et développement des compétences des personnels" },
  { n: 6, title: "Inscription et investissement dans l'environnement professionnel" },
  { n: 7, title: "Recueil et prise en compte des appréciations et des réclamations" },
];

export type Indicator = { n: number; criterion: number; title: string; scope?: "certif" | "cfa" | "new" };

export const indicators: Indicator[] = [
  { n: 1, criterion: 1, title: "Information accessible et détaillée sur les prestations, délais d'accès, tarifs, accessibilité" },
  { n: 2, criterion: 1, title: "Indicateurs de résultats adaptés à la nature des prestations" },
  { n: 3, criterion: 1, title: "Taux d'obtention des certifications, passerelles, débouchés", scope: "certif" },
  { n: 4, criterion: 2, title: "Analyse du besoin du bénéficiaire" },
  { n: 5, criterion: 2, title: "Objectifs opérationnels et évaluables" },
  { n: 6, criterion: 2, title: "Contenus et modalités de mise en œuvre adaptés aux objectifs et aux publics" },
  { n: 7, criterion: 2, title: "Adéquation du contenu aux exigences de la certification", scope: "certif" },
  { n: 8, criterion: 3, title: "Positionnement et évaluation des acquis à l'entrée" },
  { n: 9, criterion: 3, title: "Information des publics sur les conditions de déroulement" },
  { n: 10, criterion: 3, title: "Adaptation de la prestation, accompagnement et suivi" },
  { n: 11, criterion: 3, title: "Évaluation de l'atteinte des objectifs" },
  { n: 12, criterion: 3, title: "Engagement des bénéficiaires et prévention des ruptures de parcours" },
  { n: 13, criterion: 3, title: "Coordination de l'alternance", scope: "cfa" },
  { n: 14, criterion: 3, title: "Exercice de la citoyenneté", scope: "cfa" },
  { n: 15, criterion: 3, title: "Information des apprentis sur leurs droits et devoirs", scope: "cfa" },
  { n: 16, criterion: 3, title: "Conditions de présentation à la certification", scope: "certif" },
  { n: 17, criterion: 4, title: "Moyens humains et techniques adaptés, environnement approprié" },
  { n: 18, criterion: 4, title: "Coordination des intervenants internes et externes" },
  { n: 19, criterion: 4, title: "Ressources pédagogiques mises à disposition" },
  { n: 20, criterion: 4, title: "Personnels dédiés à l'appui à la mobilité et au handicap", scope: "cfa" },
  { n: 21, criterion: 5, title: "Compétences des intervenants" },
  { n: 22, criterion: 5, title: "Développement des compétences des salariés" },
  { n: 23, criterion: 6, title: "Veille légale et réglementaire" },
  { n: 24, criterion: 6, title: "Veille sur les emplois, les métiers et les compétences" },
  { n: 25, criterion: 6, title: "Veille sur les innovations pédagogiques et technologiques" },
  { n: 26, criterion: 6, title: "Mobilisation des expertises et réseaux pour l'accueil des personnes handicapées" },
  { n: 27, criterion: 6, title: "Conformité de la sous-traitance ou du portage salarial" },
  { n: 28, criterion: 6, title: "Réseau de partenaires pour les formations en situation de travail" },
  { n: 29, criterion: 6, title: "Insertion professionnelle ou poursuite d'études", scope: "cfa" },
  { n: 30, criterion: 7, title: "Recueil des appréciations des parties prenantes" },
  { n: 31, criterion: 7, title: "Traitement des difficultés et des réclamations" },
  { n: 32, criterion: 7, title: "Mesures d'amélioration continue" },
];

export const scopeLabel = { certif: "formations certifiantes", cfa: "CFA uniquement", new: "" } as const;
