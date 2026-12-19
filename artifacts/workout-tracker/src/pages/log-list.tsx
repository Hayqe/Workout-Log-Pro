import { useState } from "react";
import { useListWorkoutLogs, getListWorkoutLogsQueryKey, useDeleteWorkoutLog, useListWorkouts, getListWorkoutsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { WorkoutBadge } from "@/components/ui/workout-badge";
import { SportTag } from "@/components/ui/sport-tag";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { Plus, ChevronRight, Trash2, Pencil, Clock, Star, History, Bike, Heart, Mountain, Timer, MapPin, Wind, Droplets, Thermometer, Funnel, Link2 } from "lucide-react";
import { format } from "date-fns";
import { buildSupersetGroups } from "@/lib/supersets";

function kmhToBft(kmh: number): number {
  const thresholds = [1, 5.5, 11.9, 19.7, 28.7, 38.8, 49.9, 61.8, 74.6, 87.4, 102.4, 117.4];
  return thresholds.findIndex(t => kmh < t) === -1 ? 12 : thresholds.findIndex(t => kmh < t);
}

function degToCompass(deg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(deg / 22.5) % 16];
}

function wmoLabel(code: number | null): { emoji: string; label: string } {
  if (code === null) return { emoji: "❓", label: "Unknown" };
  if (code === 0) return { emoji: "☀️", label: "Clear" };
  if (code <= 2) return { emoji: "🌤️", label: "Partly cloudy" };
  if (code === 3) return { emoji: "☁️", label: "Overcast" };
  if (code <= 49) return { emoji: "🌫️", label: "Fog" };
  if (code <= 59) return { emoji: "🌧️", label: "Drizzle" };
  if (code <= 69) return { emoji: "🌧️", label: "Rain" };
  if (code <= 79) return { emoji: "❄️", label: "Snow" };
  if (code <= 82) return { emoji: "🌦️", label: "Rain showers" };
  if (code <= 84) return { emoji: "🌨️", label: "Hail showers" };
  if (code <= 99) return { emoji: "⛈️", label: "Thunderstorm" };
  return { emoji: "🌡️", label: `Code ${code}` };
}

function LogDetail({ log, workout }: { log: any; workout?: any }) {
  let results: any = {};
  try { results = JSON.parse(log.results); } catch {}

  // Whiteboard freeText: prefer stored in log results, fall back to linked template
  let templateFreeText: string | null = null;
  if (workout?.exercises) {
    try {
      const parsed = JSON.parse(workout.exercises);
      if (parsed?.freeText) templateFreeText = parsed.freeText;
    } catch {}
  }
  const cfWhiteboard: string | null = results?.freeText ?? templateFreeText;

  let weather: { temp?: number | null; tempMax?: number | null; tempMin?: number | null; precipitation?: number | null; windspeed?: number | null; winddir?: number | null; weathercode?: number | null } | null = null;
  if (log.weatherJson) {
    try { weather = JSON.parse(log.weatherJson); } catch {}
  }

  const isBb = log.workoutType === "bodybuilding";
  const isCf = ["amrap", "emom", "rft"].includes(log.workoutType);
  const isCardio = log.workoutType === "cardio";
  const bbGroups = isBb && Array.isArray(results) ? buildSupersetGroups(results) : [];

  return (
    <div className="border-t border-border px-4 pb-4 pt-4 space-y-4 animate-in slide-in-from-top-2 duration-200">
      {/* Meta pills */}
      <div className="flex flex-wrap gap-2">
        {log.durationMinutes && (
          <div className="flex items-center gap-1.5 bg-muted/40 border border-border rounded px-2.5 py-1">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-mono text-xs font-bold">{log.durationMinutes} min</span>
          </div>
        )}
        {log.rating && (
          <div className="flex items-center gap-0.5 bg-muted/40 border border-border rounded px-2.5 py-1">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className={`h-3 w-3 ${i < log.rating ? "text-yellow-400 fill-current" : "text-muted-foreground"}`} />
            ))}
          </div>
        )}
      </div>

      {/* Bodybuilding */}
      {isBb && Array.isArray(results) && results.length > 0 && (
        <div className="space-y-3">
          {bbGroups.map(group => {
            const renderExercise = (i: number) => {
              const ex = results[i];
              return (
                <div key={i} className="space-y-1.5">
                  <p className="font-bold text-sm">{ex.exerciseName}</p>
                  <div className="space-y-1 pl-4">
                    {ex.sets?.map((set: any, si: number) => (
                      <div key={si} className="flex items-center gap-4 font-mono text-sm">
                        <span className="text-muted-foreground text-[11px] w-10">Set {si + 1}</span>
                        <span>{set.reps} reps</span>
                        {set.weight > 0 && <span className="text-primary font-bold">{set.weight} kg</span>}
                      </div>
                    ))}
                  </div>
                </div>
              );
            };

            if (!group.isSuperset) return renderExercise(group.indices[0]);
            return (
              <div key={`superset-${group.indices[0]}`} className="rounded-md border border-primary/40 bg-primary/5 p-2.5 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <Link2 className="h-3.5 w-3.5 text-primary" />
                  <span className="font-mono text-[10px] uppercase tracking-widest text-primary">{group.label}</span>
                </div>
                {group.indices.map(renderExercise)}
              </div>
            );
          })}
        </div>
      )}

      {/* CrossFit whiteboard */}
      {isCf && cfWhiteboard && (
        <div className="bg-muted/20 rounded border border-border p-3">
          <p className="font-mono text-[10px] uppercase text-muted-foreground mb-2">Whiteboard</p>
          <pre className="font-mono text-sm text-foreground whitespace-pre-wrap leading-relaxed">{cfWhiteboard}</pre>
        </div>
      )}

      {/* CrossFit */}
      {isCf && (
        <div className="grid grid-cols-2 gap-3 font-mono">
          {results.rounds != null && (
            <div className="bg-muted/30 rounded p-3">
              <p className="text-muted-foreground text-[10px] uppercase mb-1">Rounds</p>
              <p className="text-2xl font-black text-primary">{results.rounds}</p>
            </div>
          )}
          {results.partialReps != null && results.partialReps > 0 && (
            <div className="bg-muted/30 rounded p-3">
              <p className="text-muted-foreground text-[10px] uppercase mb-1">+ Reps</p>
              <p className="text-2xl font-black">{results.partialReps}</p>
            </div>
          )}
          {results.time && (
            <div className="bg-muted/30 rounded p-3 col-span-2">
              <p className="text-muted-foreground text-[10px] uppercase mb-1">Time</p>
              <p className="text-3xl font-black text-primary">{results.time}</p>
            </div>
          )}
          {results.score && (
            <div className="bg-muted/30 rounded p-3 col-span-2">
              <p className="text-muted-foreground text-[10px] uppercase mb-1">Score / Weight</p>
              <p className="text-xl font-black">{results.score}</p>
            </div>
          )}
        </div>
      )}

      {/* Cardio */}
      {isCardio && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 font-mono">
            {results.distance != null && (
              <div className="bg-muted/30 rounded p-3">
                <div className="flex items-center gap-1 text-muted-foreground text-[10px] uppercase mb-1"><Bike className="h-3 w-3" /> Distance</div>
                <p className="text-2xl font-black text-primary">{results.distance}<span className="text-sm ml-1">km</span></p>
              </div>
            )}
            {results.duration != null && (
              <div className="bg-muted/30 rounded p-3">
                <div className="flex items-center gap-1 text-muted-foreground text-[10px] uppercase mb-1"><Timer className="h-3 w-3" /> Duration</div>
                <p className="text-2xl font-black">{Math.floor(results.duration)}<span className="text-sm">:</span><span>{String(Math.round((results.duration - Math.floor(results.duration)) * 60)).padStart(2, '0')}</span><span className="text-sm ml-1">min</span></p>
              </div>
            )}
            {results.avgHeartRate != null && (
              <div className="bg-muted/30 rounded p-3">
                <div className="flex items-center gap-1 text-muted-foreground text-[10px] uppercase mb-1"><Heart className="h-3 w-3" /> Avg HR</div>
                <p className="text-2xl font-black">{results.avgHeartRate}<span className="text-sm ml-1">bpm</span></p>
              </div>
            )}
            {results.elevationGain != null && (
              <div className="bg-muted/30 rounded p-3">
                <div className="flex items-center gap-1 text-muted-foreground text-[10px] uppercase mb-1"><Mountain className="h-3 w-3" /> Elevation</div>
                <p className="text-2xl font-black">{results.elevationGain}<span className="text-sm ml-1">m</span></p>
              </div>
            )}
          </div>

          {/* Location + Weather */}
          {(log.location || weather) && (
            <div className="bg-muted/20 rounded border border-border p-3 space-y-2">
              {log.location && (
                <div className="flex items-start gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                  <p className="font-mono text-xs text-foreground leading-snug">{log.location}</p>
                </div>
              )}
              {weather && (
                <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                  {weather.weathercode != null && (
                    <span className="flex items-center gap-1 font-bold">
                      <span>{wmoLabel(weather.weathercode ?? null).emoji}</span>
                      <span>{wmoLabel(weather.weathercode ?? null).label}</span>
                    </span>
                  )}
                  {weather.temp != null && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Thermometer className="h-3 w-3" />
                      <span className="font-bold text-foreground">{weather.temp}°C</span>
                    </span>
                  )}
                  {weather.temp == null && (weather.tempMin != null || weather.tempMax != null) && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Thermometer className="h-3 w-3" />
                      {weather.tempMin != null && <span className="text-blue-400">{weather.tempMin}°</span>}
                      {weather.tempMin != null && weather.tempMax != null && <span>–</span>}
                      {weather.tempMax != null && <span className="text-red-400">{weather.tempMax}°C</span>}
                    </span>
                  )}
                  {weather.windspeed != null && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Wind className="h-3 w-3" />
                      {kmhToBft(weather.windspeed)} Bft
                      {weather.winddir != null && <span>({degToCompass(weather.winddir)})</span>}
                    </span>
                  )}
                  {weather.precipitation != null && (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Droplets className="h-3 w-3" />{weather.precipitation} mm
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Notes */}
      {log.notes && (
        <div className="bg-muted/20 rounded p-3 border border-border">
          <p className="font-mono text-[10px] uppercase text-muted-foreground mb-1">Notes</p>
          <p className="font-mono text-sm text-foreground">{log.notes}</p>
        </div>
      )}
    </div>
  );
}

export default function LogListPage() {
  const { data: logs, isLoading } = useListWorkoutLogs({ query: { queryKey: getListWorkoutLogsQueryKey() } });
  const { data: workouts } = useListWorkouts({ query: { queryKey: getListWorkoutsQueryKey() } });
  const deleteLog = useDeleteWorkoutLog();
  const queryClient = useQueryClient();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [filterType, setFilterType] = useState<string>("all");

  const workoutById = (workouts ?? []).reduce<Record<number, any>>((acc, w) => { acc[w.id] = w; return acc; }, {});
  const sortedLogs = [...(logs || [])].sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());
  
  // Filter logs by workout type
  const filteredLogs = filterType === "all" 
    ? sortedLogs 
    : sortedLogs.filter(log => log.workoutType === filterType);

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!confirm("Delete this log entry?")) return;
    await deleteLog.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListWorkoutLogsQueryKey() });
    if (expandedId === id) setExpandedId(null);
  };

  const toggleExpand = (id: number) => setExpandedId(prev => prev === id ? null : id);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-mono font-black tracking-tighter uppercase text-foreground">Log Book</h1>
          <p className="text-muted-foreground font-mono text-sm mt-1">{(logs?.length || 0)} sessions recorded</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-10 sm:w-32 font-mono uppercase tracking-tight text-muted-foreground border bg-background hover:bg-muted/50">
              <div className="flex items-center justify-center sm:justify-start gap-2">
                <Funnel className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Filter</span>
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="font-mono text-sm">All Types</SelectItem>
              <SelectItem value="bodybuilding" className="font-mono text-sm">Bodybuilding</SelectItem>
              <SelectItem value="cardio" className="font-mono text-sm">Cardio</SelectItem>
              <SelectItem value="amrap" className="font-mono text-sm">AMRAP</SelectItem>
              <SelectItem value="emom" className="font-mono text-sm">EMOM</SelectItem>
              <SelectItem value="rft" className="font-mono text-sm">RFT</SelectItem>
            </SelectContent>
          </Select>
          <Link href="/log/new">
            <Button className="font-mono uppercase tracking-tight gap-2">
              <Plus className="h-4 w-4" /> Log Session
            </Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-border rounded-md">
          <History className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground font-mono text-sm">No logged sessions{filterType !== "all" ? ` for ${filterType}` : ""} yet.</p>
          {filterType !== "all" && (
            <Button variant="ghost" className="mt-2 font-mono text-sm" onClick={() => setFilterType("all")}>
              Show all sessions
            </Button>
          )}
          <Link href="/log/new">
            <Button variant="outline" className="mt-4 font-mono uppercase tracking-tight">Log Your First Workout</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredLogs.map((log) => {
            const isOpen = expandedId === log.id;
            return (
              <Card key={log.id} className={`bg-card border-border transition-all ${isOpen ? "border-primary/40" : "hover:border-primary/20"}`}>
                <div
                  className="w-full cursor-pointer select-none"
                  onClick={() => toggleExpand(log.id)}
                >
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className="font-bold text-foreground">{log.workoutName}</span>
                        <WorkoutBadge type={log.workoutType} />
                        {log.workoutType === "cardio" && log.sport && (
                          <SportTag sport={log.sport} />
                        )}
                        {log.rating && (
                          <div className="flex items-center gap-0.5">
                            <Star className="h-3 w-3 text-yellow-500 fill-current" />
                            <span className="font-mono text-xs text-yellow-500">{log.rating}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs font-mono text-muted-foreground">
                        <span>{format(new Date(log.loggedAt), "EEE, MMM d yyyy")}</span>
                        {log.durationMinutes && (
                          <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {log.durationMinutes}m</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Link href={`/log/${log.id}/edit`} onClick={e => e.stopPropagation()}>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10"
                        onClick={(e) => handleDelete(e, log.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                      <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} />
                    </div>
                  </CardContent>
                </div>

                {isOpen && <LogDetail log={log} workout={log.workoutId ? workoutById[log.workoutId] : undefined} />}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
