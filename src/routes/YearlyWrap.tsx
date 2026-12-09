import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { YearlyWrap as YearlyWrapView } from '../components/analytics/YearlyWrap';
import { useBackLayer } from '../lib/backStack';
import { getDefaultWrapYear, getYearlyWrapKey } from '../lib/wrapHelpers';
import { useUIStore } from '../stores/useUIStore';

export default function YearlyWrapRoute() {
  const { year: yearParam } = useParams();
  const navigate = useNavigate();
  const setLastViewedYearlyWrap = useUIStore((s) => s.setLastViewedYearlyWrap);

  const parsed = yearParam ? Number(yearParam) : NaN;
  const year = Number.isInteger(parsed) && parsed >= 2020 && parsed <= 2100
    ? parsed
    : getDefaultWrapYear();

  const handleClose = () => {
    navigate('/analytics');
  };

  useBackLayer(true, handleClose);

  useEffect(() => {
    setLastViewedYearlyWrap(getYearlyWrapKey(year));
  }, [year, setLastViewedYearlyWrap]);

  return (
    <YearlyWrapView
      year={year}
      onYearChange={(nextYear) => navigate(`/yearly-wrap/${nextYear}`, { replace: true })}
      onClose={handleClose}
    />
  );
}
