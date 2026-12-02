export interface PendingScan {
  id: number;
  userId: string;
  uri: string;
  fileName: string;
  createdAt: string;
}

function unavailable(): never {
  throw new Error("Offline scan storage is available only in the installed Android and iOS apps.");
}

export async function savePendingScan(_sourceUri: string, _userId: string): Promise<PendingScan> {
  return unavailable();
}

export async function listPendingScans(_userId: string): Promise<PendingScan[]> {
  return unavailable();
}

export async function removePendingScan(_scan: PendingScan): Promise<void> {
  return unavailable();
}

export async function removePendingScansForUser(_userId: string): Promise<void> {
  return unavailable();
}
