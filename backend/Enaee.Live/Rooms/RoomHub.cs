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
    bool Presenter,
    string? Name = null,
    bool HideQr = false,
    bool HideResults = false,
    bool Anonymous = false,
    bool Live = false);

/// <summary>
/// Muharrirda yaratilgan taqdimotlar uchun jonli ulanish. Har taqdimot — alohida xona (SignalR guruhi).
/// Tomoshabin: Join(kod yoki id) → Vote / Words / Ask / Upvote. Ma'ruzachi: JoinPresenter(id, kalit) → SetPos / Reveal / Reset / ResetAll / Hide.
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
    private const string NameKey = "name";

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
        var snap = await SnapshotAsync(deck, participantId, presenter: false);
        if (snap.Name is null) Context.Items.Remove(NameKey);
        else Context.Items[NameKey] = true;
        return snap;
    }

    /// <summary>Anonim so'rovnoma: ishtirokchi ism bilan bog'lanmagan alohida tasodifiy identifikator bilan javob beradi.</summary>
    public async Task<RoomSnapshot> UseAnon(Guid anonId)
    {
        if (anonId == Guid.Empty) throw new HubException("Noto'g'ri identifikator.");
        RawPid();
        var deck = await FindDeck(DeckId());
        if (!deck.Anonymous) throw new HubException("Bu taqdimot anonim emas.");
        Context.Items[PidKey] = anonId;
        Context.Items[NameKey] = true;
        state.Enter(Context.ConnectionId, deck.Id, anonId);
        return await SnapshotAsync(deck, anonId, presenter: false);
    }

    /// <summary>Ishtirokchi F.I.Sh. ni kiritadi (shundan keyingina javob bera oladi). Qayta chaqirilsa, yangilanadi.</summary>
    public async Task<string> SetName(string name)
    {
        var pid = RawPid();
        var deck = DeckId();
        if (await db.Decks.AnyAsync(d => d.Id == deck && d.Anonymous)) throw new HubException("Bu so'rovnoma anonim: ism so'ralmaydi.");
        var n = TextUtil.Clean(name, 100).Replace('\n', ' ');
        if (n.Length < 3 || !n.Any(char.IsLetter)) throw new HubException("Familiya, ism va sharifingizni to'liq yozing.");
        var row = await db.DeckParticipants.FirstOrDefaultAsync(x => x.DeckId == deck && x.ParticipantId == pid);
        if (row is null) db.DeckParticipants.Add(new DeckParticipant { DeckId = deck, ParticipantId = pid, Name = n, CreatedAt = DateTime.UtcNow });
        else row.Name = n;
        await db.SaveChangesAsync();
        Context.Items[NameKey] = true;
        return n;
    }

    /// <summary>Mustaqil ko'rish: taqdimotni o'zi ko'rayotgan odam ism kiritmasdan javob bera oladi.</summary>
    public void Guest()
    {
        RawPid();
        Context.Items[NameKey] = true;
    }

    public async Task<RoomSnapshot> JoinPresenter(string deckId, string key)
    {
        if (!options.IsPresenter(key, LiveOptions.ClientIp(Context.GetHttpContext()))) throw new HubException("Ma'ruzachi kaliti noto'g'ri.");
        var deck = await FindDeck(deckId);
        Context.Items[DeckKey] = deck.Id;
        Context.Items[PresenterKey] = true;
        await Groups.AddToGroupAsync(Context.ConnectionId, deck.Id);
        state.EnterPresenter(Context.ConnectionId, deck.Id);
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

    public async Task SetPos(int pos)
    {
        RequirePresenter();
        if (pos is < 0 or > 2000) throw new HubException("Noto'g'ri slayd raqami.");
        var deck = DeckId();
        await TouchAsync(deck);
        // Har yangi slaydda javoblar yopiq boshlanadi (mijozlar "pos" kelganda o'zlari ham yopadi).
        if (state.Pos(deck) != pos) state.SetView(deck, state.View(deck).HideQr, true);
        if (state.SetPos(deck, pos)) await Clients.OthersInGroup(deck).SendAsync("pos", pos);
    }

    /// <summary>Boshqaruvchi taqdimotni «Ko'rsatish» sahifasida ochdi: bosh sahifa shu taqdimotga o'tadi.</summary>
    public Task Present()
    {
        RequirePresenter();
        return TouchAsync(DeckId());
    }

    /// <summary>Anonim so'rovnoma «joriy taqdimot» bo'lmaydi: asosiy taqdimotdagi telefonlar unga ko'chib ketmasin.</summary>
    private async Task TouchAsync(string deck)
    {
        if (!await db.Decks.AnyAsync(d => d.Id == deck && d.Anonymous)) state.Touch(deck);
    }

    /// <summary>QR kod va javoblarni yashirish/ko'rsatish — barcha ekranlarga (planshet, proyektor) birdek.</summary>
    public Task SetView(bool hideQr, bool hideResults)
    {
        RequirePresenter();
        var deck = DeckId();
        state.SetView(deck, hideQr, hideResults);
        return Clients.OthersInGroup(deck).SendAsync("view", hideQr, hideResults);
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

    /// <summary>
    /// Butun taqdimotdagi barcha javoblarni o'chiradi — yangi tinglovchilar bilan boshidan boshlash uchun.
    /// Slaydlar va ishtirokchilarning ismlari saqlanadi. O'chirilgan savolli slaydlar sonini qaytaradi.
    /// </summary>
    public async Task<int> ResetAll()
    {
        RequirePresenter();
        var deck = DeckId();
        var slides = await db.DeckSlides.AsNoTracking().Where(s => s.DeckId == deck).Select(s => new { s.Id, s.Kind }).ToListAsync();
        var ids = slides.Where(s => SlideKinds.IsInteractive(s.Kind)).Select(s => s.Id).ToArray();
        await using (var tx = await db.Database.BeginTransactionAsync())
        {
            await DeckStore.ClearAnswers(db, ids);
            await tx.CommitAsync();
        }
        foreach (var id in ids) state.SetRevealed(id, false);
        // Barcha ekran va telefonlar holatni qayta oladi: natijalar nol, har kim qaytadan javob bera oladi.
        await Clients.Group(deck).SendAsync("changed");
        return ids.Length;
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

    /// <summary>Taqsimot: har variantga foiz (butun son), jami aniq 100. Qayta yuborilsa, avvalgisi almashtiriladi.</summary>
    public async Task Split(long slideId, int[] shares, string? other)
    {
        var pid = Pid();
        var (slide, data) = await Slide(slideId, SlideKinds.Split);
        var n = data.Options?.Length ?? 0;
        if (shares is null || shares.Length != n || n == 0) throw new HubException("Slayd o'zgargan. Sahifani yangilang.");
        if (shares.Any(v => v is < 0 or > 100)) throw new HubException("Har bir ulush 0 dan 100 gacha bo'lishi kerak.");
        if (shares.Sum() != 100) throw new HubException($"Jami 100% bo'lishi kerak (hozir {shares.Sum()}%).");
        var id = SlideKinds.InteractionId(slide.Id);
        var now = DateTime.UtcNow;
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Responses.Where(r => r.InteractionId == id && r.ParticipantId == pid).ExecuteDeleteAsync();
        for (var i = 0; i < n; i++)
            if (shares[i] > 0)
                db.Responses.Add(new Response { InteractionId = id, ParticipantId = pid, Value = shares[i], Text = i.ToString(), CreatedAt = now });
        // «Boshqa» ga ulush berilgan bo'lsa, ishtirokchi yozgan izoh saqlanadi (avvalgisi almashtiriladi).
        await db.Questions.Where(q => q.InteractionId == id && q.ParticipantId == pid).ExecuteDeleteAsync();
        var oi = SlideKinds.OtherIndex(data.Options);
        var note = TextUtil.Clean(other, 200).Replace('\n', ' ');
        if (oi >= 0 && note.Length >= 2)
            db.Questions.Add(new Question { InteractionId = id, ParticipantId = pid, Text = note, CreatedAt = now });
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
            res[s.Id] = await RoomResults.ComputeAsync(db, results, s, d);
            if (pid is not { } p) continue;
            if (s.Kind == SlideKinds.Split)
            {
                var own = await db.Responses.Where(r => r.InteractionId == def.Id && r.ParticipantId == p)
                    .Select(r => new { r.Text, r.Value }).ToListAsync();
                if (own.Count == 0) continue;
                var shares = new int[d.Options?.Length ?? 0];
                foreach (var r in own)
                    if (int.TryParse(r.Text, out var i) && i >= 0 && i < shares.Length) shares[i] = r.Value ?? 0;
                var note = await db.Questions.Where(q => q.InteractionId == def.Id && q.ParticipantId == p).Select(q => q.Text).FirstOrDefaultAsync();
                mine[s.Id] = new Mine(Shares: shares, Text: note);
                continue;
            }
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
        var name = pid is { } who
            ? await db.DeckParticipants.Where(x => x.DeckId == deck.Id && x.ParticipantId == who).Select(x => x.Name).FirstOrDefaultAsync()
            : null;
        var view = state.View(deck.Id);
        var pos = Math.Clamp(state.Pos(deck.Id), 0, Math.Max(0, list.Count - 1));
        return new RoomSnapshot(deck.Id, deck.Title, deck.Code, options.PublicUrl + "/j/" + deck.Code,
            list.ToArray(), pos, revealed, res, mine, state.Count(deck.Id), presenter, name, view.HideQr, view.HideResults, deck.Anonymous, state.HasPresenter(deck.Id));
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

    private Guid RawPid() =>
        Context.Items.TryGetValue(PidKey, out var v) && v is Guid g ? g : throw new HubException("Avval taqdimotga ulaning.");

    /// <summary>Javob beruvchi ishtirokchi: F.I.Sh. kiritilgan bo'lishi shart.</summary>
    private Guid Pid()
    {
        var pid = RawPid();
        if (!Context.Items.ContainsKey(NameKey)) throw new HubException("Avval familiya, ism va sharifingizni kiriting.");
        return pid;
    }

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
