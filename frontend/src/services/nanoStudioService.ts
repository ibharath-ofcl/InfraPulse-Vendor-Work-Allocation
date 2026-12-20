import { backendClient } from './api';
import trenchBeforeImg from '../assets/nano/trench-before.webp';
import trenchCompliantImg from '../assets/nano/trench-compliant.webp';
import roadCompliantImg from '../assets/nano/road-compliant.webp';
import corridorBlueprintImg from '../assets/nano/corridor-blueprint.webp';
import civicVectorImg from '../assets/login-hero-illustration.webp';

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface NanoStudioStatusResponse {
  liveGeminiKeyConfigured: boolean;
  defaultModel: string;
  supportedModels: string[];
  capabilitySummary: string;
}

export interface NanoStudioGeneratePayload {
  prompt: string;
  model?: string;
  aspectRatio?: string;
  studioMode?: string;
  projectCode?: string;
  workType?: string;
  sourceImageBase64?: string;
  sourceMimeType?: string;
  apiKeyOverride?: string;
}

export interface NanoStudioGenerateResult {
  mode: 'LIVE_NANO_BANANA' | 'CURATED_STUDIO_ASSET';
  modelUsed: string;
  promptUsed: string;
  presetKey: 'TRENCH_BEFORE' | 'TRENCH_COMPLIANT' | 'ROAD_COMPLIANT' | 'CORRIDOR_BLUEPRINT';
  imageDataUrl: string | null;
  summary: string;
  liveGenerated: boolean;
}

export interface CuratedNanoAsset {
  key: 'TRENCH_BEFORE' | 'TRENCH_COMPLIANT' | 'ROAD_COMPLIANT' | 'CORRIDOR_BLUEPRINT' | 'CIVIC_CORRIDOR';
  title: string;
  category: string;
  aspect: string;
  imageUrl: string;
  description: string;
  specCode: string;
}

export const CURATED_NANO_ASSETS: CuratedNanoAsset[] = [
  {
    key: 'TRENCH_COMPLIANT',
    title: 'Compliant Optical Trench & Warning Tape',
    category: 'Remediation Standard',
    aspect: '4:3',
    imageUrl: trenchCompliantImg,
    description:
      'Screened river sand bedding beneath parallel HDPE ducts, retroreflective caution ribbon above conduit datum, and orange safety mesh barricades.',
    specCode: 'IRC-FIBER-300',
  },
  {
    key: 'TRENCH_BEFORE',
    title: 'Unbarricaded Trench Defect Reference',
    category: 'Field Audit Baseline',
    aspect: '4:3',
    imageUrl: trenchBeforeImg,
    description:
      'Daylight documentation of an unshored utility trench missing perimeter mesh barricades, sand cushion, and caution tape.',
    specCode: 'QA-DEFECT-01',
  },
  {
    key: 'ROAD_COMPLIANT',
    title: 'Dense Bituminous Resurfacing Patch',
    category: 'Carriageway Reinstatement',
    aspect: '4:3',
    imageUrl: roadCompliantImg,
    description:
      'Flush arterial blacktop reinstatement over utility cut with bitumen edge sealing, repainted edge stripes, and traffic safety cones.',
    specCode: 'IRC:SP:84-2019',
  },
  {
    key: 'CORRIDOR_BLUEPRINT',
    title: 'Subsurface Multi-Utility Corridor Cutaway',
    category: 'Architectural Schematic',
    aspect: '16:9',
    imageUrl: corridorBlueprintImg,
    description:
      'Isometric multi-layer corridor cutaway detailing concrete manhole access, optical fiber duct banks, high-voltage power conduits, and bedding lifts.',
    specCode: 'BIM-UTILITY-01',
  },
  {
    key: 'CIVIC_CORRIDOR',
    title: 'Municipal Smart Corridor Vector Graphic',
    category: 'Platform Editorial Art',
    aspect: '1:1',
    imageUrl: civicVectorImg,
    description:
      'Editorial architectural vector visualization combining surface street intersections, subsurface ducts, geospatial pin markers, and field engineer QA.',
    specCode: 'INF-ART-01',
  },
];

export const resolveAssetByPresetKey = (presetKey?: string): string => {
  switch (presetKey) {
    case 'TRENCH_BEFORE':
      return trenchBeforeImg;
    case 'ROAD_COMPLIANT':
      return roadCompliantImg;
    case 'CORRIDOR_BLUEPRINT':
      return corridorBlueprintImg;
    case 'TRENCH_COMPLIANT':
    default:
      return trenchCompliantImg;
  }
};

export const nanoStudioService = {
  async getStatus(): Promise<NanoStudioStatusResponse> {
    const response = await backendClient.get<ApiResponse<NanoStudioStatusResponse>>('/v1/nano-studio/status');
    return response.data.data;
  },

  async generateVisual(payload: NanoStudioGeneratePayload): Promise<NanoStudioGenerateResult> {
    const response = await backendClient.post<ApiResponse<NanoStudioGenerateResult>>('/v1/nano-studio/generate', payload);
    return response.data.data;
  },
};
