import type { LastingCondition } from '../../utils/clusterPresentation';
import { ClusterIcon } from './ClusterIcon';

export function ConditionIcon({ kind, size }: { kind: LastingCondition['kind']; size: number }) {
  if (kind === 'disease') return <ClusterIcon name="disease" size={size} />;
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M2 6C8 3.6 16 3.6 22 6L20.4 10H18.6L16.4 19L13.6 10H10.4L7.6 19L5.4 10H3.6Z" />
  </svg>;
}
