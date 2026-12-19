import { useState, useEffect } from "react";
import { useRoute, Link, useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useGetWorkout, getGetWorkoutQueryKey, useUpdateWorkout, getListWorkoutsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ExerciseAutocomplete } from "@/components/ui/exercise-autocomplete";
import { ArrowLeft, Link2, Plus, X } from "lucide-react";
import { buildSupersetGroups, normalizeSupersetFlags, removeExerciseAt, validateSupersetSets } from "@/lib/supersets";

const WORKOUT_TYPES = [
  { value: "bodybuilding", label: "Bodybuilding" },
  { value: "amrap", label: "AMRAP" },
  { value: "emom", label: "EMOM" },
  { value: "rft", label: "RFT (Rounds For Time)" },
  { value: "cardio", label: "Cardio" },
];

const ZONES = ["Zone 1", "Zone 2", "Zone 3", "Zone 4", "Zone 5"];

export default function WorkoutEditPage() {
  const [, params] = useRoute("/workouts/:id/edit");
  const id = parseInt(params?.id || "0");
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: workout, isLoading } = useGetWorkout(id, { query: { enabled: !!id, queryKey: getGetWorkoutQueryKey(id) } });
  const updateWorkout = useUpdateWorkout();

  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("bodybuilding");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("");
  const [rounds, setRounds] = useState("");
  const [sport, setSport] = useState("none");
  const [location, setLocation] = useState("");
  const [exercises, setExercises] = useState<any[]>([{ name: "" }]);
  const [cfDescription, setCfDescription] = useState("");

  useEffect(() => {
    if (workout) {
      setName(workout.name);
      setType(workout.type || "bodybuilding");
      setDescription(workout.description || "");
      setDuration(workout.duration?.toString() || "");
      setRounds(workout.rounds?.toString() || "");
      setSport(workout.sport || "none");
      setLocation(workout.location || "");
      try {
        const raw = workout.exercises;
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (Array.isArray(parsed)) {
          setExercises(parsed.length > 0 ? parsed : [{ name: "" }]);
        } else if (parsed && typeof parsed === "object") {
          // CrossFit combined format: { freeText, exercises } or legacy { freeText }
          if (parsed.freeText !== undefined) setCfDescription(parsed.freeText);
          if (Array.isArray(parsed.exercises) && parsed.exercises.length > 0) {
            setExercises(parsed.exercises);
          } else {
            setExercises([{ name: "" }]);
          }
        } else {
          setExercises([{ name: "" }]);
        }
      } catch {
        setExercises([{ name: "" }]);
      }
      setLoaded(true);
    }
  }, [workout]);

  const handleAddExercise = () => setExercises([...exercises, { name: "" }]);
  const handleRemoveExercise = (i: number) => setExercises(removeExerciseAt(exercises, i));
  const updateExercise = (i: number, field: string, value: any) => {
    setExercises(exercises.map((ex, idx) => idx === i ? { ...ex, [field]: value } : ex));
  };
  const updateSuperset = (i: number, checked: boolean) => {
    setExercises(exercises.map((ex, idx) => idx === i ? { ...ex, supersetWithNext: checked || undefined } : ex));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isCf = ["amrap", "emom", "rft"].includes(type);
    const filteredExercises = normalizeSupersetFlags(exercises.filter(ex => ex.name?.trim()));

    if (type === "bodybuilding") {
      const supersetError = validateSupersetSets(filteredExercises, ex => ex.sets || 3);
      if (supersetError) {
        toast({ title: "Invalid supersets", description: supersetError, variant: "destructive" });
        return;
      }
    }

    // CrossFit: save both freeText description and individual exercises
    const exercisesJson = isCf
      ? JSON.stringify({ freeText: cfDescription, exercises: filteredExercises })
      : JSON.stringify(filteredExercises);

    try {
      await updateWorkout.mutateAsync({
        id,
        data: {
          name,
          type,
          description: description || null,
          duration: duration ? parseInt(duration) : null,
          rounds: rounds ? parseInt(rounds) : null,
          exercises: exercisesJson,
          sport: type === "cardio" && sport !== "none" ? sport : null,
          location: type === "cardio" && location.trim() ? location.trim() : null,
        }
      });
      queryClient.invalidateQueries({ queryKey: getListWorkoutsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetWorkoutQueryKey(id) });
      navigate(`/workouts/${id}`);
    } catch (err: unknown) {
      const msg = (err as { data?: { error?: string }; message?: string })?.data?.error
        ?? (err as { message?: string })?.message
        ?? "Could not save workout.";
      toast({ title: "Save failed", description: msg, variant: "destructive" });
    }
  };

  if (isLoading || !loaded) return <div className="space-y-4">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>;

  const isBodybuilding = type === "bodybuilding";
  const isCrossfit = ["amrap", "emom", "rft"].includes(type);
  const isCardio = type === "cardio";

  const movementsTitle = isCardio ? "Activities" : "Movements";
  const exerciseCategory = isCardio ? "cardio" : "bodybuilding";
  const exercisePlaceholder = isCardio ? "e.g. Cycling, Running" : "Exercise name";
  const exerciseGroups = buildSupersetGroups(exercises);

  return (
    <div className="space-y-6 animate-in fade-in duration-300 max-w-2xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => window.history.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-mono font-black tracking-tighter uppercase text-foreground">Edit Workout</h1>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Details card */}
        <Card className="bg-card border-border">
          <CardHeader>
            <CardTitle className="font-mono text-sm uppercase tracking-wider text-muted-foreground">Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label className="font-mono text-xs uppercase tracking-wider">Workout Name</Label>
              <Input value={name} onChange={e => setName(e.target.value)} required className="font-mono" />
            </div>
            <div className="space-y-2">
              <Label className="font-mono text-xs uppercase tracking-wider">Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="font-mono"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {WORKOUT_TYPES.map(t => <SelectItem key={t.value} value={t.value} className="font-mono">{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {isCardio && (
              <>
                <div className="space-y-2">
                  <Label className="font-mono text-xs uppercase tracking-wider">Sport</Label>
                  <Select value={sport} onValueChange={setSport}>
                    <SelectTrigger className="font-mono"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none" className="font-mono">— None —</SelectItem>
                      <SelectItem value="touringbicycle" className="font-mono">Touring Bike</SelectItem>
                      <SelectItem value="racebike" className="font-mono">Road Bike</SelectItem>
                      <SelectItem value="mtb" className="font-mono">MTB</SelectItem>
                      <SelectItem value="e_touringbicycle" className="font-mono">E-Bike</SelectItem>
                      <SelectItem value="e_mtb" className="font-mono">E-MTB</SelectItem>
                      <SelectItem value="running" className="font-mono">Running</SelectItem>
                      <SelectItem value="hiking" className="font-mono">Hiking</SelectItem>
                      <SelectItem value="swimming" className="font-mono">Swimming</SelectItem>
                      <SelectItem value="rowing" className="font-mono">Rowing</SelectItem>
                      <SelectItem value="other" className="font-mono">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="font-mono text-xs uppercase tracking-wider">Default location (optional)</Label>
                  <Input
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    placeholder="e.g. Central Park, New York"
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground font-mono">Used when logging to automatically fetch weather data.</p>
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label className="font-mono text-xs uppercase tracking-wider">Description</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} className="font-mono text-sm resize-none" rows={2} />
            </div>
            {(type === "amrap" || type === "emom") && (
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider">Duration (minutes)</Label>
                <Input type="number" value={duration} onChange={e => setDuration(e.target.value)} className="font-mono" />
              </div>
            )}
            {type === "rft" && (
              <div className="space-y-2">
                <Label className="font-mono text-xs uppercase tracking-wider">Rounds</Label>
                <Input type="number" value={rounds} onChange={e => setRounds(e.target.value)} className="font-mono" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* CrossFit whiteboard description */}
        {isCrossfit && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="font-mono text-sm uppercase tracking-wider text-muted-foreground">Workout Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Textarea
                value={cfDescription}
                onChange={e => setCfDescription(e.target.value)}
                placeholder={"Write the workout as you would on a whiteboard:\n\n21-15-9\nThrusters 43kg\nPull-ups"}
                className="font-mono text-sm resize-none"
                rows={6}
              />
              <p className="font-mono text-[10px] text-muted-foreground">Free format — movements, reps, weights, rest intervals</p>
            </CardContent>
          </Card>
        )}

        {/* Movements / Activities card — only for Bodybuilding and Cardio */}
        {!isCrossfit && (
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="font-mono text-sm uppercase tracking-wider text-muted-foreground">{movementsTitle}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {exerciseGroups.map(group => {
                const renderExercise = (i: number) => {
                  const ex = exercises[i];
                  return (
                    <div key={i} className="space-y-3 p-4 rounded border border-border bg-background/50">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-muted-foreground w-4">{i + 1}</span>
                        <ExerciseAutocomplete
                          value={ex.name || ""}
                          onChange={val => updateExercise(i, "name", val)}
                          category={exerciseCategory}
                          placeholder={exercisePlaceholder}
                        />
                        {exercises.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleRemoveExercise(i)}>
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      {/* Bodybuilding: sets / reps / weight */}
                      {isBodybuilding && (
                        <div className="space-y-2 pl-6">
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <Label className="font-mono text-[10px] uppercase text-muted-foreground">Sets</Label>
                              <Input type="number" value={ex.sets || ""} onChange={e => updateExercise(i, "sets", parseInt(e.target.value))} className="font-mono h-8 mt-1" />
                            </div>
                            <div>
                              <Label className="font-mono text-[10px] uppercase text-muted-foreground">
                                {ex.maxReps ? "Min Reps" : "Reps"}
                              </Label>
                              <Input type="number" value={ex.reps || ""} onChange={e => updateExercise(i, "reps", parseInt(e.target.value))} className="font-mono h-8 mt-1" />
                            </div>
                            <div>
                              <Label className="font-mono text-[10px] uppercase text-muted-foreground">Weight (kg)</Label>
                              <Input type="number" value={ex.weight || ""} onChange={e => updateExercise(i, "weight", parseFloat(e.target.value))} className="font-mono h-8 mt-1" />
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              id={`maxreps-edit-${i}`}
                              checked={!!ex.maxReps}
                              onChange={e => updateExercise(i, "maxReps", e.target.checked)}
                              className="accent-primary h-3.5 w-3.5"
                            />
                            <label htmlFor={`maxreps-edit-${i}`} className="font-mono text-[10px] uppercase text-muted-foreground cursor-pointer">
                              Max reps (last set)
                            </label>
                          </div>
                          <div className={`flex items-center gap-2 ${i === exercises.length - 1 ? "opacity-50" : ""}`}>
                            <input
                              type="checkbox"
                              id={`superset-edit-${i}`}
                              checked={!!ex.supersetWithNext}
                              disabled={i === exercises.length - 1}
                              onChange={e => updateSuperset(i, e.target.checked)}
                              className="accent-primary h-3.5 w-3.5"
                            />
                            <label htmlFor={`superset-edit-${i}`} className={`font-mono text-[10px] uppercase text-muted-foreground flex items-center gap-1 ${i === exercises.length - 1 ? "cursor-not-allowed" : "cursor-pointer"}`}>
                              <Link2 className="h-3 w-3" /> Superset with next{i === exercises.length - 1 ? " (add another exercise)" : ""}
                            </label>
                          </div>
                        </div>
                      )}

                      {/* Cardio: distance / duration / zone */}
                      {isCardio && (
                        <div className="grid grid-cols-3 gap-2 pl-6">
                          <div>
                            <Label className="font-mono text-[10px] uppercase text-muted-foreground">Distance</Label>
                            <Input value={ex.distance || ""} onChange={e => updateExercise(i, "distance", e.target.value)} className="font-mono h-8 mt-1" />
                          </div>
                          <div>
                            <Label className="font-mono text-[10px] uppercase text-muted-foreground">Duration (min)</Label>
                            <Input type="number" value={ex.duration || ""} onChange={e => updateExercise(i, "duration", parseInt(e.target.value))} className="font-mono h-8 mt-1" />
                          </div>
                          <div>
                            <Label className="font-mono text-[10px] uppercase text-muted-foreground">Zone</Label>
                            <Select value={ex.zone || "none"} onValueChange={val => updateExercise(i, "zone", val === "none" ? "" : val)}>
                              <SelectTrigger className="font-mono h-8 mt-1 text-xs">
                                <SelectValue placeholder="—" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none" className="font-mono text-xs">None</SelectItem>
                                {ZONES.map(z => <SelectItem key={z} value={z} className="font-mono text-xs">{z}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                };

                if (!group.isSuperset) return renderExercise(group.indices[0]);

                const setCounts = group.exercises.map(ex => ex.sets || 3);
                const mismatch = setCounts.some(count => count !== setCounts[0]);
                return (
                  <div key={`superset-edit-${group.indices[0]}`} className="rounded-md border border-primary/40 bg-primary/5 p-2 space-y-3">
                    <div className="flex items-center gap-2 px-1">
                      <Link2 className="h-3.5 w-3.5 text-primary" />
                      <span className="font-mono text-[10px] uppercase tracking-widest text-primary">{group.label}</span>
                      {mismatch && (
                        <span className="font-mono text-[10px] text-destructive ml-auto">All exercises need the same number of sets</span>
                      )}
                    </div>
                    {group.indices.map(renderExercise)}
                  </div>
                );
              })}
              <Button type="button" variant="outline" size="sm" onClick={handleAddExercise} className="font-mono uppercase text-xs gap-1 w-full">
                <Plus className="h-3 w-3" /> Add movement
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="flex justify-end gap-3">
          <Link href={`/workouts/${id}`}>
            <Button type="button" variant="outline" className="font-mono uppercase tracking-tight">Cancel</Button>
          </Link>
          <Button type="submit" disabled={updateWorkout.isPending} className="font-mono uppercase tracking-tight">
            {updateWorkout.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
