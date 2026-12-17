using System.Text.Json;
using Elwood.Core.Parsing;
using Elwood.Core.Syntax;
using Elwood.Json;

namespace Elwood.Core.Tests;

public class KeywordPropertyTests
{
    private static readonly string[] Keywords =
        ["let", "if", "then", "else", "match", "return", "true", "false", "null",
         "asc", "desc", "on", "equals", "into", "from", "memo", "_"];

    public static IEnumerable<object[]> KeywordCases() => Keywords.Select(word => new object[] { word });

    private static string Evaluate(string expression, object? input)
    {
        var result = new ElwoodEngine(JsonNodeValueFactory.Instance)
            .Evaluate(expression, JsonNodeValueFactory.Instance.Parse(JsonSerializer.Serialize(input)));
        Assert.True(result.Success, string.Join("; ", result.Diagnostics.Select(d => d.Message)));
        return JsonSerializer.Serialize(((JsonNodeValue)result.Value!).Node);
    }

    [Theory]
    [MemberData(nameof(KeywordCases))]
    public void Keyword_properties_work_in_root_nested_wildcard_and_postfix_contexts(string word)
    {
        var fields = new Dictionary<string, object?> { [word] = 42 };
        var input = new Dictionary<string, object?> { [word] = 42, ["nested"] = fields, ["missing"] = null, ["items"] = new[] { fields, fields } };
        foreach (var prefix in new[] { "$.", "$?.", "$.nested.", "$?.nested?.", "($.nested).", "($.nested)?." })
            Assert.Equal("42", Evaluate(prefix + word, input));
        foreach (var expression in new[] { $"$.items[*].{word}", $"$.items[*]?.{word}",
                     $"$.items | select item => item.{word}", $"$.items | select item => item?.{word}" })
            Assert.Equal("[42,42]", Evaluate(expression, input));
        Assert.Equal("null", Evaluate($"$.missing?.{word}", input));
        Assert.Equal("null", Evaluate($"$?.{word}", null));
        Assert.Equal("42", Evaluate($"$.{word}?", input));
    }

    [Theory]
    [MemberData(nameof(KeywordCases))]
    public void Keyword_object_keys_and_interpolation_use_the_same_rule(string word)
    {
        var fields = new Dictionary<string, object?> { [word] = 42 };
        Assert.Equal(JsonSerializer.Serialize(fields), Evaluate($"{{ {word}: 42 }}", null));
        Assert.Equal("\"value=42\"", Evaluate("`value={$." + word + "}`", fields));
        Assert.Equal("[42]", Evaluate($"$.nested..{word}", new { nested = fields }));
    }

    [Theory]
    [MemberData(nameof(KeywordCases))]
    public void Keyword_followed_by_parenthesis_is_still_a_method_call(string word)
    {
        foreach (var prefix in new[] { "$.", "$?.", "$.nested.", "$.nested?.", "($.nested).", "($.nested)?.", "$.items[*].", "row.", "row?." })
        {
            var parser = new Parser(new Lexer(prefix + word + "(1)").Tokenize());
            var call = Assert.IsType<MethodCallExpression>(parser.ParseExpression());
            Assert.Equal(word, call.MethodName);
            Assert.Single(call.Arguments);
            Assert.Empty(parser.Diagnostics);
        }
    }

    [Fact]
    public void Eagle_mail_expression_and_optional_chain()
    {
        var input = new { from = new { address = "a@b.c" } };
        Assert.Equal("true", Evaluate("$.from.address == 'a@b.c'", input));
        Assert.Equal("true", Evaluate("$?.from?.address == 'a@b.c'", input));
        Assert.Equal("\"A@B.C\"", Evaluate("$.from.address.toUpper()", input));
    }

    [Theory]
    [InlineData("[1, 2] | reduce (acc, x) => acc + $?.from from 10", "16")]
    [InlineData("if $?.true then $?.from else 0", "3")]
    [InlineData("[true, false, null]", "[true,false,null]")]
    [InlineData("[{ from: 1 }, { from: 2 }] | orderBy row => row.from desc | select row => row.from", "[2,1]")]
    public void Keywords_outside_names_keep_their_grammar(string expression, string expected)
        => Assert.Equal(expected, Evaluate(expression, new Dictionary<string, object?> { ["from"] = 3, ["true"] = true }));

    [Theory]
    [InlineData("($.nested)?.42")]
    [InlineData("($.nested)?.'from'")]
    [InlineData("{ 42: 1 }")]
    [InlineData("{ +: 1 }")]
    public void Non_word_tokens_are_not_unquoted_property_names(string expression)
        => Assert.Throws<ElwoodParseException>(() => new Parser(new Lexer(expression).Tokenize()).ParseExpression());
}
