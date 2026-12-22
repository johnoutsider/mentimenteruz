using System.Text;
using System.Text.RegularExpressions;
using Enaee.Live.Data;
using Enaee.Live.Services;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Enaee.Live.Hubs;

/// <summary>Ishtirokchining o'z javoblari (sahifa yangilansa tiklanadi).</summary>
public sealed record Mine(int? Value = null, string[]? Words = null, long[]? Upvoted = null, int Asked = 0, int[]? Shares = null, string? Text = null);

public sealed record Snapshot(
    string? ActiveId,
    string[] Closed,
    int Participants,
    Dictionary<string, object> Results,
    Dictionary<string, Mine> Mine,
    bool Presenter,
    int[]? Slide,
    Dictionary<string, string> Edits,
    Dictionary<string, long> Photos);

/// <summary>
/// Jonli ulanish. Tomoshabin: Hello → Vote / Rate / SubmitWords / Ask / Upvote / React.
/// Ma'ruzachi: HelloPresenter(kalit) → SetActive / SetOpen / Reset / SetAnswered / Hide.
/// Ishtirokchi identifikatori faqat Hello'da olinadi va ulanishga bog'lanadi.
/// </summary>
public sealed partial class LiveHub(
    LiveDb db,
    InteractionCatalog catalog,
    LiveOptions options,
    Presence presence,
    Broadcaster broadcaster,
    ResultsService results,
    SlideState slide) : Hub
{
    private const string PidKey = "pid";
    private const string PresenterKey = "presenter";
    private const string LastReactKey = "lastReact";
    private static readonly HashSet<string> Reactions = ["👍", "❤️", "👏", "😂", "🤔", "🎉"];

    // ---------- Ulanish ----------

    public async Task<Snapshot> Hello(Guid participantId)
    {
        if (participantId == Guid.Empty) throw new HubException("Noto'g'ri ishtirokchi identifikatori.");
        Context.Items[PidKey] = participantId;
        presence.Add(Context.ConnectionId, participantId);
        broadcaster.MarkPresence();
        return await SnapshotAsync(participantId, presenter: false);
    }

    public async Task<Snapshot> HelloPresenter(string key)
    {
        if (!options.IsPresenter(key, LiveOptions.ClientIp(Context.GetHttpContext()))) throw new HubException("Ma'ruzachi kaliti noto'g'ri.");
        Context.Items[PresenterKey] = true;
        return await SnapshotAsync(null, presenter: true);
    }

    /// <summary>Ekranni faqat ko'rish (kalitsiz): natijalar keladi, lekin boshqarib bo'lmaydi.</summary>
    public Task<Snapshot> Watch() => SnapshotAsync(null, presenter: false);

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        if (presence.Remove(Context.ConnectionId)) broadcaster.MarkPresence();
        return base.OnDisconnectedAsync(exception);
    }

    // ---------- Tomoshabin ----------

    /// <summary>So'rovnoma (variant raqami 0 dan) yoki shkala (1–5). Qayta bosilsa, ovoz almashadi.</summary>
    public async Task Vote(string interactionId, int value)
    {
        var pid = Pid();
        var def = Require(interactionId, InteractionDef.Poll, InteractionDef.Scale);
        await RequireOpen(def.Id);
        var ok = def.Type == InteractionDef.Poll
            ? value >= 0 && value < def.Options!.Length
            : value >= 1 && value <= ResultsService.ScaleMax;
        if (!ok) throw new HubException("Bunday variant yo'q.");

        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Responses.Where(r => r.InteractionId == def.Id && r.ParticipantId == pid).ExecuteDeleteAsync();
        db.Responses.Add(new Response { InteractionId = def.Id, ParticipantId = pid, Value = value, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        broadcaster.MarkResults(def.Id);
    }

    /// <summary>So'zlar buluti: har ishtirokchi maxWords tagacha so'z yuboradi. Qaytaradi — o'zining barcha so'zlari.</summary>
    public async Task<string[]> SubmitWords(string interactionId, string[] words)
    {
        var pid = Pid();
        var def = Require(interactionId, InteractionDef.WordCloud);
        await RequireOpen(def.Id);

        var own = await db.Responses.Where(r => r.InteractionId == def.Id && r.ParticipantId == pid)
            .Select(r => r.Text!).ToListAsync();
        var room = def.WordLimit - own.Count;
        if (room <= 0) throw new HubException($"Siz {def.WordLimit} ta so'z yuborib bo'ldingiz.");

        var added = 0;
        foreach (var raw in words ?? [])
        {
            var w = NormalizeWord(raw);
            if (w.Length == 0 || own.Contains(w, StringComparer.OrdinalIgnoreCase) || added >= room) continue;
            db.Responses.Add(new Response { InteractionId = def.Id, ParticipantId = pid, Text = w, CreatedAt = DateTime.UtcNow });
            own.Add(w);
            added++;
        }
        if (added == 0) throw new HubException("So'z bo'sh yoki avval yuborilgan.");
        await db.SaveChangesAsync();
        broadcaster.MarkResults(def.Id);
        return own.ToArray();
    }

    public async Task<int> Ask(string interactionId, string text)
    {
        var pid = Pid();
        var def = Require(interactionId, InteractionDef.Qa);
        await RequireOpen(def.Id);
        var t = CleanText(text, 640);
        if (t.Length < 3) throw new HubException("Savol juda qisqa.");
        var asked = await db.Questions.CountAsync(q => q.InteractionId == def.Id && q.ParticipantId == pid);
        if (asked >= def.QuestionLimit) throw new HubException($"Ko'pi bilan {def.QuestionLimit} ta savol yuborish mumkin.");
        db.Questions.Add(new Question { InteractionId = def.Id, ParticipantId = pid, Text = t, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        broadcaster.MarkResults(def.Id);
        return asked + 1;
    }

    /// <summary>Savolga ovoz berish yoki ovozni qaytarib olish. Qaytaradi — hozir ovoz berilganmi.</summary>
    public async Task<bool> Upvote(long questionId)
    {
        var pid = Pid();
        var q = await db.Questions.FirstOrDefaultAsync(x => x.Id == questionId && !x.Hidden)
                ?? throw new HubException("Savol topilmadi.");
        await RequireOpen(q.InteractionId);
        var existing = await db.QuestionVotes.FindAsync(questionId, pid);
        if (existing is null) db.QuestionVotes.Add(new QuestionVote { QuestionId = questionId, ParticipantId = pid });
        else db.QuestionVotes.Remove(existing);
        await db.SaveChangesAsync();
        broadcaster.MarkResults(q.InteractionId);
        return existing is null;
    }

    /// <summary>Ekranda uchib chiqadigan emoji. Bitta ulanishdan 0,3 s da bittadan ko'p emas.</summary>
    public Task React(string emoji)
    {
        if (!Reactions.Contains(emoji)) return Task.CompletedTask;
        var now = DateTime.UtcNow;
        if (Context.Items.TryGetValue(LastReactKey, out var last) && last is DateTime t && now - t < TimeSpan.FromMilliseconds(300))
            return Task.CompletedTask;
        Context.Items[LastReactKey] = now;
        return Clients.All.SendAsync("reaction", emoji);
    }

    // ---------- Ma'ruzachi ----------

    /// <summary>Telefonlarda qaysi savol ko'rinsin (null — hech qaysi, "taqdimotni kuzating").</summary>
    public async Task SetActive(string? interactionId)
    {
        RequirePresenter();
        if (interactionId is not null && catalog.Get(interactionId) is null) throw new HubException("Bunday savol yo'q.");
        var row = await db.Settings.FindAsync(LiveDb.ActiveKey);
        if (row is null) db.Settings.Add(new AppSetting { Key = LiveDb.ActiveKey, Value = interactionId });
        else row.Value = interactionId;
        await db.SaveChangesAsync();
        await Clients.All.SendAsync("active", interactionId);
    }

    /// <summary>Ma'ruzachi slayd yoki qadamni almashtirdi — barcha tomoshabin ekranlari shunga o'tadi.</summary>
    public Task SetSlide(int index, int step)
    {
        RequirePresenter();
        if (index < 0 || index > 999 || step < 0 || step > 999) throw new HubException("Noto'g'ri slayd raqami.");
        return slide.Set(index, step) ? Clients.Others.SendAsync("slide", index, step) : Task.CompletedTask;
    }

    /// <summary>Tahrirlash rejimi: slayddagi matn blokini saqlash. html null yoki bo'sh — asl matnga qaytarish.</summary>
    public async Task SaveEdit(string key, string? html)
    {
        RequirePresenter();
        if (key is null || !EditKey().IsMatch(key)) throw new HubException("Noto'g'ri blok.");
        if (html is { Length: > 8000 }) throw new HubException("Matn juda uzun.");
        var row = await db.SlideEdits.FindAsync(key);
        if (string.IsNullOrEmpty(html))
        {
            if (row is not null) db.SlideEdits.Remove(row);
        }
        else if (row is null) db.SlideEdits.Add(new SlideEdit { Key = key, Html = html, UpdatedAt = DateTime.UtcNow });
        else
        {
            row.Html = html;
            row.UpdatedAt = DateTime.UtcNow;
        }
        await db.SaveChangesAsync();
        await Clients.Others.SendAsync("edit", key, string.IsNullOrEmpty(html) ? null : html);
    }

    /// <summary>Barcha tahrirlarni o'chirib, slaydlarni asl holiga qaytarish.</summary>
    public async Task ClearEdits()
    {
        RequirePresenter();
        await db.SlideEdits.ExecuteDeleteAsync();
        await Clients.All.SendAsync("editsCleared");
    }

    public async Task SetOpen(string interactionId, bool open)
    {
        RequirePresenter();
        var def = Require(interactionId);
        var row = await db.InteractionStates.FindAsync(def.Id);
        if (row is null) db.InteractionStates.Add(new InteractionState { Id = def.Id, IsOpen = open });
        else row.IsOpen = open;
        await db.SaveChangesAsync();
        await Clients.All.SendAsync("open", def.Id, open);
    }

    /// <summary>Savol bo'yicha barcha javoblarni o'chiradi (sinov ovozlaridan keyin).</summary>
    public async Task Reset(string interactionId)
    {
        RequirePresenter();
        var def = Require(interactionId);
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Responses.Where(r => r.InteractionId == def.Id).ExecuteDeleteAsync();
        await db.QuestionVotes.Where(v => db.Questions.Any(q => q.Id == v.QuestionId && q.InteractionId == def.Id)).ExecuteDeleteAsync();
        await db.Questions.Where(q => q.InteractionId == def.Id).ExecuteDeleteAsync();
        await tx.CommitAsync();
        await Clients.All.SendAsync("reset", def.Id);
        broadcaster.MarkResults(def.Id);
    }

    public Task SetAnswered(long questionId, bool answered) => UpdateQuestion(questionId, q => q.Answered = answered);

    public Task Hide(long questionId) => UpdateQuestion(questionId, q => q.Hidden = true);

    // ---------- Yordamchilar ----------

    private async Task UpdateQuestion(long questionId, Action<Question> change)
    {
        RequirePresenter();
        var q = await db.Questions.FindAsync(questionId) ?? throw new HubException("Savol topilmadi.");
        change(q);
        await db.SaveChangesAsync();
        broadcaster.MarkResults(q.InteractionId);
    }

    private async Task<Snapshot> SnapshotAsync(Guid? pid, bool presenter)
    {
        var active = (await db.Settings.FindAsync(LiveDb.ActiveKey))?.Value;
        var closed = await db.InteractionStates.Where(s => !s.IsOpen).Select(s => s.Id).ToArrayAsync();
        var all = new Dictionary<string, object>();
        foreach (var def in catalog.All) all[def.Id] = await results.ComputeAsync(def);
        var mine = pid is { } p ? await MineAsync(p) : new Dictionary<string, Mine>();
        var edits = await db.SlideEdits.ToDictionaryAsync(e => e.Key, e => e.Html);
        var photos = await db.Photos.Select(p => new { p.Slot, p.Version }).ToDictionaryAsync(p => p.Slot, p => p.Version);
        return new Snapshot(active, closed, presence.Count, all, mine, presenter, slide.Get(), edits, photos);
    }

    private async Task<Dictionary<string, Mine>> MineAsync(Guid pid)
    {
        var mine = new Dictionary<string, Mine>();
        var rows = await db.Responses.Where(r => r.ParticipantId == pid)
            .OrderBy(r => r.Id)
            .Select(r => new { r.InteractionId, r.Value, r.Text }).ToListAsync();
        foreach (var g in rows.GroupBy(r => r.InteractionId))
        {
            var def = catalog.Get(g.Key);
            if (def is null) continue;
            mine[g.Key] = def.Type == InteractionDef.WordCloud
                ? new Mine(Words: g.Select(r => r.Text!).ToArray())
                : new Mine(Value: g.Last().Value);
        }
        foreach (var def in catalog.All.Where(d => d.Type == InteractionDef.Qa))
        {
            var upvoted = await db.QuestionVotes
                .Where(v => v.ParticipantId == pid && db.Questions.Any(q => q.Id == v.QuestionId && q.InteractionId == def.Id))
                .Select(v => v.QuestionId).ToArrayAsync();
            var asked = await db.Questions.CountAsync(q => q.InteractionId == def.Id && q.ParticipantId == pid);
            if (upvoted.Length > 0 || asked > 0) mine[def.Id] = new Mine(Upvoted: upvoted, Asked: asked);
        }
        return mine;
    }

    private Guid Pid() =>
        Context.Items.TryGetValue(PidKey, out var v) && v is Guid g ? g : throw new HubException("Avval ulaning (Hello).");

    private void RequirePresenter()
    {
        if (!Context.Items.ContainsKey(PresenterKey)) throw new HubException("Bu amal faqat ma'ruzachi uchun.");
    }

    private InteractionDef Require(string id, params string[] types)
    {
        var def = catalog.Get(id) ?? throw new HubException("Bunday savol yo'q.");
        if (types.Length > 0 && !types.Contains(def.Type)) throw new HubException("Bu savolga bunday javob berib bo'lmaydi.");
        return def;
    }

    private async Task RequireOpen(string id)
    {
        var state = await db.InteractionStates.FindAsync(id);
        if (state is { IsOpen: false }) throw new HubException("Ovoz berish yopilgan.");
    }

    private static string CleanText(string? s, int max)
    {
        if (string.IsNullOrWhiteSpace(s)) return "";
        var sb = new StringBuilder(s.Length);
        foreach (var ch in s.Normalize(NormalizationForm.FormC))
            if (!char.IsControl(ch) || ch == '\n') sb.Append(ch);
        var t = Spaces().Replace(sb.ToString(), " ").Trim();
        return t.Length > max ? t[..max].TrimEnd() : t;
    }

    /// <summary>So'z: apostroflar bir xil (o‘, oʻ, o’ → o'), chetdagi tinish belgilari olib tashlanadi. Harflar o'zgarmaydi.</summary>
    private static string NormalizeWord(string? raw)
    {
        var w = CleanText(raw, 40)
            .Replace('‘', '\'').Replace('’', '\'').Replace('ʻ', '\'').Replace('ʼ', '\'').Replace('`', '\'');
        w = w.Trim(' ', '.', ',', '!', '?', ';', ':', '"', '«', '»', '(', ')', '-');
        return w.Length > 30 ? w[..30] : w;
    }

    [GeneratedRegex(@"[ \t\r\f\v]+")]
    private static partial Regex Spaces();

    [GeneratedRegex(@"^\d{1,3}:\d{1,4}$")]
    private static partial Regex EditKey();
}
