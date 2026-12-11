import "server-only";
import { db } from "./db";

/** On peut signer à partir de 30 min avant le début du créneau et jusqu'à 12 h après sa fin. */
export function canSign(slot: { startsAt: Date; endsAt: Date }, now = new Date()) {
  return now.getTime() >= slot.startsAt.getTime() - 30 * 60_000 && now.getTime() <= slot.endsAt.getTime() + 12 * 3600_000;
}

const MAX_SIGNATURE = 150_000;

export function validSignature(dataUrl: string) {
  return dataUrl.startsWith("data:image/png;base64,") && dataUrl.length < MAX_SIGNATURE && dataUrl.length > 200;
}

export async function recordAttendance(params: {
  slotId: string;
  learnerId?: string;
  trainerId?: string;
  present: boolean;
  signature?: string | null;
  ipAddress?: string | null;
}) {
  const { slotId, learnerId, trainerId, present } = params;
  const data = {
    present,
    signature: params.signature ?? null,
    signedAt: params.signature ? new Date() : null,
    ipAddress: params.ipAddress ?? null,
  };
  if (learnerId)
    return db.attendance.upsert({ where: { slotId_learnerId: { slotId, learnerId } }, create: { slotId, learnerId, ...data }, update: data });
  if (trainerId)
    return db.attendance.upsert({ where: { slotId_trainerId: { slotId, trainerId } }, create: { slotId, trainerId, ...data }, update: data });
  throw new Error("Participant manquant");
}
