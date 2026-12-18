# Elwood Syntax Reference

## Overview

Elwood is a functional JSON transformation DSL combining JSONPath navigation, KQL-style pipes, and LINQ-style lambda expressions.

---

## Navigation (JSONPath)

```
$                         Root of the input document (always the Execute input parameter)
$.field                   Property access
$.obj["@attr"]            Bracket property access (special characters)
obj[key]                  Property by computed key (string, number or boolean); null if absent
$.nested.field            Nested property access
$.nullable?.child         Optional chaining — returns null if nullable is null
$[0]                      Array index
$[*]                      All array elements (wildcard)
$[2:5]                    Array slice (elements 2,3,4)
$[:3]                     First 3 elements
$[5:]                     From index 5 to end
$[-2:]                    Last 2 elements
$..field                  Recursive descent (find in all descendants)
```

Property access auto-maps over arrays: `$.items[*].name` extracts `name` from each item.

Keywords are valid property names after `.` and `?.` (for example `$.from.address`, `$?.null` and `$.items[*].match`), and as unquoted object keys (`{ from: $.x, on: 1 }`); their meanings elsewhere are unchanged.

### Optional Chaining (`?.`) and Trailing `?`

Two forms of optional property access:

- **`?.prop`** — null-safe navigation: returns null if the **target** is null
- **`prop?`** — optional property: returns null if the **property** doesn't exist on the target

Strict access (`.`) throws when the property is missing or the target is null.

```
$.variant.sku              Throws if $.variant is null or has no 'sku' property
$.variant?.sku             Returns null if $.variant is null OR if 'sku' doesn't exist
$.variant.sku?             Returns null if 'sku' doesn't exist on $.variant
$?.optional_field          Returns null if the root object has no 'optional_field'
$.default_address?         Returns null if 'default_address' doesn't exist
$?.address?.street         Chain from root — short-circuits at first null/missing
```

Combine with `.omitNulls()` for the common pattern of building objects from nullable fields:

```
{ name: $.name, sku: $.variant?.sku, addr: $.default_address? }.omitNulls()
```

## Literals

```
"hello"  or  'hello'      String (double or single quotes)
42                         Integer
3.14                       Decimal
true / false               Boolean
null                       Null
[1, 2, 3]                 Array
{ key: value, k2: v2 }    Object
```

## String Interpolation

Use backticks with `{expression}` placeholders:

```
`{$.firstName} {$.lastName} is {$.age} years old`
```

String concatenation with `+` for strings containing `{}`:

```
"query { items(first: " + $.count.toString() + ") }"
```

## Spread Operator

Copy all properties from an object into a new object:

```
{ ...original, newProp: "value" }
{ ...base, ...overrides, computed: expr }
```

## Computed Property Keys

Use `[expression]` for dynamic property names (like JavaScript):

```
{ [$.fieldName]: $.fieldValue }
{ [`prefix_{$.id}`]: $.data }
{ ...obj, [dynamicKey]: newValue }
```

## Pipes

Pipes transform data left-to-right, KQL-style:

```
expression | operation1 | operation2 | ...
```

### Collection Operations

| Operator | Syntax | Description |
|---|---|---|
| `where` | `\| where predicate` | Filter items |
| `select` | `\| select projection` | Transform each item |
| `selectMany` | `\| selectMany projection` | Flatten nested results |
| `orderBy` | `\| orderBy key [asc\|desc]` | Sort (multi-key with commas) |
| `groupBy` | `\| groupBy key` | Group → objects with `.key` and `.items` |
| `indexBy` | `\| indexBy key` | Object keyed by the selector, for lookups — see [Lookup by key](#lookup-by-key) |
| `distinct` | `\| distinct` | Remove duplicates |
| `take` | `\| take n` | First n items |
| `takeWhile` | `\| takeWhile predicate` | Take items while predicate is true, then stop |
| `skip` | `\| skip n` | Skip n items |
| `batch` | `\| batch n` | Chunk into groups of n |
| `join` | `\| join source on lKey equals rKey [into alias]` | Join two collections |
| `concat` | `\| concat` or `\| concat separator` | Join array into string |
| `index` | `\| index` | Replace items with 0-based indices |
| `reduce` | `\| reduce (acc, x) => expr [from init]` | General-purpose fold |

### Aggregation

| Operator | Description |
|---|---|
| `\| count` | Number of items |
| `\| sum` | Sum of numeric values |
| `\| min` | Minimum value |
| `\| max` | Maximum value |
| `\| first` | First item (optional predicate: `\| first x => x.active`) |
| `\| last` | Last item (optional predicate: `\| last x => x.active`) |

### Quantifiers

| Operator | Syntax | Description |
|---|---|---|
| `any` | `\| any [predicate]` | True if any item matches (no predicate: true if non-empty) |
| `all` | `\| all [predicate]` | True if all items match (no predicate: always true) |

A quantifier scans its input. Placed inside a `where` or `select` over another collection it scans once per row, which costs rows × list size. For "is this value in that list" use [`.in()`](#membership) or `join` instead.

### Repeated scans

`any`, `all`, `where`, and `first`/`last` with a predicate all walk their input. Each is cheap once and expensive when repeated: written inside a lambda, over a collection that is the same for every row, it walks that whole collection once per row.

```
$.files[*] | select f => ($.history[*] | first h => h.fileName == f.name)   // files × history
```

When one such operation adds up to 10 million predicate evaluations over repeated runs, the result carries a **warning** diagnostic naming its line and suggesting the rewrite. The evaluation still succeeds and its value is unaffected. A `memo` does not hide it: a call that misses the cache does the scan.

Scanning a collection that belongs to the row is not reported, however large the total, because that is linear:

```
$.orders[*] | where o => (o.lines | any l => l.qty > 5)                     // each order's own lines
```

The fixes: [`.in()`](#membership) for "is it in the list", [`indexBy`](#lookup-by-key) for "find the row with this key", `join` for combining two collections.

### Lookup by key

`| indexBy key` builds an object keyed by the selector. Read it with `index[key]`.

```
let historyByName = $.history[*] | indexBy h => h.fileName

return $.files[*] | select f => {
  name: f.name,
  action: if historyByName[f.name] == null then "new"
          else if historyByName[f.name].size != f.size then "updated"
          else "unchanged"
}
```

The collection is walked once to build the index and each lookup is constant time, where `history | first h => h.fileName == f.name` walks the history for every file.

- A key with no entry gives `null`.
- The **first** row with a key wins, so `index[k]` is the row `first x => x.key == k` finds.
- Keys are text. A number or boolean key is read by its text, so `byId[row.id]` works with numeric ids; it also means `7` and `"7"` are the same key.
- A row whose key is `null` has no entry, and `index[null]` is `null`.
- For every match rather than the first: `list | groupBy x => x.key | indexBy g => g.key`, then `index[k].items`.

### Pattern Matching

```
expression | match
  "value1" => result1,
  "value2" => result2,
  _ => defaultResult
```

## Lambda Expressions

Named parameter bindings — eliminates the `$$$$$` parent navigation problem:

```
// Single parameter
u => u.name.toLower()

// Multi parameter
(x, y) => x.value + y.value

// In reduce
(acc, item) => acc + item.price
```

### Let bindings in lambda bodies

Lambda bodies can contain `let` bindings for intermediate calculations:

```
$.orders[*] | select o =>
  let total = o.qty * o.price
  let label = if total > 20 then "high" else "low"
  { id: o.id, total: total, label: label }
```

Each `let` creates a scoped variable visible to subsequent `let` bindings and the final expression. This is especially useful for complex transformations inside `select`, `where`, and other pipe operations.

### Implicit $ context

In pipe operations, `$` refers to the current item when no lambda is used:

```
$.users[*] | where $.active | select $.name
// equivalent to:
$.users[*] | where u => u.active | select u => u.name
```

## Let Bindings

Script-scoped immutable variables:

```
let adults = $.users[*] | where u => u.age >= 18
let count = adults | count
return { adults: adults, count: count }
```

Variables are visible to all subsequent bindings and the return expression.

## External Bindings

The host application can inject named variables into the script's scope via the `bindings` parameter:

```csharp
// .NET
engine.Execute(script, input, new Dictionary<string, IElwoodValue>
{
    ["$root"] = fullDocument,
    ["$source"] = sourceInfo,
});
```

```typescript
// TypeScript
execute(script, input, { $root: fullDocument, $source: sourceInfo });
```

Inside the script, these are accessed by name like any other variable:

```
$source.headers.Authorization
$root.parentField
```

**Important**: `$` (rooted paths like `$.field`) always resolves to the **input** parameter, even when a `$root` binding is provided. The `$root` identifier resolves to the binding value. When no `$root` binding is passed, both `$` and `$root` point to the input.

## Memoized Functions

Cache expensive computations by argument value:

```
let findByFlag = memo flag => $.items[*] | where i => i.active == flag
$.data[*] | select d => findByFlag(d.active)
```

Multiple parameters are supported:

```
let lookup = memo (sv, cn) => $.items[*] | first i => i.style == sv && i.color == cn
$.pairs[*] | select p => lookup(p.style, p.color)
```

The function body executes once per distinct argument combination. Subsequent calls with the same arguments return the cached result.

## Conditionals

```
if condition then expression else expression
if condition then expression                    // else defaults to null
```

Examples:
```
$.users[*] | select u => if u.age >= 18 then "adult" else "minor"
if $.type == "CAPTURE" then $.amount            // null when condition is false
```

## Operators

### Arithmetic
`+`, `-`, `*`, `/` with standard precedence. Parentheses for grouping.

`+` also concatenates strings: `"hello" + " " + "world"`

### Comparison
`==`, `!=`, `<`, `<=`, `>`, `>=`

Comparisons work on both numbers and strings (ordinal comparison for strings).

### Logical
`&&` (and), `||` (or), `!` (not)

**Note:** Only `&&`, `||`, and `!` are valid. The keywords `and`, `or`, `not` are **not** supported — they will cause a parse error.

## Built-in Methods

Methods are called with dot notation on values. Most also work as pipe operators.

### String Methods

| Method | Description |
|---|---|
| `.toLower()` | Lowercase entire string |
| `.toLower(n)` | Lowercase character at position n (1-based) |
| `.toUpper()` | Uppercase entire string |
| `.toUpper(n)` | Uppercase character at position n (1-based) |
| `.trim()` | Trim whitespace |
| `.trim(chars)` | Trim specific characters |
| `.trimStart()` / `.trimStart(chars)` | Trim leading whitespace/characters |
| `.trimEnd()` / `.trimEnd(chars)` | Trim trailing whitespace/characters |
| `.left(n)` | First n characters (default 1) |
| `.right(n)` | Last n characters (default 1) |
| `.padLeft(width, char)` | Pad from left to width |
| `.padRight(width, char)` | Pad from right to width |
| `.contains(str)` | Contains substring (case-insensitive) |
| `.startsWith(str)` | Starts with prefix (case-insensitive) |
| `.endsWith(str)` | Ends with suffix (case-insensitive) |
| `.replace(search, repl)` | Replace occurrences |
| `.replace(search, repl, true)` | Replace case-insensitive |
| `.substring(start, length?)` | Extract substring |
| `.split(delimiter)` | Split into array |
| `.length()` | String length (or array length) |
| `.toCharArray()` | Convert string to array of characters |
| `.regex(pattern)` | Extract all regex matches as array |
| `.urlDecode()` | URL-decode `%XX` sequences |
| `.urlEncode()` | URL-encode special characters |
| `.sanitize()` | Transliterate special chars to ASCII (ß→ss, accents removed, Greek→Latin) |
| `.concat(sep?, ...arrays)` | Join with separator, optionally merging additional arrays |

### Numeric Methods

| Method | Description |
|---|---|
| `.round()` | Round to integer (away from zero) |
| `.round(decimals)` | Round to N decimals |
| `.round("toEven")` | Banker's rounding |
| `.round(decimals, "toEven")` | Decimals + rounding mode |
| `.floor()` | Round down |
| `.ceiling()` | Round up |
| `.truncate()` | Remove decimal part (toward zero) |
| `.abs()` | Absolute value |

### Membership

| Method | Description |
|---|---|
| `.in(array)` | Check if value exists in array |
| `.in(arr1, arr2, "val")` | Check against union of multiple sources |

To keep the rows whose value is (or is not) in a list, bind the list with `let` and test with `.in()`:

```
let currentNames = $.files[*] | select f => f.name
return $.history[*] | where h => !h.fileName.in(currentNames)
```

A list tested once per row is indexed, so this costs the number of rows plus the size of the list. The same test written as `currentNames | any n => n == h.fileName` scans the whole list for every row — rows × list size — and becomes very slow once both run to tens of thousands. When you need the matching rows themselves rather than a yes/no, use `join`.

### Null/Empty Checks

| Method | No arg (→ boolean) | With arg (→ fallback) |
|---|---|---|
| `.isNull()` | True if null | Return fallback if null |
| `.isEmpty()` | True if null, `""`, or `[]` | Return fallback if empty |
| `.isNullOrEmpty()` | Same as isEmpty | Return fallback if empty |
| `.isNullOrWhiteSpace()` | Also true for `"   "` | Return fallback if whitespace |

### Type Conversion

| Method | Description |
|---|---|
| `.toString()` | Convert to string |
| `.toString(format)` | Format string for numbers/dates (e.g. `"F2"`, `"yyyy-MM-dd"`) |
| `.toNumber()` | Parse to number |
| `.convertTo("Int32")` | Convert to int (truncates decimals) |
| `.convertTo("Double")` | Convert to double |
| `.convertTo("Boolean")` | Convert to boolean |
| `.parseJson()` | Deserialize JSON string into a navigable value (returns null if invalid) |
| `.boolean()` | Coerce to boolean (truthiness) |
| `.not()` | Negate truthiness |

### Collection Methods

| Method | Description |
|---|---|
| `.count()` | Number of items |
| `.length()` | Array length or string length |
| `.first()` | First element |
| `.last()` | Last element |
| `.sum()` | Sum of numeric values |
| `.min()` | Minimum value |
| `.max()` | Maximum value |
| `.index()` | Array of 0-based indices |
| `.take(n)` | First n items |
| `.skip(n)` | Skip n items |
| `.keep(prop1, prop2, ...)` | Keep only named properties |
| `.remove(prop1, prop2, ...)` | Remove named properties |
| `.omitNulls()` | Remove properties whose value is null (shallow) |
| `.clone()` | Deep copy |

### DateTime Methods

| Method | Description |
|---|---|
| `.dateFormat(outputFmt)` | Format date string |
| `.dateFormat(inputFmt, outputFmt)` | Parse with explicit format, then format |
| `.tryDateFormat(inputFmt, outputFmt)` | Same as dateFormat (safe parsing) |
| `.add(timespan)` | Add duration (e.g. `"1.06:30:00"`) |
| `.toUnixTimeSeconds()` | Convert to Unix epoch seconds |

### Utility Functions

| Function | Description |
|---|---|
| `now(format?)` | Current UTC time |
| `now(format, timezone)` | Current time converted to an IANA timezone (e.g. `"Europe/Berlin"`); unknown ids report an error |
| `utcNow(format?)` | Current UTC time (explicit); any timezone argument is ignored |
| `newGuid()` | Generate unique GUID |
| `range(start, count)` | Generate numeric sequence |
| `iterate(seed, fn)` | Generate lazy sequence: `[seed, fn(seed), fn(fn(seed)), ...]` — must use with `take`/`takeWhile` |
| `boolean(value)` | Coerce to boolean |

Hosts can supply a [per-evaluation clock](replay-clock.md) for `now`, `utcNow`/`utcnow` and the current-time fallback of `toUnixTimeSeconds`. Without one they use the system clock; `today()` is not a built-in function.

### Format I/O

| Function | Description | Options |
|---|---|---|
| `.fromCsv(options?)` | Parse CSV string → array of objects | `delimiter`, `headers`, `quote`, `skipRows`, `parseJson` |
| `.toCsv(options?)` | Array of objects → CSV string | `delimiter`, `headers`, `alwaysQuote` |
| `.fromXml(options?)` | Parse XML string → JSON object | `attributePrefix` (default `@`), `stripNamespaces` (default `true`) |
| `.toXml(options?)` | JSON object → XML string | `attributePrefix`, `rootElement`, `declaration` (default `true`) |
| `.fromXlsx(options?)` | Parse XLSX (base64) → array of objects | `headers`, `sheet` (name or index). *Extension: `Elwood.Xlsx` / `@elwood-lang/xlsx`* |
| `.toXlsx(options?)` | Array of objects → XLSX (base64) | `headers`, `sheet` (name). *Extension: `Elwood.Xlsx` / `@elwood-lang/xlsx`* |
| `.fromParquet(options?)` | Parse Parquet (base64) → array of objects | *Extension: `Elwood.Parquet` / `@elwood-lang/parquet`* |
| `.toParquet(options?)` | Array of objects → Parquet (base64) | `schema` (required), `compression`. *Extension: `Elwood.Parquet` (.NET only)* |
| `.fromText(options?)` | Split text into array of lines | `delimiter` (default `\n`) |
| `.toText(options?)` | Join array into text | `delimiter` (default `\n`) |

### Hashing & Crypto

| Method | Description |
|---|---|
| `.hash()` | MD5 hash (32 char hex) |
| `.hash(length)` | Truncated hash |
| `.rsaSign(data, privateKeyPem)` | RSA-SHA1 signature (legacy compatibility) |

---

## Scripts vs Expressions

**Expression**: A single Elwood expression. Used in `eval` mode or as values in YAML maps.

```
$.users[*] | where u => u.active | select u => u.name
```

**Script**: Multiple `let` bindings with a `return`. Used in `run` mode or `.elwood` files.

```
let active = $.users[*] | where u => u.active
let names = active | select u => u.name.toLower()
return { names: names, total: active | count }
```

---

## Error Reporting

Elwood provides rich diagnostics:

```
Error at line 1, col 23:
  Property 'vresion' not found on Object.
  Did you mean 'version'? Available: version, count
```

- Source location (line, column) for every error
- "Did you mean?" suggestions based on Levenshtein distance
- Available property names listed when a property is not found

---

## CLI Usage

```bash
# Interactive REPL
elwood

# Evaluate single expression
elwood eval "$.users[*] | where $.active" --input data.json

# Run a script file
elwood run transform.elwood --input payload.json

# Pipe JSON via stdin
echo '{"x":1}' | elwood eval "$.x * 2"

# Save output to file (shell redirection — errors go to stderr, not the file)
elwood eval "$.orders[*] | where o => o.total > 100" --input orders.json > filtered.json
elwood run transform.elwood --input payload.json > result.json

# Chain with other tools
curl -s https://api.example.com/data | elwood eval "$.results[*] | select r => r.name" > names.json
cat large.json | elwood eval "$.items[*] | where i => i.active | count"
```

### REPL Commands

| Command | Description |
|---|---|
| `:load <file>` | Load JSON input from file |
| `:json <json>` | Set inline JSON as input |
| `:input` | Show current input |
| `:script` | Toggle multi-line script mode |
| `:quit` | Exit |
