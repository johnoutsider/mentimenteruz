using System.Collections.Concurrent;
using Enaee.Live.Hubs;
using Microsoft.AspNetCore.SignalR;

namespace Enaee.Live.Services;

/// <summary>Ma'ruzachi ekranidagi joriy slayd va qadam (tomoshabin ekranlari shunga ergashadi). Xotirada; ma'ruzachi qayta ulanganda yana yuboradi.</summary>
public sealed class SlideState
{
    private readonly Lock _gate = new();
    private int[]? _pos;

    public int[]? Get()
    {
        lock (_gate) return _pos;
    }

    /// <summary>O'zgargan bo'lsa true.</summary>
    public bool Set(int index, int step)
    {
        lock (_gate)
        {
            if (_pos is { } p && p[0] == index && p[1] == step) return false;
            _pos = [index, step];
            return true;
        }
    }
}

/// <summary>Hozir ulangan tomoshabinlar (bitta odam bir nechta oynada bo'lsa ham bitta hisoblanadi).</summary>
public sealed class Presence
{
    private readonly ConcurrentDictionary<string, Guid> _connections = new();

    public void Add(string connectionId, Guid participant) => _connections[connectionId] = participant;

    public bool Remove(string connectionId) => _connections.TryRemove(connectionId, out _);

    public int Count => _connections.Values.Distinct().Count();
}

/// <summary>
/// Natijalarni 250 ms da bir marta yuboradi: 100 kishi bir vaqtda ovoz bersa ham
/// har ovoz uchun alohida hisob-kitob va xabar bo'lmaydi.
/// </summary>
public sealed class Broadcaster(
    IServiceScopeFactory scopes,
    IHubContext<LiveHub> hub,
    InteractionCatalog catalog,
    Presence presence,
    ILogger<Broadcaster> log) : BackgroundService
{
    private readonly ConcurrentDictionary<string, byte> _dirty = new();
    private int _presenceDirty;

    public void MarkResults(string interactionId) => _dirty[interactionId] = 0;

    public void MarkPresence() => Interlocked.Exchange(ref _presenceDirty, 1);

    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(250));
        while (await timer.WaitForNextTickAsync(ct))
        {
            try
            {
                if (Interlocked.Exchange(ref _presenceDirty, 0) == 1)
                    await hub.Clients.All.SendAsync("participants", presence.Count, ct);

                foreach (var id in _dirty.Keys)
                {
                    _dirty.TryRemove(id, out _);
                    var def = catalog.Get(id);
                    if (def is null) continue;
                    using var scope = scopes.CreateScope();
                    var data = await scope.ServiceProvider.GetRequiredService<ResultsService>().ComputeAsync(def, ct);
                    await hub.Clients.All.SendAsync("results", id, data, ct);
                }
            }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                log.LogError(e, "Natijalarni yuborishda xato");
            }
        }
    }
}
