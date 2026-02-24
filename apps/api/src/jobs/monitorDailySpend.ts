// Spend monitoring is now handled by the parent app which owns the creative wallet.
// Local TokenTransaction spend records are no longer written, so this job is a no-op.
export async function monitorDailySpend(): Promise<void> {
  console.info("[monitorDailySpend] no-op: spend monitoring handled by parent app");
}
