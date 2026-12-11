// Définition déclarative des fiches « contacts » : un seul moteur CRUD pour
// entreprises, stagiaires, formateurs et financeurs.

export type FieldType = "text" | "email" | "textarea" | "number" | "checkbox" | "select";

export type Field = {
  name: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  /** Options chargées depuis une autre entité (ex. entreprise d'un stagiaire). */
  relation?: "company";
  wide?: boolean;
};

export type Column = { key: string; label: string };

export type EntityKind = "company" | "learner" | "trainer" | "funder";

export type EntityConfig = {
  kind: EntityKind;
  path: string;
  title: string;
  singular: string;
  newLabel: string;
  fields: Field[];
  columns: Column[];
  searchFields: string[];
  orderBy: Record<string, "asc" | "desc">;
  displayName: (row: Record<string, unknown>) => string;
};

export const funderTypes = [
  { value: "OPCO", label: "OPCO" },
  { value: "CPF", label: "CPF (Mon Compte Formation)" },
  { value: "FRANCE_TRAVAIL", label: "France Travail" },
  { value: "REGION", label: "Région" },
  { value: "COMPANY", label: "Entreprise (plan de développement)" },
  { value: "OTHER", label: "Autre" },
];

export const entities: Record<EntityKind, EntityConfig> = {
  company: {
    kind: "company",
    path: "/entreprises",
    title: "Entreprises",
    singular: "entreprise",
    newLabel: "Nouvelle entreprise",
    fields: [
      { name: "name", label: "Raison sociale", required: true },
      { name: "siret", label: "SIRET" },
      { name: "contactName", label: "Interlocuteur" },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Téléphone" },
      { name: "address", label: "Adresse", wide: true },
      { name: "postalCode", label: "Code postal" },
      { name: "city", label: "Ville" },
    ],
    columns: [
      { key: "name", label: "Raison sociale" },
      { key: "city", label: "Ville" },
      { key: "contactName", label: "Interlocuteur" },
      { key: "email", label: "Email" },
    ],
    searchFields: ["name", "siret", "city", "contactName"],
    orderBy: { name: "asc" },
    displayName: (r) => String(r.name),
  },
  learner: {
    kind: "learner",
    path: "/stagiaires",
    title: "Stagiaires",
    singular: "stagiaire",
    newLabel: "Nouveau stagiaire",
    fields: [
      { name: "lastName", label: "Nom", required: true },
      { name: "firstName", label: "Prénom", required: true },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Téléphone" },
      { name: "jobTitle", label: "Fonction" },
      { name: "companyId", label: "Entreprise", type: "select", relation: "company" },
      { name: "disability", label: "Situation de handicap déclarée", type: "checkbox" },
      { name: "disabilityNote", label: "Adaptations nécessaires", type: "textarea" },
    ],
    columns: [
      { key: "lastName", label: "Nom" },
      { key: "firstName", label: "Prénom" },
      { key: "company.name", label: "Entreprise" },
      { key: "email", label: "Email" },
    ],
    searchFields: ["lastName", "firstName", "email"],
    orderBy: { lastName: "asc" },
    displayName: (r) => `${r.firstName} ${r.lastName}`,
  },
  trainer: {
    kind: "trainer",
    path: "/formateurs",
    title: "Formateurs",
    singular: "formateur",
    newLabel: "Nouveau formateur",
    fields: [
      { name: "lastName", label: "Nom", required: true },
      { name: "firstName", label: "Prénom", required: true },
      { name: "email", label: "Email", type: "email" },
      { name: "phone", label: "Téléphone" },
      { name: "dailyRate", label: "Tarif journalier HT (€)", type: "number" },
      { name: "isSubcontractor", label: "Sous-traitant (formateur externe)", type: "checkbox" },
      { name: "skills", label: "Domaines de compétence", type: "textarea" },
    ],
    columns: [
      { key: "lastName", label: "Nom" },
      { key: "firstName", label: "Prénom" },
      { key: "email", label: "Email" },
      { key: "isSubcontractor", label: "Sous-traitant" },
    ],
    searchFields: ["lastName", "firstName", "email", "skills"],
    orderBy: { lastName: "asc" },
    displayName: (r) => `${r.firstName} ${r.lastName}`,
  },
  funder: {
    kind: "funder",
    path: "/financeurs",
    title: "Financeurs",
    singular: "financeur",
    newLabel: "Nouveau financeur",
    fields: [
      { name: "name", label: "Nom", required: true },
      { name: "type", label: "Type de financement", type: "select", required: true, options: funderTypes },
      { name: "email", label: "Email", type: "email" },
      { name: "address", label: "Adresse", wide: true },
    ],
    columns: [
      { key: "name", label: "Nom" },
      { key: "type", label: "Type" },
      { key: "email", label: "Email" },
    ],
    searchFields: ["name"],
    orderBy: { name: "asc" },
    displayName: (r) => String(r.name),
  },
};
