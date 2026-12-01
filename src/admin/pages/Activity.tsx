// Activity log (read only): every create, update and delete, with who and when (FR-R4).
import { useAdmin } from '../db';
import type { ActivityEntry } from '../types';
import { Chip, DataTable, EmptyState, PageHeader, fmtDateTime, type Column } from '../ui';

export default function Activity() {
  const { db } = useAdmin();
  const who = (id: string) => db.users.find((u) => u.id === id)?.name ?? (id === 'system' ? 'System' : 'Removed admin');
  const entities = [...new Set(db.activity.map((a) => a.entity))].sort();
  const columns: Column<ActivityEntry>[] = [
    { key: 'at', label: 'When', render: (a) => <span className="small tabular">{fmtDateTime(a.at)}</span>, sort: (a) => a.at },
    { key: 'who', label: 'Who', render: (a) => who(a.userId), sort: (a) => who(a.userId) },
    { key: 'action', label: 'Action', render: (a) => <Chip tone={a.action === 'Deleted' ? 'action' : a.action === 'Created' ? 'success' : 'neutral'}>{a.action}</Chip>, sort: (a) => a.action },
    { key: 'entity', label: 'Record', render: (a) => a.entity, sort: (a) => a.entity, hideBelow: 'lg' },
    { key: 'summary', label: 'Details', render: (a) => a.summary, mobile: 'title' },
  ];
  return (
    <>
      <PageHeader title="Activity log" count={db.activity.length} sub="Who changed what, from the database: the newest 500 entries." />
      <DataTable
        rows={db.activity}
        columns={columns}
        rowId={(a) => a.id}
        noun={['entry', 'entries']}
        search={{ placeholder: 'Search the log', text: (a) => `${a.summary} ${a.entity} ${a.entityId} ${who(a.userId)}` }}
        filters={[
          { key: 'who', label: 'Who', options: db.users.map((u) => ({ value: u.id, label: u.name })), test: (a, v) => a.userId === v },
          { key: 'action', label: 'Action', options: ['Created', 'Updated', 'Deleted', 'Signed in', 'Signed out', 'Reset'].map((s) => ({ value: s, label: s })), test: (a, v) => a.action === v },
          { key: 'entity', label: 'Record', options: entities.map((e) => ({ value: e, label: e })), test: (a, v) => a.entity === v },
        ]}
        csv={(a) => ({ When: fmtDateTime(a.at), Who: who(a.userId), Action: a.action, Record: a.entity, ID: a.entityId, Details: a.summary })}
        defaultSort={{ key: 'at', dir: 'desc' }}
        empty={<EmptyState icon="list" title="Nothing logged yet" text="Every create, update and delete shows here." />}
      />
    </>
  );
}
