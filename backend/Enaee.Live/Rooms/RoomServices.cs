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
    int? MaxWords = null,
    // «To'q ko'k» dizayn (so'rovnoma, viktorina, taqsimot): yuqori yozuv, katta yozuv(lar), variant ikonkalari.
    string? Theme = null,
    string? Kicker = null,
    string[]? Banner = null,
    string[]? Icons = null,
    // Matn slaydida: boshqa (masalan, anonim) taqdimotning 6 xonali kodi — QR va havola chiqadi.
    string? Join = null);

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
    /// <summary>Taqsimot: ishtirokchi 100% ni variantlar orasida bo'ladi; ekranda o'rtacha ulushlar.</summary>
    public const string Split = "split";
    public const int SplitMaxOptions = 12;

    public static readonly HashSet<string> All = [Image, Text, Poll, Quiz, Scale, WordCloud, Qa, Open, Split];

    /// <summary>Taqsimotdagi «Boshqa» yo'nalishi (nomi shu so'z bilan boshlanadi): ishtirokchi nimani nazarda tutganini yozadi. Yo'q bo'lsa -1.</summary>
    public static int OtherIndex(string[]? options) =>
        Array.FindIndex(options ?? [], o => OtherName().IsMatch(o.TrimStart()));

    [GeneratedRegex(@"^(bo[sş]h?qa|бошқа|другое|other)(\W|$)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex OtherName();

    /// <summary>Ikonka nomi: public/room-icons ichidagi «yo'nalish/nom».</summary>
    [GeneratedRegex(@"^[a-z0-9-]{1,40}/[a-z0-9-]{1,40}$")]
    private static partial Regex IconName();
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static bool IsInteractive(string kind) => kind is Poll or Quiz or Scale or WordCloud or Qa or Open or Split;

    public static SlideData Parse(string json)
    {
        try { return JsonSerializer.Deserialize<SlideData>(json, Json) ?? new SlideData(); }
        catch (JsonException) { return new SlideData(); }
    }

    public static string Serialize(SlideData d) => JsonSerializer.Serialize(d, Json);

    /// <summary>Muharrirdan kelgan mazmunni tozalaydi va uzunliklarni cheklaydi.</summary>
    public static SlideData Normalize(string kind, SlideData d)
    {
        var options = kind is Poll or Quiz or Split
            ? (d.Options ?? []).Take(kind == Split ? SplitMaxOptions : 8).Select(o => TextUtil.Clean(o, 200)).ToArray()
            : null;
        int? correct = kind == Quiz && d.Correct is { } c && options is not null && c >= 0 && c < options.Length ? c : null;
        var labels = kind == Scale ? (d.Labels ?? []).Take(2).Select(l => TextUtil.Clean(l, 60)).ToArray() : null;
        var image = Guid.TryParse(d.Image, out var g) ? g.ToString() : null;
        var navy = kind is Poll or Quiz or Split && d.Theme == "navy";
        var banner = navy ? (d.Banner ?? []).Take(2).Select(b => TextUtil.Clean(b, 40).Replace('\n', ' ')).ToArray() : null;
        while (banner is { Length: > 0 } && banner[^1].Length == 0) banner = banner[..^1];
        var icons = navy && options is not null
            ? Enumerable.Range(0, options.Length).Select(i => d.Icons is { } ic && i < ic.Length && IconName().IsMatch(ic[i] ?? "") ? ic[i] : "").ToArray()
            : null;
        return new SlideData(
            Title: TextUtil.Clean(d.Title, 300),
            Body: kind == Text ? TextUtil.Clean(d.Body, 4000) : kind == Split && navy ? TextUtil.Clean(d.Body, 400) : null,
            Theme: navy ? "navy" : null,
            Kicker: navy ? TextUtil.Clean(d.Kicker, 120).Replace('\n', ' ') : null,
            Banner: banner is { Length: > 0 } ? banner : null,
            Icons: icons,
            Join: kind == Text && d.Join is { Length: 6 } j && j.All(char.IsAsciiDigit) ? j : null,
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

/// <summary>Taqsimot natijasi: har variantning o'rtacha ulushi (foiz) va javob bergan ishtirokchilar soni.</summary>
public sealed record SplitOther(string Text, int Share);
public sealed record SplitResult(double[] Shares, int Total, SplitOther[] Others);

public static class RoomResults
{
    /// <summary>Slayd natijasini hisoblaydi (taqsimot — shu yerda, qolgan turlar — umumiy hisoblagichda).</summary>
    public static async Task<object> ComputeAsync(LiveDb db, ResultsService results, DeckSlide slide, SlideData data, CancellationToken ct = default)
    {
        if (slide.Kind != SlideKinds.Split) return await results.ComputeAsync(SlideKinds.ToDef(slide, data), ct);
        var id = SlideKinds.InteractionId(slide.Id);
        var n = data.Options?.Length ?? 0;
        var rows = await db.Responses.AsNoTracking().Where(r => r.InteractionId == id)
            .Select(r => new { r.ParticipantId, r.Text, r.Value }).ToListAsync(ct);
        var total = rows.Select(r => r.ParticipantId).Distinct().Count();
        var sums = new double[n];
        foreach (var r in rows)
            if (int.TryParse(r.Text, out var i) && i >= 0 && i < n) sums[i] += r.Value ?? 0;
        // «Boshqa» izohlari: har biri o'sha ishtirokchi «Boshqa» ga bergan foizi bilan, kattasi birinchi.
        var oi = SlideKinds.OtherIndex(data.Options).ToString();
        var gave = rows.Where(r => r.Text == oi).GroupBy(r => r.ParticipantId).ToDictionary(g => g.Key, g => g.First().Value ?? 0);
        var notes = await db.Questions.AsNoTracking().Where(q => q.InteractionId == id && !q.Hidden)
            .OrderByDescending(q => q.Id).Select(q => new { q.ParticipantId, q.Text }).Take(60).ToListAsync(ct);
        var others = notes.Select(q => new SplitOther(q.Text, gave.GetValueOrDefault(q.ParticipantId)))
            .OrderByDescending(o => o.Share).ToArray();
        return new SplitResult(sums.Select(s => total == 0 ? 0 : Math.Round(s / total, 1)).ToArray(), total, others);
    }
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

    private readonly ConcurrentDictionary<string, (bool HideQr, bool HideResults)> _view = new();

    /// <summary>Ekran ko'rinishi (QR va javoblar yashirilganmi) — barcha boshqaruvchi va ekranlarda bir xil.</summary>
    public (bool HideQr, bool HideResults) View(string deck) => _view.TryGetValue(deck, out var v) ? v : (false, true);

    public void SetView(string deck, bool hideQr, bool hideResults) => _view[deck] = (hideQr, hideResults);

    /// <summary>Hozir ko'rsatilayotgan taqdimot (oxirgi marta boshqaruvchi ochgan). Bosh sahifa shuni ko'rsatadi.</summary>
    public string? Current { get; private set; }

    public void Touch(string deck) => Current = deck;

    public void Forget(string deck)
    {
        if (Current == deck) Current = null;
        _pos.TryRemove(deck, out _);
        _view.TryRemove(deck, out _);
    }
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
                    var data = await RoomResults.ComputeAsync(db, scope.ServiceProvider.GetRequiredService<ResultsService>(), slide, SlideKinds.Parse(slide.Data), ct);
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
