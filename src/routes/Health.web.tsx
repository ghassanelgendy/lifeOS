import { useState } from 'react';
import { PageHeader, SectionLoader } from '../components/ui';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Segmented } from '../components/ui/Segmented';
import { TodayView } from '../components/health/TodayView';
import { PlanView } from '../components/health/PlanView';
import { ExercisePlan } from '../components/health/ExercisePlan';
import { FoodLibrary } from '../components/health/FoodLibrary';
import { GroceryView } from '../components/health/GroceryView';
import { useSavePlan, useTrainingPlan } from '../hooks/useBioPlan';
import Scans from './Health';

type Tab = 'today' | 'plan' | 'grocery' | 'scans';

export default function Health() {
  const [tab, setTab] = useState<Tab>('today');
  const { data: plan, isLoading, isError, refetch } = useTrainingPlan();
  const create = useSavePlan();

  return (
    <div className="space-y-6 w-full max-w-7xl mx-auto px-3 sm:px-6 pb-28 sm:pb-12">
      <PageHeader
        title="Bio-Metrics"
        subtitle="Training, fasting and meals for each day"
        actions={
          <Segmented<Tab>
            label="Bio-Metrics section"
            value={tab}
            onChange={setTab}
            className="w-full sm:w-auto flex sm:inline-flex [&>button]:flex-auto"
            options={[{ value: 'today', label: 'Today' }, { value: 'plan', label: 'Plan' }, { value: 'grocery', label: 'Grocery' }, { value: 'scans', label: 'Scans' }]}
          />
        }
      />
      {tab === 'scans' ? (
        <Scans embedded />
      ) : isLoading ? (
        <SectionLoader />
      ) : isError ? (
        <Card>
          <EmptyState title="Your plan did not load" description="Check your connection, then try again."
            action={<Button onClick={() => void refetch()}>Try again</Button>} />
        </Card>
      ) : !plan ? (
        <Card>
          <EmptyState title="No plan yet" description="Create one, then set your training week, fasting days and meals."
            action={<Button disabled={create.isPending} onClick={() => create.mutate({}, { onSuccess: () => setTab('plan') })}>Create plan</Button>} />
          {create.isError && <p role="alert" className="pb-4 text-center text-label text-danger">The plan was not created. Try again.</p>}
        </Card>
      ) : tab === 'today' ? (
        <TodayView plan={plan} />
      ) : tab === 'grocery' ? (
        <GroceryView plan={plan} />
      ) : (
        <div className="space-y-6">
          <PlanView plan={plan} />
          <ExercisePlan plan={plan} />
          <FoodLibrary />
        </div>
      )}
    </div>
  );
}
