import type { DynamicForm } from '../types/forms';

export const slugify = (val: string): string =>
  val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

export const formatQrNumber = (num?: number | null): string => {
  if (typeof num !== 'number' || Number.isNaN(num)) return '';
  return `#${String(num).padStart(3, '0')}`;
};

export const suggestNextQrRange = (
  forms: DynamicForm[],
  excludeFormId?: string,
  blockSize = 100
): { numeroMin: number; numeroMax: number } => {
  let maxEnd = 0;
  for (const f of forms) {
    if (excludeFormId && f._id === excludeFormId) continue;
    if (f.qrConfig?.rangoHabilitado && typeof f.qrConfig.numeroMax === 'number') {
      if (f.qrConfig.numeroMax > maxEnd) {
        maxEnd = f.qrConfig.numeroMax;
      }
    }
  }
  const numeroMin = maxEnd + 1;
  return { numeroMin, numeroMax: numeroMin + blockSize - 1 };
};

export const findOverlappingRangeForm = (
  forms: DynamicForm[],
  min: number,
  max: number,
  excludeFormId?: string
): DynamicForm | undefined => {
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) {
    return undefined;
  }
  return forms.find((f) => {
    if (excludeFormId && f._id === excludeFormId) return false;
    if (!f.qrConfig?.rangoHabilitado) return false;
    const fMin = f.qrConfig.numeroMin;
    const fMax = f.qrConfig.numeroMax;
    if (typeof fMin !== 'number' || typeof fMax !== 'number') return false;
    return min <= fMax && max >= fMin;
  });
};
