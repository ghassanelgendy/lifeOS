import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format, parseISO } from 'date-fns';
import { AddButton, Button, ConfirmSheet, Input, Modal, SectionLoader } from '../ui';
import { Segmented } from '../ui/Segmented';
import { FormActions } from './FormActions';
import { useDeleteMeasurement, useMeasurements, useSaveMeasurement } from '../../hooks/useMeasurements';
import { latestChange, MEASURES, type BodyMeasurement, type MeasureKey } from '../../lib/measurements';
import { useUIStore } from '../../stores/useUIStore';
import { cn } from '../../lib/utils';

type Form = { date: string } & Record<MeasureKey, string>;

const formFor = (date: string, row?: BodyMeasurement) =>
  ({ date, ...Object.fromEntries(MEASURES.map((m) => [m.key, row?.[m.key] != null ? String(row[m.key]) : ''])) }) as Form;

/** Tape measurements: latest values, a trend per measure and the history. */
export function Measurements() {
  const { data: rows = [], isLoading, isError, refetch } = useMeasurements();
  const save = useSaveMeasurement();
  const remove = useDeleteMeasurement();
  const { privacyMode } = useUIStore();
  const [form, setForm] = useState<Form | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [shown, setShown] = useState<MeasureKey>('waist_cm');

  const open = (date = format(new Date(), 'yyyy-MM-dd')) => {
    save.reset();
    setForm(formFor(date, rows.find((r) => r.date === date)));
  };
  const empty = !!form && MEASURES.every((m) => !(Number(form[m.key]) > 0));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form || empty) return;
    const values = Object.fromEntries(MEASURES.map((m) => [m.key, Number(form[m.key]) > 0 ? Number(form[m.key]) : null]));
    save.mutate({ date: form.date, ...(values as Record<MeasureKey, number | null>) }, { onSuccess: () => setForm(null) });
  };

  const trend = rows
    .filter((r) => r[shown] != null)
    .map((r) => ({ date: format(parseISO(r.date), 'MMM d'), cm: Number(r[shown]) }))
    .reverse();

  return (
    <section className="rounded-xl border border-border bg-card p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Measurements</h2>
        <AddButton onClick={() => open()} label="Add measurements" />
      </div>

      {isLoading ? (
        <SectionLoader />
      ) : isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-danger">Your measurements did not load.</p>
          <Button variant="ghost" onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Measure every two weeks, in the morning before eating.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {MEASURES.map((m) => {
              const latest = latestChange(rows, m.key);
              return (
                <div key={m.key} className="rounded-xl border border-border p-3">
                  <p className="text-xs text-muted-foreground">{m.label}</p>
                  <p className={cn('text-2xl font-bold tabular-nums', privacyMode && 'blur-sm')}>
                    {latest ? latest.value : '-'} <span className="text-sm font-normal text-muted-foreground">cm</span>
                  </p>
                  {!!latest?.change && (
                    <p className={cn('text-xs text-muted-foreground tabular-nums', privacyMode && 'blur-sm')} dir="ltr">
                      {latest.change > 0 ? '+' : ''}{latest.change} cm
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <Segmented<MeasureKey>
            label="Measurement trend"
            value={shown}
            onChange={setShown}
            className="w-full flex [&>button]:flex-auto"
            options={MEASURES.map((m) => ({ value: m.key, label: m.label }))}
          />
          {trend.length > 1 && (
            <div className={cn('h-[200px] w-full', privacyMode && 'blur-sm')}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={12} />
                  <YAxis width="auto" domain={['dataMin - 1', 'dataMax + 1']} stroke="var(--color-muted-foreground)" fontSize={12} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: '8px', fontSize: '12px' }} />
                  <Line type="monotone" dataKey="cm" stroke="#3b82f6" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <ul className="divide-y divide-border">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center gap-2 py-2">
                <button type="button" onClick={() => open(row.date)} className="min-w-0 flex-1 text-start">
                  <p className="text-sm font-medium">{format(parseISO(row.date), 'MMM d, yyyy')}</p>
                  <p className={cn('text-[13px] text-muted-foreground tabular-nums', privacyMode && 'blur-sm')}>
                    {MEASURES.filter((m) => row[m.key] != null).map((m) => (
                      <span key={m.key} className="me-3"><span>{m.label}</span> {Number(row[m.key])}</span>
                    ))}
                  </p>
                </button>
                <button type="button" onClick={() => setDeleteId(row.id)} aria-label="Delete measurements"
                  className="size-11 flex items-center justify-center rounded-full text-destructive active:opacity-60">
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <Modal isOpen={!!form} onClose={() => setForm(null)} title="Body measurements">
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <Input label="Date" type="date" required value={form.date}
              onChange={(e) => setForm(formFor(e.target.value, rows.find((r) => r.date === e.target.value)))} />
            <div className="grid grid-cols-2 gap-4">
              {MEASURES.map((m) => (
                <div key={m.key} className="space-y-1">
                  <Input label={`${m.label} (cm)`} type="number" inputMode="decimal" step="0.1" min={1} max={300}
                    value={form[m.key]} onChange={(e) => setForm({ ...form, [m.key]: e.target.value })} />
                  <p className="text-xs text-muted-foreground">{m.hint}</p>
                </div>
              ))}
            </div>
            <FormActions pending={save.isPending || empty} failed={save.isError} onCancel={() => setForm(null)} />
          </form>
        )}
      </Modal>
      <ConfirmSheet
        isOpen={!!deleteId}
        title="Delete measurements"
        message="Delete this day's measurements?"
        confirmLabel="Delete"
        onCancel={() => setDeleteId(null)}
        onConfirm={() => {
          if (deleteId) remove.mutate(deleteId);
          setDeleteId(null);
        }}
        isLoading={remove.isPending}
      />
    </section>
  );
}
