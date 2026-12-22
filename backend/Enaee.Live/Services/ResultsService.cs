using Enaee.Live.Data;
using Microsoft.EntityFrameworkCore;

namespace Enaee.Live.Services;

public sealed record PollResult(int[] Counts, int Total);
public sealed record ScaleResult(int[] Counts, int Total, double Average);
public sealed record WordCount(string Text, int Count);
public sealed record CloudResult(WordCount[] Words, int Participants);
public sealed record QaItem(long Id, string Text, int Votes, bool Answered, DateTime CreatedAt);
public sealed record QaResult(QaItem[] Questions);

/// <summary>Har bir savol turi bo'yicha jamlangan natija (ekranda ko'rsatiladi).</summary>
public sealed class ResultsService(LiveDb db)
{
    public const int ScaleMax = 5;

    public async Task<object> ComputeAsync(InteractionDef def, CancellationToken ct = default)
    {
        switch (def.Type)
        {
            case InteractionDef.Poll:
            {
                var counts = await CountValues(def.Id, def.Options!.Length, 0, ct);
                return new PollResult(counts, counts.Sum());
            }
            case InteractionDef.Scale:
            {
                var counts = await CountValues(def.Id, ScaleMax, 1, ct);
                var total = counts.Sum();
                var avg = total == 0 ? 0 : counts.Select((c, i) => c * (i + 1)).Sum() / (double)total;
                return new ScaleResult(counts, total, Math.Round(avg, 1));
            }
            case InteractionDef.WordCloud:
            {
                var q = db.Responses.Where(r => r.InteractionId == def.Id && r.Text != null);
                // Katta-kichik harf farqi hisobga olinmaydi ("EUR-ACE" = "eur-ace"); ko'rsatishda yozilgan shakllardan biri olinadi.
                var rows = await q.GroupBy(r => r.Text!.ToLower())
                    .Select(g => new { Text = g.Max(x => x.Text)!, Count = g.Count() })
                    .OrderByDescending(w => w.Count).ThenBy(w => w.Text)
                    .Take(60)
                    .ToListAsync(ct);
                var words = rows.Select(w => new WordCount(w.Text, w.Count)).ToArray();
                var people = await q.Select(r => r.ParticipantId).Distinct().CountAsync(ct);
                return new CloudResult(words, people);
            }
            default:
            {
                var rows = await db.Questions
                    .Where(x => x.InteractionId == def.Id && !x.Hidden)
                    .Select(x => new { x.Id, x.Text, Votes = db.QuestionVotes.Count(v => v.QuestionId == x.Id), x.Answered, x.CreatedAt })
                    .ToListAsync(ct);
                return new QaResult(rows
                    .Select(x => new QaItem(x.Id, x.Text, x.Votes, x.Answered, x.CreatedAt))
                    .OrderBy(x => x.Answered)
                    .ThenByDescending(x => x.Votes)
                    .ThenBy(x => x.CreatedAt)
                    .Take(400)
                    .ToArray());
            }
        }
    }

    private async Task<int[]> CountValues(string id, int size, int offset, CancellationToken ct)
    {
        var rows = await db.Responses
            .Where(r => r.InteractionId == id && r.Value != null)
            .GroupBy(r => r.Value!.Value)
            .Select(g => new { Value = g.Key, Count = g.Count() })
            .ToListAsync(ct);
        var counts = new int[size];
        foreach (var r in rows)
        {
            var i = r.Value - offset;
            if (i >= 0 && i < size) counts[i] = r.Count;
        }
        return counts;
    }
}
