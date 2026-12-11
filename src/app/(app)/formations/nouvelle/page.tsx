import { ProgramForm } from "../program-form";
import { createProgram } from "../actions";

export default function NewProgramPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Nouvelle formation</h1>
      <ProgramForm action={createProgram} submitLabel="Créer la formation" />
    </div>
  );
}
