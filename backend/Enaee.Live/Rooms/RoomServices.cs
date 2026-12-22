using System.Collections.Concurrent;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Enaee.Live.Data;
using Enaee.Live.Services;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Enaee.Live.Rooms;

/// <summary>Slayd mazmuni (DeckSlide.Data ichida JSON bo'lib saqlanadi). Qaysi maydon ishlatilishi slayd turiga bog'liq.</summary>
public sealed record SlideData(
    string? Title = null,
    string? Body = null,
    string? Image = null,
    string[]? Options = null,
    int? Correct = null,
    string[]? Labels = null,
    int? MaxWords = null);

public static partial class SlideKinds
{
    public const string Image = "image";
    public const string Text = "text";
    public const string Poll = "poll";
    public const string Quiz = "quiz";
    public const string Scale = "scale";
    public const string WordCloud = "wordcloud";
    public const string Qa = "qa";
    public const string Open = "open";

    public static readonly HashSet<string> All = [Image, Text, Poll, Quiz, Scale, WordCloud, Qa, Open];
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static bool IsInteractive(string kind) => kind is Poll or Quiz or Scale or WordCloud or Qa or Open;

    public static SlideData Parse(string json)
    {
        try { return JsonSerializer.Deserialize<SlideData>(json, Json) ?? new SlideData(); }
        catch (JsonException) { return new SlideData(); }
    }

    public static string Serialize(SlideData d) => JsonSerializer.Serialize(d, Json);

    /// <summary>Muharrirdan kelgan mazmunni tozalaydi va uzunliklarni cheklaydi.</summary>
    public static SlideData Normalize(string kind, SlideData d)
    {
        var options = kind is Poll or Quiz
            ? (d.Options ?? []).Take(8).Select(o => TextUtil.Clean(o, 200)).ToArray()
            : null;
        int? correct = kind == Quiz && d.Correct is { } c && options is not null && c >= 0 && c < options.Length ? c : null;
        var labels = kind == Scale ? (d.Labels ?? []).Take(2).Select(l => TextUtil.Clean(l, 60)).ToArray() : null;
        var image = Guid.TryParse(d.Image, out var g) ? g.ToString() : null;
        return new SlideData(
            Title: TextUtil.Clean(d.Title, 300),
            Body: kind == Text ? TextUtil.Clean(d.Body, 4000) : null,
            Image: kind is Image or Text ? image : null,
            Options: options,
            Correct: correct,
            Labels: labels,
            MaxWords: kind == WordCloud ? Math.Clamp(d.MaxWords ?? 3, 1, 10) : null);
    }

    public static string InteractionId(long slideId) => "s" + slideId;

    /// <summary>Slaydni mavjud natija hisoblagichi tushunadigan savol ta'rifiga aylantiradi.</summary>
    public static InteractionDef ToDef(DeckSlide s, SlideData d) => new(
        InteractionId(s.Id),
        s.Kind switch
        {
            Poll or Quiz => InteractionDef.Poll,
            Scale => InteractionDef.Scale,
            WordCloud => InteractionDef.WordCloud,
            _ => InteractionDef.Qa,
        },
        d.Title ?? "",
        Options: d.Options ?? [],
        Labels: d.Labels,
        MaxWords: d.MaxWords,
        MaxQuestions: s.Kind == Open ? 3 : 5);
}

public static partial class TextUtil
{
    public static string Clean(string? s, int max)
    {
        if (string.IsNullOrWhiteSpace(s)) return "";
        var sb = new StringBuilder(s.Length);
        foreach (var ch in s.Normalize(NormalizationForm.FormC))
            if (!char.IsControl(ch) || ch == '\n') sb.Append(ch);
        var t = Spaces().Replace(sb.ToString(), " ").Trim();
        return t.Length > max ? t[..max].TrimEnd() : t;
    }

    public static string Word(string? raw)
    {
        var w = Clean(raw, 40).Replace('\n', ' ')
            .Replace('‘', '\'').Replace('’', '\'').Replace('ʻ', '\'').Replace('ʼ', '\'').Replace('`', '\'');
        w = w.Trim(' ', '.', ',', '!', '?', ';', ':', '"', '«', '»', '(', ')', '-');
        return w.Length > 30 ? w[..30] : w;
    }

    [GeneratedRegex(@"[ \t\r\f\v]+")]
    private static partial Regex Spaces();
}

/// <summary>Har bir taqdimot xonasining holati: joriy slayd va to'g'ri javobi ochilgan viktorinalar. Xotirada.</summary>
public sealed class RoomState
{
    private readonly ConcurrentDictionary<string, int> _pos = new();
    private readonly ConcurrentDictionary<long, byte> _revealed = new();
    private readonly ConcurrentDictionary<string, (string Deck, Guid Pid)> _connections = new();

    public int Pos(string deck) => _pos.GetValueOrDefault(deck);

    public bool SetPos(string deck, int pos)
    {
        if (_pos.TryGetValue(deck, out var old) && old == pos) return false;
        _pos[deck] = pos;
        return true;
    }

    public bool IsRevealed(long slideId) => _revealed.ContainsKey(slideId);

    public void SetRevealed(long slideId, bool on)
    {
        if (on) _revealed[slideId] = 0;
        else _revealed.TryRemove(slideId, out _);
    }

    public void Enter(string connectionId, string deck, Guid pid) => _connections[connectionId] = (deck, pid);

    public string? Leave(string connectionId) => _connections.TryRemove(connectionId, out var v) ? v.Deck : null;

    public int Count(string deck) => _connections.Values.Where(v => v.Deck == deck).Select(v => v.Pid).Distinct().Count();

    public void Forget(string deck) => _pos.TryRemove(deck, out _);
}

/// <summary>Xona natijalarini 250 ms da bir marta yuboradi (ko'p kishi bir vaqtda javob berganda ham).</summary>
public sealed class RoomBroadcaster(
    IServiceScopeFactory scopes,
    IHubContext<RoomHub> hub,
    RoomState state,
    ILogger<RoomBroadcaster> log) : BackgroundService
{
    private readonly ConcurrentDictionary<long, byte> _dirty = new();
    private readonly ConcurrentDictionary<string, byte> _presence = new();

    public void MarkResults(long slideId) => _dirty[slideId] = 0;

    public void MarkPresence(string deck) => _presence[deck] = 0;

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(250));
        while (await timer.WaitForNextTickAsync(ct))
        {
            try
            {
                foreach (var deck in _presence.Keys)
                {
                    _presence.TryRemove(deck, out _);
                    await hub.Clients.Group(deck).SendAsync("participants", state.Count(deck), ct);
                }
                foreach (var id in _dirty.Keys)
                {
                    _dirty.TryRemove(id, out _);
                    using var scope = scopes.CreateScope();
                    var db = scope.ServiceProvider.GetRequiredService<LiveDb>();
                    var slide = await db.DeckSlides.AsNoTracking().FirstOrDefaultAsync(s => s.Id == id, ct);
                    if (slide is null || !SlideKinds.IsInteractive(slide.Kind)) continue;
                    var def = SlideKinds.ToDef(slide, SlideKinds.Parse(slide.Data));
                    var data = await scope.ServiceProvider.GetRequiredService<ResultsService>().ComputeAsync(def, ct);
                    await hub.Clients.Group(slide.DeckId).SendAsync("results", id, data, ct);
                }
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                log.LogError(e, "Xona natijalarini yuborishda xato");
            }
        }
    }
}
