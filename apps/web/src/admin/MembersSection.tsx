import type { MemberRoleContract, WorkspaceMemberContract } from '@map/api';
import { type ApiClient, queryKeys, useMembers } from '@map/api-client';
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
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatDateTime, INPUT_CLASS } from './common';

const ROLES: MemberRoleContract[] = ['admin', 'builder', 'auditor', 'query'];

export function MembersSection({
  client,
  workspaceId,
}: {
  client: ApiClient;
  workspaceId: string | null;
}) {
  const queryClient = useQueryClient();
  const members = useMembers(workspaceId, client);
  const [principal, setPrincipal] = useState('user:alice');
  const [role, setRole] = useState<MemberRoleContract>('query');
  const [error, setError] = useState<string | null>(null);
  const memberList: WorkspaceMemberContract[] = useMemo(
    () => members.data?.items ?? [],
    [members.data],
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.members(workspaceId ?? 'none') });
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      return client.createMember(workspaceId, { principal, role });
    },
    onSuccess: async () => {
      setError(null);
      await refresh();
    },
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError)),
  });

  const deleteMutation = useMutation({
    mutationFn: async (memberId: string) => {
      if (workspaceId === null) throw new Error('Kein Workspace ausgewählt.');
      await client.deleteMember(workspaceId, memberId);
      return memberId;
    },
    onSuccess: refresh,
    onError: (mutationError) =>
      setError(mutationError instanceof Error ? mutationError.message : String(mutationError)),
  });

  if (workspaceId === null) {
    return (
      <Alert>
        <AlertTitle>Kein Workspace ausgewählt</AlertTitle>
        <AlertDescription>Bitte oben einen Workspace auswählen.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-5 text-primary" />
            Benutzer & Rollen (Basisverwaltung)
          </CardTitle>
          <CardDescription>
            Persistierte Workspace-Mitgliedschaften als Grundlage für die spätere OIDC-/Rollen-
            Zuordnung. Die Query-API prüft weiterhin Token-Claims (fail-closed).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 space-y-1">
              <label htmlFor="member-principal" className="text-xs font-medium">
                Principal (z. B. user:alice, group:legal)
              </label>
              <input
                id="member-principal"
                aria-label="Principal"
                className={INPUT_CLASS}
                value={principal}
                onChange={(event) => setPrincipal(event.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="member-role" className="text-xs font-medium">
                Rolle
              </label>
              <select
                id="member-role"
                aria-label="Rolle"
                className={INPUT_CLASS}
                value={role}
                onChange={(event) => setRole(event.target.value as MemberRoleContract)}
              >
                {ROLES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
              <Plus className="size-4" />
              Mitglied hinzufügen
            </Button>
          </div>
          {error !== null && (
            <Alert variant="destructive">
              <AlertTitle>Mitglieder-Aktion fehlgeschlagen</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            {memberList.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm"
              >
                <div>
                  <p className="font-medium">{member.principal}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateTime(member.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{member.role}</Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${member.principal} entfernen`}
                    onClick={() => deleteMutation.mutate(member.id)}
                  >
                    <Trash2 className="size-4" />
                    Entfernen
                  </Button>
                </div>
              </div>
            ))}
            {!members.isLoading && memberList.length === 0 && (
              <p className="text-sm text-muted-foreground">Noch keine Mitglieder eingetragen.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
