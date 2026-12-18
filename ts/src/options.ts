/** Host options for one evaluation; never stored as global engine state. */
export interface ElwoodEvaluationOptions {
  /**
   * Supplies the current instant to now(), utcNow()/utcnow(), and the current-time
   * fallback of toUnixTimeSeconds(). Omit to use the system clock.
   * Called once per clock-function invocation, not once per evaluation.
   * Return a valid Date; return a fixed instant for reproducible replay.
   */
  readonly clock?: () => Date;
}
