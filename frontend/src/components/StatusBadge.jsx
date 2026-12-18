export default function StatusBadge({ status }) {
  const s = String(status || 'draft').toLowerCase();
  let cls = 'badge-gray';

  if (['published', 'available', 'active', 'completed'].includes(s)) {
    cls = 'badge-green';
  } else if (['locked', 'scheduled'].includes(s)) {
    cls = 'badge-navy';
  } else if (['reviewed', 'generated', 'ongoing'].includes(s)) {
    cls = 'badge-blue';
  } else if (['draft', 'pending'].includes(s)) {
    cls = 'badge-amber';
  } else if (['cancelled', 'unavailable', 'inactive', 'conflict'].includes(s)) {
    cls = 'badge-red';
  }

  return <span className={`badge ${cls}`}>{s.replace('_', ' ')}</span>;
}
