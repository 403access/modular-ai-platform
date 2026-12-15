import type { QueryResponse } from '@map/api';
import type { ApiClient } from '@map/api-client';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@map/ui';
import { useMutation } from '@tanstack/react-query';
import { MessageSquareQuote, Search, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { INPUT_CLASS } from './common';

export function PlaygroundSection({
  client,
  workspaceId,
}: {
  client: ApiClient;
  workspaceId: string | null;
}) {
  const [query, setQuery] = useState('Welche Haftung ist im Rahmenvertrag begrenzt?');
  const [answerMode, setAnswerMode] = useState<'cited' | 'strict' | 'extractive'>('cited');
  const [response, setResponse] = useState<QueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<string | null>(null);

  const queryMutation = useMutation({
    mutationFn: () => client.submitQuery({ query, answer_mode: answerMode }),
    onSuccess: (result) => {
      setError(null);
      setFeedbackState(null);
      setResponse(result);
    },
    onError: (mutationError) => {
      setResponse(null);
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError));
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: async (input: { queryId: string; rating: 'up' | 'down' }) =>
      client.submitFeedback(input.queryId, { rating: input.rating }),
    onSuccess: () => setFeedbackState('Feedback gespeichert'),
    onError: (mutationError) =>
      setFeedbackState(
        mutationError instanceof Error ? mutationError.message : String(mutationError),
      ),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="size-5 text-primary" />
            Query-Playground
          </CardTitle>
          <CardDescription>
            Frage an die Hybrid-Query-API mit Service-Token (Tenant-Bindung über Token-`tid`).
            Antwort und Zitate erscheinen inklusive Quellensprung und Feedback.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="playground-query" className="text-sm font-medium">
              Frage
            </label>
            <textarea
              id="playground-query"
              aria-label="Frage"
              className={`${INPUT_CLASS} min-h-20`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <label htmlFor="playground-mode" className="text-xs font-medium">
                Antwortmodus
              </label>
              <select
                id="playground-mode"
                aria-label="Antwortmodus"
                className={INPUT_CLASS}
                value={answerMode}
                onChange={(event) =>
                  setAnswerMode(event.target.value as 'cited' | 'strict' | 'extractive')
                }
              >
                <option value="cited">cited (LLM + Zitierpflicht)</option>
                <option value="strict">strict</option>
                <option value="extractive">extractive (deterministisch)</option>
              </select>
            </div>
            <Button onClick={() => queryMutation.mutate()} disabled={queryMutation.isPending}>
              <Search className="size-4" />
              {queryMutation.isPending ? 'Suche …' : 'Frage stellen'}
            </Button>
            {workspaceId !== null && (
              <span className="pb-2 text-xs text-muted-foreground">
                Workspace-Kontext: <code>{workspaceId.slice(0, 8)}…</code>
              </span>
            )}
          </div>
          {error !== null && (
            <Alert variant="destructive">
              <AlertTitle>Query fehlgeschlagen</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {response !== null && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <MessageSquareQuote className="size-5 text-primary" />
              <CardTitle>Antwort</CardTitle>
              <Badge
                variant={
                  response.status === 'answered'
                    ? 'success'
                    : response.status === 'insufficient_evidence'
                      ? 'warning'
                      : 'destructive'
                }
              >
                {response.status}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">{response.id}</span>
            </div>
            <CardDescription>
              Modellroute: {response.usage.model_route} · Prompt-Tokens:{' '}
              {response.usage.prompt_tokens} · Completion-Tokens: {response.usage.completion_tokens}{' '}
              · Embedding-Tokens: {response.usage.embedding_tokens} · Cache:{' '}
              {response.usage.cache_hits.query_embedding ? 'Embedding-Treffer' : 'Embedding-Miss'} /{' '}
              {response.usage.cache_hits.rerank ? 'Rerank-Treffer' : 'Rerank-Miss'}
              {response.status_detail !== null ? ` · Detail: ${response.status_detail}` : ''}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{response.answer}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => feedbackMutation.mutate({ queryId: response.id, rating: 'up' })}
                disabled={feedbackMutation.isPending}
              >
                <ThumbsUp className="size-4" />
                Hilfreich
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => feedbackMutation.mutate({ queryId: response.id, rating: 'down' })}
                disabled={feedbackMutation.isPending}
              >
                <ThumbsDown className="size-4" />
                Nicht hilfreich
              </Button>
              {feedbackState !== null && (
                <span className="text-xs text-muted-foreground">{feedbackState}</span>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium">Quellen ({response.citations.length})</p>
              {response.citations.map((citation) => (
                <div
                  key={citation.chunk_id}
                  className="space-y-1 rounded-lg border border-border p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">[{citation.index}]</Badge>
                    <span className="font-medium">{citation.title}</span>
                    <span className="text-xs text-muted-foreground">
                      {citation.source_type} · Seite {citation.page_from ?? '–'}
                      {citation.section_path !== null ? ` · ${citation.section_path}` : ''} · Score{' '}
                      {citation.score.toFixed(3)}
                    </span>
                  </div>
                  {citation.uri !== null && (
                    <a
                      href={citation.uri}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-primary underline"
                    >
                      Quelle öffnen
                    </a>
                  )}
                  <p className="font-mono text-[10px] text-muted-foreground">
                    Chunk {citation.chunk_id} · Dokument {citation.document_id}
                  </p>
                </div>
              ))}
              {response.citations.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  Keine Zitate (Verweigerung ohne Evidenz).
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
