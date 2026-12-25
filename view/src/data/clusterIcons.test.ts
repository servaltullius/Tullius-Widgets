import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { EFFECT_CATEGORIES, EQUIPPED_ITEM_KINDS } from '../types/stats';
import { CLUSTER_ICON_CREDITS, getClusterIcon } from './clusterIcons';
import { standardStatIconMap } from './standardStatIcons';

// Potion kinds only have a type and a private runtime map. Read that map without
// changing the existing compact component's exports.
function getPotionIconNames(): string[] {
  const component = ts.createSourceFile(
    'CompactWidgets.tsx',
    readFileSync(new URL('../components/compact/CompactWidgets.tsx', import.meta.url), 'utf8'),
    ts.ScriptTarget.Latest,
  );
  const potionColors = component.statements
    .filter(ts.isVariableStatement)
    .flatMap(statement => [...statement.declarationList.declarations])
    .find(({ name }) => ts.isIdentifier(name) && name.text === 'POTION_COLORS');

  if (!potionColors?.initializer || !ts.isObjectLiteralExpression(potionColors.initializer)) {
    throw new Error('Expected the compact potion colors to define the supported potion kinds.');
  }

  return potionColors.initializer.properties.map(({ name }) => {
    if (!name || !(ts.isIdentifier(name) || ts.isStringLiteral(name))) {
      throw new Error('Expected a named potion kind in POTION_COLORS.');
    }
    return `potion-${name.text}`;
  });
}

const svgFiles = import.meta.glob<string>('../assets/cluster-icons/*.svg', {
  eager: true,
  import: 'default',
  query: '?raw',
});

describe('cluster icons', () => {
  it('covers the standard stats, equipment, shout, potions and effect categories', () => {
    const requiredNames = new Set([
      ...Object.keys(standardStatIconMap),
      ...EQUIPPED_ITEM_KINDS,
      ...getPotionIconNames(),
      ...EFFECT_CATEGORIES,
      'effect-fire',
      'effect-wound',
      'effect-tired',
    ]);
    const creditedNames = CLUSTER_ICON_CREDITS.map(credit => credit.name);

    expect(new Set(creditedNames).size).toBe(creditedNames.length);
    for (const name of requiredNames) {
      expect(getClusterIcon(name), name).toContain('fill="currentColor"');
      expect(creditedNames).toContain(name);
    }
  });

  it('uses different silhouettes for related indicators', () => {
    const distinctGroups = [
      ['fire', 'effect-fire'],
      ['health', 'effect-wound'],
      ['stamina', 'effect-tired'],
      ['armor', 'damageReduce', 'shield'],
      ['rightHand', 'leftHand', 'rightHandEquipped', 'leftHandEquipped', 'unarmed', 'empty'],
      getPotionIconNames(),
    ];
    for (const names of distinctGroups) {
      expect(new Set(names.map(getClusterIcon)).size, names.join(', ')).toBe(names.length);
    }
  });

  it('returns undefined for unknown names', () => {
    expect(getClusterIcon('unknown-icon')).toBeUndefined();
    expect(getClusterIcon('constructor')).toBeUndefined();
  });

  it('credits every asset in both the code and the shipped document', () => {
    const document = readFileSync(new URL('../../public/CREDITS-icons.md', import.meta.url), 'utf8');
    const rows = document.split('\n').filter(line => line.startsWith('| `'));
    const creditedFiles = new Set(CLUSTER_ICON_CREDITS.map(credit => credit.file));
    const assetFiles = new Set(Object.keys(svgFiles).map(path => path.slice(path.lastIndexOf('/') + 1)));

    expect(creditedFiles).toEqual(assetFiles);
    expect(rows).toHaveLength(assetFiles.size);
    for (const { name, file, sourceName, author, sourceUrl, license, modified } of CLUSTER_ICON_CREDITS) {
      expect(getClusterIcon(name)).toBe(svgFiles[`../assets/cluster-icons/${file}`]);
      expect(['CC BY 3.0', 'CC0']).toContain(license);
      const details = `| \`${file}\` | [${sourceName}](${sourceUrl}) | ${author} | ${license} | Yes (${modified}) |`;
      const row = rows.find(line => line.includes(details));
      expect(row?.split(' | ')[0], file).toContain(`\`${name}\``);
    }
  });
});
