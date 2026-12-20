import { ContractRequirement, RequirementCategory, VerificationMethod } from '../types/intelligence';

export interface ClausePreviewResult {
  requirements: ContractRequirement[];
  detectedStandards: string[];
}

export function extractClausePreviewFromText(
  fileName: string,
  text: string,
  projectId: string
): ClausePreviewResult {
  const safeText = (text || '').trim();
  const lines = safeText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 12);

  const detectedStandards = Array.from(
    new Set(
      safeText.match(/(?:IRC:SP:\d+(?:-\d+)?|CPWD(?:\s+Section\s+[\d.]+)?|IS:\d+|ASTM\s+[A-Z]\d+)/gi) || []
    )
  );

  const clauseLines = lines.filter((line) =>
    /(?:clause|section|spec(?:ification)?|depth|compaction|trench|conduit|bedding|tape|tolerance|density|mm\b|cm\b|m\b|%)/i.test(
      line
    )
  );

  const selectedLines = (clauseLines.length > 0 ? clauseLines : lines).slice(0, 8);
  const nowIso = new Date().toISOString();

  const requirements: ContractRequirement[] = selectedLines.map((line, idx) => {
    const numMatch = line.match(/(\d+(?:\.\d+)?)\s*(meters?|m\b|mm\b|cm\b|%)/i);
    const tolMatch = line.match(/[±+-]\s*\d+(?:\.\d+)?\s*(?:mm|cm|m|%)/i);
    const upper = line.toUpperCase();

    const category: RequirementCategory =
      upper.includes('SAND') || upper.includes('BEDDING') || upper.includes('AGGREGATE')
        ? 'MATERIAL_QUALITY'
        : upper.includes('TAPE') || upper.includes('SAFETY') || upper.includes('BARRICADE')
        ? 'SAFETY_RULE'
        : upper.includes('TOLERANCE') || tolMatch
        ? 'TOLERANCE'
        : upper.includes('DEPTH') || upper.includes('WIDTH') || upper.includes('THICK')
        ? 'DIMENSIONAL'
        : 'SPECIFICATION';

    const needsMeasurement =
      upper.includes('DEPTH') ||
      upper.includes('COMPACT') ||
      upper.includes('DENSITY') ||
      Boolean(numMatch);
    const verificationMethod: VerificationMethod = needsMeasurement
      ? 'PHYSICAL_MEASUREMENT'
      : 'PHOTO_EVIDENCE';

    const workPackage = upper.includes('ROAD') || upper.includes('ASPHALT') || upper.includes('DBM')
      ? 'ROAD_RESURFACING'
      : upper.includes('BACKFILL') || upper.includes('COMPACT')
      ? 'BACKFILLING'
      : upper.includes('CABLE') || upper.includes('CONDUIT') || upper.includes('DUCT')
      ? 'UNDERGROUND_CABLE_INSTALLATION'
      : 'TRENCHING';

    return {
      id: `preview-req-${idx + 1}`,
      requirementCode: `REQ-SPEC-${String(idx + 1).padStart(2, '0')}`,
      contractId: 'pending-upload',
      projectId,
      workPackage,
      title: line.slice(0, 72),
      description: `${line} (Source: ${fileName})`,
      category,
      acceptanceCriteria: line,
      measurementUnit: numMatch?.[2],
      requiredValue: numMatch ? `${numMatch[1]} ${numMatch[2]}` : undefined,
      permittedTolerance: tolMatch ? tolMatch[0] : undefined,
      mandatory: true,
      requiresHumanInspection: true,
      requiresPhysicalMeasurement: needsMeasurement,
      verificationMethod,
      approvalStatus: 'PENDING_APPROVAL',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  });

  return { requirements, detectedStandards };
}
