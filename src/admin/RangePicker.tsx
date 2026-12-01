// FR-D1: one date range for every widget on the page, kept in the URL.
import { Form, ToggleButton, ToggleButtonGroup } from 'react-bootstrap';
import { rangeFor, type RangeId } from './stats';
import { rm, useListParams } from './ui';

const OPTIONS: [RangeId, string][] = [['today', 'Today'], ['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['custom', 'Custom']];

export function useRange() {
  const { get } = useListParams();
  const id = (get('range', '30') as RangeId) || '30';
  return { id, range: rangeFor(id, get('from'), get('to')) };
}

export function RangePicker() {
  const { get, set } = useListParams();
  const { id } = useRange();
  return (
    <div className="adm-range">
      <ToggleButtonGroup type="radio" name="range" value={id} onChange={(v: RangeId) => set({ range: v })} aria-label="Date range" className="flex-wrap">
        {OPTIONS.map(([v, l]) => (
          <ToggleButton key={v} id={`range-${v}`} value={v} variant="outline-dark" size="sm">{l}</ToggleButton>
        ))}
      </ToggleButtonGroup>
      {id === 'custom' && (
        <div className="d-flex gap-2 align-items-center">
          <Form.Control type="date" size="sm" aria-label="From" value={get('from')} onChange={(e) => set({ from: e.target.value })} />
          <span className="small text-muted-2">to</span>
          <Form.Control type="date" size="sm" aria-label="To" value={get('to')} onChange={(e) => set({ to: e.target.value })} />
        </div>
      )}
    </div>
  );
}

/** "Show the numbers": the table alternative under each chart. */
export function ChartTable({ rows, head, money = true }: { rows: { name: string; value: number }[]; head: [string, string]; money?: boolean }) {
  return (
    <details className="adm-chart-table">
      <summary className="small">Show the numbers</summary>
      <div className="table-responsive mt-2" style={{ maxHeight: 240 }}>
        <table className="table table-sm mb-0">
          <thead><tr><th scope="col">{head[0]}</th><th scope="col" className="text-end">{head[1]}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}><th scope="row" className="fw-normal">{r.name}</th><td className="text-end tabular">{money ? rm(r.value) : r.value.toLocaleString('en-MY')}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
