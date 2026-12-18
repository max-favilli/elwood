namespace Elwood.Core;

/// <summary>Host options for one evaluation. Options are not stored on the engine.</summary>
public sealed class ElwoodEvaluationOptions
{
    /// <summary>
    /// Supplies the current instant to now(), utcNow()/utcnow(), and the current-time
    /// fallback of toUnixTimeSeconds(). Null uses the system UTC clock.
    /// The callback is read once per clock-function invocation, not once per evaluation.
    /// Return a fixed instant for reproducible replay, or use TimeProvider.GetUtcNow.
    /// </summary>
    public Func<DateTimeOffset>? Clock { get; init; }
}
