import type { AlgebraGoal } from '../../../shared/research-algebra.mjs';

/**
 * Recognise a small, explicit vocabulary only after Run selection. The user
 * confirms the interpretation. Arbitrary prose stays a question, never an axiom.
 */
export function selectedGoal(text:string):AlgebraGoal|undefined {
  if(!text||text.length>240)return;
  const words=text.normalize('NFKC').trim().replace(/[?。.！!]+$/u,'').toLowerCase();
  const line=words.replace(/\s+/gu,'');
  if(/^(?:是否)?(?:存在|有)(?:一|同一|一个|某一)列(?:能|可以|可|能够)?(?:区分|分开)(?:所有|全部)行(?:吗)?$/u.test(line) ||
      /^(?:can (?:one|a single) column distinguish all rows|(?:one|a single) column distinguishes all rows)$/u.test(words) ||
      /^(?:∃x[,.:]*)∀g,h[,.:]*(?:g≠h[⇒→])g[⋆*·]x≠h[⋆*·]x$/u.test(line))return 'one-column';
  if(/^(?:是否)?(?:每两行|每一对(?:不同的?)?行|任意两(?:个不同的?)?行)(?:都|均)?(?:存在|有)(?:一|某一|一个)列(?:可|能|可以|能够)?(?:区分|分开)(?:它们|这两行|二者)?(?:吗)?$/u.test(line) ||
      /^(?:every pair of (?:distinct )?rows (?:has a distinguishing column|can be distinguished by a column)|can each pair of rows be distinguished)$/u.test(words) ||
      /^∀g,h[,.:]*(?:g≠h[⇒→])∃x[,.:]*g[⋆*·]x≠h[⋆*·]x$/u.test(line))return 'separate';
  if(/^(?:合并相同行后[,]?乘法(?:是否良定义|良定义吗)|相同行能否取商)$/u.test(line) ||
      /^does multiplication descend modulo equal rows$/u.test(words))return 'quotient';
  if(/^(?:各?行(?:互异|两两不同)时[,]?(?:是否总有|是否有|总有|有)?)s(?:≤|<=)2(?:吗)?$/u.test(line) ||
      /^is s (?:≤|<=) 2 for every table with distinct rows$/u.test(words))return 'bound';
}

export const algebraTargets:Record<AlgebraGoal,string>={
  'one-column':'∃x ∀g,h (g ≠ h ⇒ g ⋆ x ≠ h ⋆ x)',
  separate:'∀g,h (g ≠ h ⇒ ∃x (g ⋆ x ≠ h ⋆ x))',
  injective:'∀g,h (L_g = L_h ⇒ g = h)',
  quotient:'a ∼ b ⇔ L_a = L_b,   [a] ⋆ [b] = [a ⋆ b]',
  bound:'g ↦ L_g injective ⇒ s ≤ 2',
};
