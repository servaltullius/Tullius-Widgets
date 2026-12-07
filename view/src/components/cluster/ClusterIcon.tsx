import { useContext } from 'react';
import { getClusterIcon } from '../../data/clusterIcons';
import { resolveStatIconFile } from '../../data/dororongMiniIcons';
import { getIconPackUrl } from '../../data/iconPacks';
import { CompactIconThemeContext, getCompactSlotArt } from '../compact/compactIconTheme';

interface Props { name: string; size: number; hand?: 'left' | 'right'; packName?: string; defaultArt?: boolean; color?: string }
export function ClusterIcon({ name, size, hand, packName = name, defaultArt, color }: Props) {
  const source = useContext(CompactIconThemeContext);
  const art = hand ? getCompactSlotArt(source, name, hand)
    : source.pack && getIconPackUrl(source.pack, resolveStatIconFile(packName));
  if (art && !defaultArt) return <img className="cluster-icon" data-icon={name} src={art} width={size} height={size} alt="" />;
  return <span aria-hidden="true" className="cluster-icon" data-icon={name} style={{ width: size, height: size, color }}
    dangerouslySetInnerHTML={{ __html: getClusterIcon(name) ?? '' }} />;
}
