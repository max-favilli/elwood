# Reproducible evaluation time

Available in **Elwood.Core / Elwood.Json / @elwood-lang/core 0.7.28**. A host can supply the current instant for one evaluation, so a replay takes the same time-dependent branch as the original event. The host chooses and retains the replay instant, for example the original event's processing timestamp.

## .NET

```csharp
using Elwood.Core;
using Elwood.Json;

var engine = new ElwoodEngine(JsonNodeValueFactory.Instance);
var input = JsonNodeValueFactory.Instance.Parse("""
    { "expiresAt": "2020-07-13T00:00:00Z" }
    """);
var replayInstant = DateTimeOffset.Parse("2020-07-12T14:57:08Z");
var script = """
    let nowStr = now("yyyy-MM-ddTHH:mm:ssZ")
    return if nowStr < $.expiresAt then "active" else "expired"
    """;

var result = engine.Execute(script, input,
    options: new ElwoodEvaluationOptions { Clock = () => replayInstant });
// result.Success == true; result.Value.GetStringValue() == "active"
```

`Elwood.Core.ElwoodEvaluationOptions.Clock` is an init-only `Func<DateTimeOffset>?`. It is the last optional `options` argument of all four engine entry points:

```csharp
Evaluate(expression, input, bindings: null, options: options);
Execute(script, input, bindings: null, options: options);
EvaluateTo(expression, input, consume, bindings: null, options: options);
ExecuteTo(script, input, consume, bindings: null, options: options);
```

Existing overloads remain available for binaries compiled against earlier packages. Bindings still occupy their existing argument position. Direct AST hosts can use `new Evaluator(factory, extensions: null, options: options)`; an evaluator is scoped to one evaluation and is not shared between concurrent calls. The engine creates a new evaluator per call, so the same engine can run live and fixed-clock calls simultaneously. Lazy results read the same evaluation's clock when materialized or consumed inside `EvaluateTo` / `ExecuteTo`.

An existing `TimeProvider` can be used without an adapter package: `new ElwoodEvaluationOptions { Clock = replayTimeProvider.GetUtcNow }`. Instants returned with a nonzero offset are normalized to UTC before `now` / `utcNow` formatting.

## TypeScript / JavaScript

```typescript
import { execute, type ElwoodEvaluationOptions } from '@elwood-lang/core';

const options: ElwoodEvaluationOptions = {
  clock: () => new Date('2020-07-12T14:57:08Z'),
};
const result = execute(
  `let nowStr = now("yyyy-MM-ddTHH:mm:ssZ")
   return if nowStr < $.expiresAt then "active" else "expired"`,
  { expiresAt: '2020-07-13T00:00:00Z' },
  undefined, // optional variable bindings
  options,
);
// result.success === true; result.value === 'active'
```

Both `evaluate(expression, input, bindings?, options?)` and `execute(script, input, bindings?, options?)` accept the exported `ElwoodEvaluationOptions` interface. Its optional, readonly `clock` callback has type `() => Date`. Return a valid `Date`; an invalid result produces an evaluation diagnostic. The clock travels with the evaluation's scope and its child scopes, including lambdas, memo closures and interpolation. It is not a module-global setting. Nested evaluations invoked by host callbacks have their own options. The synchronous TypeScript engine also supports interleaved calls without sharing their clocks.

## Functions and read semantics

| Function | Clock behavior |
| --- | --- |
| `now()` / `now(format)` | Reads once and formats UTC. Default format remains `yyyy-MM-ddTHH:mm:ssZ`. |
| `now(format, timezone)` | Reads once, then converts that instant to the IANA timezone, including DST and date rollover. |
| `utcNow(format?)` / `utcnow(format?)` | Reads once and formats UTC; a timezone argument is still ignored. |
| `toUnixTimeSeconds()` | Reads once only when there is no explicit date argument or date target and the function defaults to the current time. Returns the existing string representation of Unix seconds. |

These are all built-in current-time functions; there is no built-in `today()`. Method-call forms use the same clock. `add`, `dateFormat` / `tryDateFormat`, date `toString` and explicit-date `toUnixTimeSeconds` use their date input and have no language-level current-time default.

The engine captures the callback for the evaluation, **not its returned instant**. Each invocation that needs the clock calls it once. A constant callback makes repeated `now()` calls identical; an advancing callback can return different instants within one evaluation. Existing language semantics still apply: a memoized function may cache its result, and an unselected conditional branch is not evaluated. Omitting options, or omitting the clock, preserves the system-clock behavior.

Date parsing and supported format strings retain their existing engine-specific behavior. Use complete timestamps with explicit offsets for portable replay; incomplete date strings can be ambiguous, and .NET parsing can fill omitted components from the system date. The clock does not override parsing, random GUID generation, custom extension internals or connector/system timestamps. It does not expose a YAML setting or change the clocks of the Pipeline runtime.

## Verification

Both engines run the shared [clock fixtures](../spec/host-options/clock.json), separate from the input-only playground fixtures because they require host options. Tests cover UTC/default/custom formats, timezone conversion, aliases, Unix seconds, the expiry branch, nested scopes and repeated calls. Engine-specific tests cover the live default, per-invocation read counts, explicit-date operations, isolated simultaneous .NET calls, nested/interleaved TypeScript calls, and .NET streaming consumption.
