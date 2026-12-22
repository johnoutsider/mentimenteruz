using Enaee.Live.Data;
using Enaee.Live.Hubs;
using Enaee.Live.Services;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace Enaee.Live.Rooms;

public sealed record RoomSlide(long Id, string Kind, SlideData Data);

public sealed record RoomSnapshot(
    string DeckId,
    string Title,
    string Code,
    string JoinUrl,
    RoomSlide[] Slides,
    int Pos,
    Dictionary<long, int> Revealed,
    Dictionary<long, object> Results,
    Dictionary<long, Mine> Mine,
    int Participants,
    bool Presenter);

/// <summary>
/// Muharrirda yaratilgan taqdimotlar uchun jonli ulanish. Har taqdimot — alohida xona (SignalR guruhi).
/// Tomoshabin: Join(kod yoki id) → Vote / Words / Ask / Upvote. Ma'ruzachi: JoinPresenter(id, kalit) → SetPos / Reveal / Reset / Hide.
/// </summary>
public sealed class RoomHub(
    LiveDb db,
    LiveOptions options,
    RoomState state,
    RoomBroadcaster broadcaster,
    ResultsService results) : Hub
{
    private const string DeckKey = "deck";
    private const string PidKey = "pid";
    private const string PresenterKey = "presenter";

    public async Task<RoomSnapshot> Join(string room, Guid participantId)
    {
        if (participantId == Guid.Empty) throw new HubException("Noto'g'ri ishtirokchi identifikatori.");
        var deck = await FindDeck(room);
        Context.Items[DeckKey] = deck.Id;
        Context.Items[PidKey] = participantId;
        Context.Items.Remove(PresenterKey);
        await Groups.AddToGroupAsync(Context.ConnectionId, deck.Id);
        state.Enter(Context.ConnectionId, deck.Id, participantId);
        broadcaster.MarkPresence(deck.Id);
        return await SnapshotAsync(deck, participantId, presenter: false);
    }

    public async Task<RoomSnapshot> JoinPresenter(string deckId, string key)
    {
        if (!options.IsPresenter(key, LiveOptions.ClientIp(Context.GetHttpContext()))) throw new HubException("Ma'ruzachi kaliti noto'g'ri.");
        var deck = await FindDeck(deckId);
        Context.Items[DeckKey] = deck.Id;
        Context.Items[PresenterKey] = true;
        await Groups.AddToGroupAsync(Context.ConnectionId, deck.Id);
        return await SnapshotAsync(deck, null, presenter: true);
    }

    /// <summary>Muharrirda taqdimot o'zgargach ("changed" xabari) mijoz holatni qayta oladi.</summary>
    public async Task<RoomSnapshot> Sync()
    {
        var deck = await FindDeck(DeckId());
        var presenter = Context.Items.ContainsKey(PresenterKey);
        Guid? pid = Context.Items.TryGetValue(PidKey, out var v) && v is Guid g ? g : null;
        return await SnapshotAsync(deck, presenter ? null : pid, presenter);
    }

    public override Task OnDisconnectedAsync(Exception? exception)
    {
        if (state.Leave(Context.ConnectionId) is { } deck) broadcaster.MarkPresence(deck);
        return base.OnDisconnectedAsync(exception);
    }

    // ---------- Ma'ruzachi ----------

    public Task SetPos(int pos)
    {
        RequirePresenter();
        if (pos is < 0 or > 2000) throw new HubException("Noto'g'ri slayd raqami.");
        var deck = DeckId();
        return state.SetPos(deck, pos) ? Clients.OthersInGroup(deck).SendAsync("pos", pos) : Task.CompletedTask;
    }

    /// <summary>Viktorinada to'g'ri javobni ko'rsatish yoki yashirish.</summary>
    public async Task Reveal(long slideId, bool on)
    {
        RequirePresenter();
        var (slide, data) = await Slide(slideId, SlideKinds.Quiz);
        state.SetRevealed(slide.Id, on);
        await Clients.Group(slide.DeckId).SendAsync("reveal", slide.Id, on ? data.Correct ?? -1 : -1);
    }

    public async Task Reset(long slideId)
    {
        RequirePresenter();
        var (slide, _) = await Slide(slideId);
        await DeckStore.ClearAnswers(db, [slide.Id]);
        state.SetRevealed(slide.Id, false);
        await Clients.Group(slide.DeckId).SendAsync("reset", slide.Id);
        broadcaster.MarkResults(slide.Id);
    }

    public async Task Hide(long questionId)
    {
        RequirePresenter();
        var q = await db.Questions.FindAsync(questionId) ?? throw new HubException("Javob topilmadi.");
        var slide = await SlideOf(q.InteractionId);
        q.Hidden = true;
        await db.SaveChangesAsync();
        broadcaster.MarkResults(slide.Id);
    }

    // ---------- Tomoshabin ----------

    public async Task Vote(long slideId, int value)
    {
        var pid = Pid();
        var (slide, data) = await Slide(slideId, SlideKinds.Poll, SlideKinds.Quiz, SlideKinds.Scale);
        var ok = slide.Kind == SlideKinds.Scale
            ? value >= 1 && value <= ResultsService.ScaleMax
            : value >= 0 && value < (data.Options?.Length ?? 0);
        if (!ok) throw new HubException("Bunday variant yo'q.");
        if (slide.Kind == SlideKinds.Quiz && state.IsRevealed(slide.Id)) throw new HubException("Javob qabul qilish yopilgan.");
        var id = SlideKinds.InteractionId(slide.Id);
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Responses.Where(r => r.InteractionId == id && r.ParticipantId == pid).ExecuteDeleteAsync();
        db.Responses.Add(new Response { InteractionId = id, ParticipantId = pid, Value = value, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        broadcaster.MarkResults(slide.Id);
    }

    public async Task<string[]> Words(long slideId, string[] words)
    {
        var pid = Pid();
        var (slide, data) = await Slide(slideId, SlideKinds.WordCloud);
        var id = SlideKinds.InteractionId(slide.Id);
        var limit = Math.Clamp(data.MaxWords ?? 3, 1, 10);
        var own = await db.Responses.Where(r => r.InteractionId == id && r.ParticipantId == pid).Select(r => r.Text!).ToListAsync();
        var room = limit - own.Count;
        if (room <= 0) throw new HubException($"Siz {limit} ta so'z yuborib bo'ldingiz.");
        var added = 0;
        foreach (var raw in words ?? [])
        {
            var w = TextUtil.Word(raw);
            if (w.Length == 0 || own.Contains(w, StringComparer.OrdinalIgnoreCase) || added >= room) continue;
            db.Responses.Add(new Response { InteractionId = id, ParticipantId = pid, Text = w, CreatedAt = DateTime.UtcNow });
            own.Add(w);
            added++;
        }
        if (added == 0) throw new HubException("So'z bo'sh yoki avval yuborilgan.");
        await db.SaveChangesAsync();
        broadcaster.MarkResults(slide.Id);
        return own.ToArray();
    }

    public async Task<int> Ask(long slideId, string text)
    {
        var pid = Pid();
        var (slide, _) = await Slide(slideId, SlideKinds.Qa, SlideKinds.Open);
        var id = SlideKinds.InteractionId(slide.Id);
        var t = TextUtil.Clean(text, 640);
        if (t.Length < 2) throw new HubException("Matn juda qisqa.");
        var limit = slide.Kind == SlideKinds.Open ? 3 : 5;
        var asked = await db.Questions.CountAsync(q => q.InteractionId == id && q.ParticipantId == pid);
        if (asked >= limit) throw new HubException($"Ko'pi bilan {limit} ta yuborish mumkin.");
        db.Questions.Add(new Question { InteractionId = id, ParticipantId = pid, Text = t, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        broadcaster.MarkResults(slide.Id);
        return asked + 1;
    }

    public async Task<bool> Upvote(long questionId)
    {
        var pid = Pid();
        var q = await db.Questions.FirstOrDefaultAsync(x => x.Id == questionId && !x.Hidden) ?? throw new HubException("Savol topilmadi.");
        var slide = await SlideOf(q.InteractionId);
        var existing = await db.QuestionVotes.FindAsync(questionId, pid);
        if (existing is null) db.QuestionVotes.Add(new QuestionVote { QuestionId = questionId, ParticipantId = pid });
        else db.QuestionVotes.Remove(existing);
        await db.SaveChangesAsync();
        broadcaster.MarkResults(slide.Id);
        return existing is null;
    }

    // ---------- Yordamchilar ----------

    private async Task<RoomSnapshot> SnapshotAsync(Deck deck, Guid? pid, bool presenter)
    {
        var slides = await db.DeckSlides.AsNoTracking().Where(s => s.DeckId == deck.Id).OrderBy(s => s.Pos).ThenBy(s => s.Id).ToListAsync();
        var list = new List<RoomSlide>(slides.Count);
        var res = new Dictionary<long, object>();
        var revealed = new Dictionary<long, int>();
        var mine = new Dictionary<long, Mine>();
        foreach (var s in slides)
        {
            var d = SlideKinds.Parse(s.Data);
            if (s.Kind == SlideKinds.Quiz && state.IsRevealed(s.Id)) revealed[s.Id] = d.Correct ?? -1;
            // To'g'ri javob tomoshabinga faqat ochilgandan keyin ("reveal") boradi.
            list.Add(new RoomSlide(s.Id, s.Kind, presenter ? d : d with { Correct = null }));
            if (!SlideKinds.IsInteractive(s.Kind)) continue;
            var def = SlideKinds.ToDef(s, d);
            res[s.Id] = await results.ComputeAsync(def);
            if (pid is not { } p) continue;
            if (def.Type == InteractionDef.Qa)
            {
                var upvoted = await db.QuestionVotes
                    .Where(v => v.ParticipantId == p && db.Questions.Any(q => q.Id == v.QuestionId && q.InteractionId == def.Id))
                    .Select(v => v.QuestionId).ToArrayAsync();
                var asked = await db.Questions.CountAsync(q => q.InteractionId == def.Id && q.ParticipantId == p);
                if (upvoted.Length > 0 || asked > 0) mine[s.Id] = new Mine(Upvoted: upvoted, Asked: asked);
            }
            else
            {
                var rows = await db.Responses.Where(r => r.InteractionId == def.Id && r.ParticipantId == p)
                    .OrderBy(r => r.Id).Select(r => new { r.Value, r.Text }).ToListAsync();
                if (rows.Count == 0) continue;
                mine[s.Id] = def.Type == InteractionDef.WordCloud
                    ? new Mine(Words: rows.Select(r => r.Text!).ToArray())
                    : new Mine(Value: rows[^1].Value);
            }
        }
        var pos = Math.Clamp(state.Pos(deck.Id), 0, Math.Max(0, list.Count - 1));
        return new RoomSnapshot(deck.Id, deck.Title, deck.Code, options.PublicUrl + "/j/" + deck.Code,
            list.ToArray(), pos, revealed, res, mine, state.Count(deck.Id), presenter);
    }

    private async Task<Deck> FindDeck(string? room)
    {
        var r = (room ?? "").Trim();
        if (r.Length is 0 or > 16) throw new HubException("Taqdimot topilmadi.");
        return await db.Decks.AsNoTracking().FirstOrDefaultAsync(d => d.Id == r || d.Code == r)
               ?? throw new HubException("Taqdimot topilmadi. Kodni tekshiring.");
    }

    private string DeckId() =>
        Context.Items.TryGetValue(DeckKey, out var v) && v is string s ? s : throw new HubException("Avval taqdimotga ulaning.");

    private Guid Pid() =>
        Context.Items.TryGetValue(PidKey, out var v) && v is Guid g ? g : throw new HubException("Avval taqdimotga ulaning.");

    private void RequirePresenter()
    {
        if (!Context.Items.ContainsKey(PresenterKey)) throw new HubException("Bu amal faqat ma'ruzachi uchun.");
    }

    private async Task<(DeckSlide Slide, SlideData Data)> Slide(long slideId, params string[] kinds)
    {
        var deck = DeckId();
        var s = await db.DeckSlides.AsNoTracking().FirstOrDefaultAsync(x => x.Id == slideId && x.DeckId == deck)
                ?? throw new HubException("Bunday slayd yo'q.");
        if (kinds.Length > 0 ? !kinds.Contains(s.Kind) : !SlideKinds.IsInteractive(s.Kind))
            throw new HubException("Bu slaydga bunday javob berib bo'lmaydi.");
        return (s, SlideKinds.Parse(s.Data));
    }

    private async Task<DeckSlide> SlideOf(string interactionId)
    {
        if (!interactionId.StartsWith('s') || !long.TryParse(interactionId.AsSpan(1), out var id)) throw new HubException("Savol topilmadi.");
        return (await Slide(id)).Slide;
    }
}
