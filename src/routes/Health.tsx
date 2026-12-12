import { useState } from 'react';
import { TrendingUp, TrendingDown, Minus, Edit2, Trash2 } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { format } from 'date-fns';
import { cn } from '../lib/utils';
import {
  useInBodyScans,
  useHealthMetrics,
  useCreateInBodyScan,
  useUpdateInBodyScan,
  useDeleteInBodyScan
} from '../hooks/useHealthData';
import { Modal, Button, AddButton, Input, ConfirmSheet, SectionLoader } from '../components/ui';
import { useUIStore } from '../stores/useUIStore';
import { Measurements } from '../components/health/Measurements';
import type { InBodyScan, CreateInput } from '../types/schema';

/** InBody scans. `embedded` drops the page chrome when shown as a tab. */
export default function Health({ embedded = false }: { embedded?: boolean }) {
  const { data: scans = [], isLoading } = useInBodyScans();
  const { metrics } = useHealthMetrics();
  const createMutation = useCreateInBodyScan();
  const updateMutation = useUpdateInBodyScan();
  const deleteMutation = useDeleteInBodyScan();
  const { privacyMode } = useUIStore();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteScanId, setDeleteScanId] = useState<string | null>(null);
  const [editingScan, setEditingScan] = useState<InBodyScan | null>(null);
  const [formData, setFormData] = useState<Partial<CreateInput<InBodyScan>>>({
    date: new Date().toISOString().split('T')[0],
    weight: 0,
    skeletal_muscle_mass: 0,
    body_fat_percent: 0,
    visceral_fat_level: 0,
    bmr_kcal: 0,
  });

  // Prepare chart data
  const chartData = scans
    .slice()
    .reverse()
    .map((scan) => ({
      date: format(new Date(scan.date), 'MMM'),
      weight: scan.weight,
      muscle: scan.skeletal_muscle_mass,
      fat: scan.body_fat_percent,
    }));

  const handleOpenModal = (scan?: InBodyScan) => {
    if (scan) {
      setEditingScan(scan);
      setFormData({
        date: scan.date.split('T')[0],
        weight: scan.weight,
        skeletal_muscle_mass: scan.skeletal_muscle_mass,
        body_fat_percent: scan.body_fat_percent,
        visceral_fat_level: scan.visceral_fat_level,
        bmr_kcal: scan.bmr_kcal,
        note: scan.note,
      });
    } else {
      setEditingScan(null);
      setFormData({
        date: new Date().toISOString().split('T')[0],
        weight: 0,
        skeletal_muscle_mass: 0,
        body_fat_percent: 0,
        visceral_fat_level: 0,
        bmr_kcal: 0,
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (editingScan) {
      updateMutation.mutate({
        id: editingScan.id,
        data: formData,
      }, {
        onSuccess: () => setIsModalOpen(false),
      });
    } else {
      createMutation.mutate(formData as CreateInput<InBodyScan>, {
        onSuccess: () => setIsModalOpen(false),
      });
    }
  };

  const handleDelete = (id: string) => {
    setDeleteScanId(id);
  };

  const TrendIndicator = ({ value }: { value: number }) => {
    if (value > 0) return <TrendingUp size={16} className="text-green-500" />;
    if (value < 0) return <TrendingDown size={16} className="text-red-500" />;
    return <Minus size={16} className="text-muted-foreground" />;
  };

  if (isLoading) {
    return <SectionLoader />;
  }

  return (
    <div className={cn("space-y-6 w-full", !embedded && "max-w-7xl mx-auto px-3 sm:px-6 pb-28 sm:pb-12")}>
      {/* Header */}
      <div className="flex items-center justify-between">
        {embedded ? (
          <h2 className="text-lg font-semibold">InBody scans</h2>
        ) : (
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Health & Bio-Metrics</h1>
            <p className="text-muted-foreground">Track your body composition with InBody scans</p>
          </div>
        )}
        <AddButton onClick={() => handleOpenModal()} label="Add InBody scan" />
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        {[
          { label: 'Weight', value: `${metrics.weight.current}`, unit: 'kg', trend: metrics.weight.trend, cardClassName: '' },
          { label: 'Muscle Mass', value: `${metrics.smm.current}`, unit: 'kg', trend: metrics.smm.trend, positive: true, cardClassName: '' },
          { label: 'Body Fat', value: `${metrics.pbf.current}`, unit: '%', trend: metrics.pbf.trend, positive: false, cardClassName: '' },
          { label: 'Visceral Fat', value: `${metrics.visceral.current}`, unit: 'lvl', trend: metrics.visceral.trend, positive: false, cardClassName: '' },
          { label: 'BMR', value: `${metrics.bmr.current}`, unit: 'kcal', trend: metrics.bmr.trend, positive: true, cardClassName: 'col-span-2' },
        ].map((metric) => (
          <div key={metric.label} className={cn("rounded-xl border border-border bg-card p-4", metric.cardClassName)}>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">{metric.label}</p>
            <div className="flex items-end gap-1 mt-1">
              <span className={cn("text-2xl font-bold tabular-nums", privacyMode && "blur-sm")}>
                {metric.value}
              </span>
              <span className="text-sm text-muted-foreground mb-0.5">{metric.unit}</span>
            </div>
            {metric.trend !== 0 && (
              <div className="flex items-center gap-1 mt-2 text-xs">
                <TrendIndicator value={metric.positive ? metric.trend : -metric.trend} />
                <span className={cn(
                  metric.trend > 0
                    ? (metric.positive ? "text-green-500" : "text-red-500")
                    : (metric.positive ? "text-red-500" : "text-green-500")
                )}>
                  {metric.trend > 0 ? '+' : ''}{metric.trend}%
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="rounded-xl border border-border bg-card p-4 md:p-6">
        <h2 className="text-lg font-semibold mb-4">Weight vs Muscle Mass Trend</h2>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 0, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={12} />
              <YAxis width="auto" yAxisId="left" stroke="var(--color-muted-foreground)" fontSize={12} />
              <YAxis width="auto" yAxisId="right" orientation="right" stroke="var(--color-muted-foreground)" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--color-card)',
                  border: '1px solid var(--color-border)',
                  borderRadius: '8px',
                  fontSize: '12px'
                }}
                itemStyle={{ color: 'var(--color-foreground)' }}
                labelStyle={{ color: 'var(--color-muted-foreground)' }}
              />
              <Legend />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="weight"
                name="Weight (kg)"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: '#3b82f6', strokeWidth: 2 }}
              />
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="muscle"
                name="Muscle Mass (kg)"
                stroke="#22c55e"
                strokeWidth={2}
                dot={{ fill: '#22c55e', strokeWidth: 2 }}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="fat"
                name="Body Fat (%)"
                stroke="#ef4444"
                strokeWidth={2}
                dot={{ fill: '#ef4444', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="p-4 border-b border-border">
          <h2 className="text-lg font-semibold">Scan History</h2>
        </div>
        <ul className="sm:hidden divide-y divide-border">
          {scans.map((scan) => (
            <li key={scan.id} className="flex items-center gap-2 ps-4 pe-1 py-3">
              <button
                type="button"
                onClick={() => handleOpenModal(scan)}
                className="min-w-0 flex-1 text-start"
              >
                <p className="text-[17px] font-medium">{format(new Date(scan.date), 'MMM d, yyyy')}</p>
                <p className={cn("text-[13px] text-muted-foreground tabular-nums", privacyMode && "blur-sm")}>
                  {scan.weight} kg · SMM {scan.skeletal_muscle_mass} kg · PBF {scan.body_fat_percent}%
                </p>
                <p className={cn("text-[13px] text-muted-foreground tabular-nums", privacyMode && "blur-sm")}>
                  Visceral {scan.visceral_fat_level} · BMR {scan.bmr_kcal}
                </p>
              </button>
              <button
                onClick={() => handleDelete(scan.id)}
                aria-label="Delete scan"
                className="size-11 flex items-center justify-center rounded-full text-destructive active:opacity-60"
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-muted-foreground text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-start font-medium">Date</th>
                <th className="px-4 py-3 text-end font-medium">Weight</th>
                <th className="px-4 py-3 text-end font-medium">SMM</th>
                <th className="px-4 py-3 text-end font-medium">PBF</th>
                <th className="px-4 py-3 text-end font-medium">Visceral</th>
                <th className="px-4 py-3 text-end font-medium">BMR</th>
                <th className="px-4 py-3 text-end font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {scans.map((scan, index) => {
                const prevScan = scans[index + 1];
                return (
                  <tr key={scan.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-4 py-3 font-medium">
                      {format(new Date(scan.date), 'MMM d, yyyy')}
                    </td>
                    <td className={cn("px-4 py-3 text-end tabular-nums", privacyMode && "blur-sm")}>
                      {scan.weight} kg
                      {prevScan && (
                        <DiffBadge current={scan.weight} previous={prevScan.weight} />
                      )}
                    </td>
                    <td className={cn("px-4 py-3 text-end tabular-nums", privacyMode && "blur-sm")}>
                      {scan.skeletal_muscle_mass} kg
                      {prevScan && (
                        <DiffBadge current={scan.skeletal_muscle_mass} previous={prevScan.skeletal_muscle_mass} positive />
                      )}
                    </td>
                    <td className={cn("px-4 py-3 text-end tabular-nums", privacyMode && "blur-sm",
                      scan.body_fat_percent < 15 ? "text-green-500" :
                        scan.body_fat_percent > 25 ? "text-red-500" : "text-amber-500"
                    )}>
                      {scan.body_fat_percent}%
                      {prevScan && (
                        <DiffBadge current={scan.body_fat_percent} previous={prevScan.body_fat_percent} positive={false} />
                      )}
                    </td>
                    <td className={cn("px-4 py-3 text-end tabular-nums", privacyMode && "blur-sm")}>
                      {scan.visceral_fat_level}
                    </td>
                    <td className={cn("px-4 py-3 text-end tabular-nums", privacyMode && "blur-sm")}>
                      {scan.bmr_kcal}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => handleOpenModal(scan)}
                          aria-label="Edit scan"
                          className="p-1.5 rounded hover:bg-secondary transition-colors"
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(scan.id)}
                          aria-label="Delete scan"
                          className="p-1.5 rounded hover:bg-destructive/20 text-destructive transition-colors"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Measurements />

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingScan ? 'Edit InBody Scan' : 'Add InBody Scan'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Date"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            required
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Weight (kg)"
              type="number"
              step="0.1"
              min={0}
              value={formData.weight === 0 ? '' : formData.weight}
              onChange={(e) => setFormData({ ...formData, weight: e.target.value === '' ? 0 : parseFloat(e.target.value) || 0 })}
              required
            />
            <Input
              label="Muscle Mass (kg)"
              type="number"
              step="0.1"
              min={0}
              value={formData.skeletal_muscle_mass === 0 ? '' : formData.skeletal_muscle_mass}
              onChange={(e) => setFormData({ ...formData, skeletal_muscle_mass: e.target.value === '' ? 0 : parseFloat(e.target.value) || 0 })}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Body Fat (%)"
              type="number"
              step="0.1"
              min={0}
              value={formData.body_fat_percent === 0 ? '' : formData.body_fat_percent}
              onChange={(e) => setFormData({ ...formData, body_fat_percent: e.target.value === '' ? 0 : parseFloat(e.target.value) || 0 })}
              required
            />
            <Input
              label="Visceral Fat Level"
              type="number"
              min={0}
              value={formData.visceral_fat_level === 0 ? '' : formData.visceral_fat_level}
              onChange={(e) => setFormData({ ...formData, visceral_fat_level: e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0 })}
              required
            />
          </div>
          <Input
            label="BMR (kcal)"
            type="number"
            min={0}
            value={formData.bmr_kcal === 0 ? '' : formData.bmr_kcal}
            onChange={(e) => setFormData({ ...formData, bmr_kcal: e.target.value === '' ? 0 : parseInt(e.target.value, 10) || 0 })}
            required
          />
          <Input
            label="Notes (optional)"
            value={formData.note || ''}
            onChange={(e) => setFormData({ ...formData, note: e.target.value })}
            placeholder="Any additional notes..."
          />
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {editingScan ? 'Update' : 'Add'} Scan
            </Button>
          </div>
        </form>
      </Modal>
      <ConfirmSheet
        isOpen={!!deleteScanId}
        title="Delete Scan"
        message="Are you sure you want to delete this scan?"
        confirmLabel="Delete"
        onCancel={() => setDeleteScanId(null)}
        onConfirm={() => {
          if (!deleteScanId) return;
          deleteMutation.mutate(deleteScanId);
          setDeleteScanId(null);
        }}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}

// Helper component for diff badges
function DiffBadge({ current, previous, positive = true }: { current: number; previous: number; positive?: boolean }) {
  const diff = Math.round((current - previous) * 10) / 10;
  if (diff === 0) return null;

  const isGood = positive ? diff > 0 : diff < 0;

  return (
    <span className={cn(
      "ms-1 text-[10px] px-1 py-0.5 rounded",
      isGood ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
    )}>
      {diff > 0 ? '+' : ''}{diff}
    </span>
  );
}
