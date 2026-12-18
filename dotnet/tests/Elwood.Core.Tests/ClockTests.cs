using System.Globalization;
using System.Text;
using System.Text.Json.Nodes;
using Elwood.Core.Abstractions;
using Elwood.Core.Evaluation;
using Elwood.Core.Parsing;
using Elwood.Json;

namespace Elwood.Core.Tests;

public class ClockTests
{
    private static readonly JsonNodeValueFactory Factory = JsonNodeValueFactory.Instance;
    private readonly ElwoodEngine _engine = new(Factory);

    public static IEnumerable<object[]> SharedCases()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !Directory.Exists(Path.Combine(root.FullName, "spec"))) root = root.Parent;
        Assert.NotNull(root);
        var cases = JsonNode.Parse(File.ReadAllText(Path.Combine(root.FullName, "spec", "host-options", "clock.json")))!.AsArray();
        return cases.Select(c => new object[] { c!["name"]!.GetValue<string>(), c.ToJsonString() });
    }

    [Theory]
    [MemberData(nameof(SharedCases))]
    public void Shared_clock_contract(string name, string json)
    {
        var c = JsonNode.Parse(json)!;
        var instant = DateTimeOffset.Parse(c["clock"]!.GetValue<string>(), CultureInfo.InvariantCulture);
        var options = new ElwoodEvaluationOptions { Clock = () => instant };
        var input = Factory.Parse(c["input"]!.ToJsonString());
        var result = c["script"] is { } script
            ? _engine.Execute(script.GetValue<string>(), input, options: options)
            : _engine.Evaluate(c["expression"]!.GetValue<string>(), input, options: options);
        Assert.True(result.Success, $"{name}: {string.Join("; ", result.Diagnostics)}");
        Assert.True(JsonNode.DeepEquals(c["expected"], ((JsonNodeValue)result.Value!).Node), name);
    }

    [Theory]
    [InlineData("O", "2020-07-12T14:57:08.1230000Z")]
    [InlineData("R", "Sun, 12 Jul 2020 14:57:08 GMT")]
    [InlineData("yyyy-MM-ddTHH:mm:ss.fffZ", "2020-07-12T14:57:08.123Z")]
    public void Dotnet_specific_formats_keep_their_behavior(string format, string expected)
    {
        var options = new ElwoodEvaluationOptions { Clock = () => DateTimeOffset.Parse("2020-07-12T16:57:08.123+02:00") };
        Assert.Equal(expected, Text(_engine.Evaluate($"now('{format}')", Factory.CreateNull(), options: options)));
    }

    [Fact]
    public void Clock_is_read_once_per_function_call_and_not_snapshotted_per_evaluation()
    {
        var calls = 0;
        var options = new ElwoodEvaluationOptions { Clock = () => DateTimeOffset.UnixEpoch.AddSeconds(calls++) };
        var result = _engine.Execute("return [now(), utcNow(), utcnow(), now('HH:mm:ss', 'UTC'), toUnixTimeSeconds()]",
            Factory.CreateNull(), options: options);
        Assert.True(result.Success, string.Join("; ", result.Diagnostics));
        Assert.Equal(new[] { "1970-01-01T00:00:00Z", "1970-01-01T00:00:01Z", "1970-01-01T00:00:02Z", "00:00:03", "4" },
            result.Value!.EnumerateArray().Select(v => v.GetStringValue()));
        Assert.Equal(5, calls);
    }

    [Theory]
    [InlineData("toUnixTimeSeconds('1970-01-01T00:00:42Z')", "42")]
    [InlineData("'1970-01-01T00:00:42Z'.toUnixTimeSeconds()", "42")]
    [InlineData("'2020-07-12T14:57:08Z'.add('01:00:00')", "2020-07-12T15:57:08Z")]
    [InlineData("'2020-07-12T14:57:08Z'.dateFormat('yyyy-MM-dd')", "2020-07-12")]
    public void Explicit_dates_do_not_read_the_clock(string expression, string expected)
    {
        var options = new ElwoodEvaluationOptions { Clock = () => throw new InvalidOperationException("Clock must not be read") };
        Assert.Equal(expected, Text(_engine.Evaluate(expression, Factory.CreateNull(), options: options)));
    }

    [Fact]
    public void No_options_or_null_clock_uses_the_system_clock()
    {
        var before = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var results = new[] {
            _engine.Evaluate("toUnixTimeSeconds()", Factory.CreateNull()),
            _engine.Evaluate("toUnixTimeSeconds()", Factory.CreateNull(), options: new()),
            _engine.Execute("return utcnow()", Factory.CreateNull(), bindings: null)
        };
        var after = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        foreach (var result in results)
        {
            var value = Text(result);
            var seconds = long.TryParse(value, out var unix) ? unix : DateTimeOffset.Parse(value).ToUnixTimeSeconds();
            Assert.InRange(seconds, before, after);
        }
    }

    [Fact]
    public async Task Concurrent_fixed_and_live_evaluations_on_one_engine_are_isolated()
    {
        using var entered = new CountdownEvent(2);
        using var release = new ManualResetEventSlim();
        Task<ElwoodResult> Start(int seconds) => Task.Factory.StartNew(() => {
            var first = true;
            return _engine.Execute("return [toUnixTimeSeconds(), toUnixTimeSeconds()]", Factory.CreateNull(), options: new() {
                Clock = () => {
                    if (first) { first = false; entered.Signal(); }
                    Assert.True(release.Wait(TimeSpan.FromSeconds(15)));
                    return DateTimeOffset.UnixEpoch.AddSeconds(seconds);
                }
            });
        }, CancellationToken.None, TaskCreationOptions.LongRunning, TaskScheduler.Default);
        var a = Start(10);
        var b = Start(20);
        try
        {
            Assert.True(entered.Wait(TimeSpan.FromSeconds(15)));
            var before = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            var live = long.Parse(Text(_engine.Evaluate("toUnixTimeSeconds()", Factory.CreateNull())));
            Assert.InRange(live, before, DateTimeOffset.UtcNow.ToUnixTimeSeconds());
        }
        finally { release.Set(); }
        var results = await Task.WhenAll(a, b);
        for (var i = 0; i < results.Length; i++)
        {
            Assert.True(results[i].Success);
            Assert.All(results[i].Value!.EnumerateArray(), v => Assert.Equal(((i + 1) * 10).ToString(), v.GetStringValue()));
        }
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void Streaming_consumption_preserves_the_evaluations_clock(bool script)
    {
        var calls = 0;
        var options = new ElwoodEvaluationOptions { Clock = () => DateTimeOffset.UnixEpoch.AddSeconds(calls++) };
        var input = Factory.Parse("[1,2]");
        const string expression = "$ | select item => toUnixTimeSeconds()";
        byte[] bytes = [];
        void Consume(IElwoodValue value)
        {
            // A nested live evaluation must not replace the lazy outer evaluation's clock.
            Assert.True(_engine.Evaluate("now()", Factory.CreateNull()).Success);
            bytes = ElwoodJsonWriter.ToUtf8Bytes(value);
        }
        var result = script ? _engine.ExecuteTo("return " + expression, input, Consume, options: options)
            : _engine.EvaluateTo(expression, input, Consume, options: options);
        Assert.True(result.Success);
        Assert.Equal("[\"0\",\"1\"]", Encoding.UTF8.GetString(bytes));
        Assert.Equal(2, calls);
    }

    [Fact]
    public void Bindings_and_direct_evaluator_support_the_clock()
    {
        var options = new ElwoodEvaluationOptions { Clock = () => DateTimeOffset.UnixEpoch };
        var bindings = new Dictionary<string, IElwoodValue> { ["$prefix"] = Factory.CreateString("at ") };
        Assert.Equal("at 1970-01-01T00:00:00Z", Text(_engine.Evaluate("$prefix + now()", Factory.CreateNull(), bindings, options)));
        var ast = new Parser(new Lexer("return utcNow()").Tokenize()).ParseScript();
        Assert.Equal("1970-01-01T00:00:00Z", new Evaluator(Factory, options: options).EvaluateScript(ast, Factory.CreateNull()).GetStringValue());
    }

    private static string Text(ElwoodResult result)
    {
        Assert.True(result.Success, string.Join("; ", result.Diagnostics));
        return result.Value!.GetStringValue()!;
    }
}
