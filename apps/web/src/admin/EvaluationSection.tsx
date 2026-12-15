import type { ApiClient } from '@map/api-client';
import { useG1Evaluation } from '@map/api-client';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@map/ui';
import { Activity, ShieldCheck } from 'lucide-react';

function percent(value: number): string {
  return `${(value * 100).toFixed(1)} %`;
}

export function EvaluationSection({ client }: { client: ApiClient }) {
  const report = useG1Evaluation(client);
  if (report.isLoading) {
    return <p className="text-sm text-muted-foreground">Lade G1-Evaluationsreport …</p>;
  }
  if (report.error !== null || report.data === undefined) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Evaluationsreport nicht verfügbar</AlertTitle>
        <AlertDescription>
          {report.error instanceof Error ? report.error.message : 'Unbekannter Fehler'}
        </AlertDescription>
      </Alert>
    );
  }
  const data = report.data;
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="size-5 text-primary" />
            <CardTitle>G1-Evaluationsreport</CardTitle>
            <Badge variant={data.gate.passed ? 'success' : 'destructive'}>
              {data.gate.passed ? 'Gate BESTANDEN' : 'Gate FEHLGESCHLAGEN'}
            </Badge>
          </div>
          <CardDescription>
            Suite: {data.suite} · Target: {data.target} · Dataset: {data.datasetVersion} · Judge:{' '}
            {data.judge.name}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Recall@k', percent(data.metrics.recallAtK)],
              ['Faithfulness', percent(data.metrics.faithfulness)],
              ['Citation Precision', percent(data.metrics.citationPrecision)],
              ['Citation Presence', percent(data.metrics.citationPresenceRate)],
              ['Abstention', percent(data.metrics.abstentionAccuracy)],
              ['ACL-Leaks', String(data.metrics.aclLeakExamples)],
              ['p95-Latenz', `${data.metrics.p95LatencyMs.toFixed(2)} ms`],
              [
                'Beispiele',
                `${data.metrics.totalExamples} (${data.metrics.answerableExamples} beantwortbar)`,
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-border p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-lg font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{data.judge.description}</p>
          {!data.gate.passed && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-destructive">
              {data.gate.failures.map((failure) => (
                <li key={failure}>{failure}</li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-primary" />
            Modellkandidaten & Abnahmehinweis
          </CardTitle>
          <CardDescription>
            Aktive Dev-Routen und geplante souveräne Kandidaten; reale Modellmessung auf
            Referenzhardware bleibt Teil der H5.5-Abnahme.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.modelCandidates.map((candidate) => (
            <div key={candidate.role} className="rounded-lg border border-border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{candidate.role}</Badge>
                <span className="font-medium">Aktiv: {candidate.active}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Kandidaten: {candidate.candidates.join(', ')} · {candidate.status}
              </p>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Abgeschlossen: {new Date(data.generatedAt).toLocaleString('de-DE')}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
