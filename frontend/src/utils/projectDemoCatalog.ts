import corridorBlueprintImg from '../assets/nano/corridor-blueprint.webp';
import roadCompliantImg from '../assets/nano/road-compliant.webp';
import trenchBeforeImg from '../assets/nano/trench-before.webp';
import trenchCompliantImg from '../assets/nano/trench-compliant.webp';
import heroCommandMilestones from '../assets/hero-command-milestones.webp';
import heroDependencyClearance from '../assets/hero-dependency-clearance.webp';
import heroWorkerTrustQa from '../assets/hero-workertrust-qa.webp';
import heroIllustration from '../assets/login-hero-illustration.webp';
import { ProjectResponse, ProjectType } from '../types/project';
import { PublicPublicationConfig } from '../types/publicVision';

export interface ProjectDemoSlide {
  id: string;
  stageTag: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  provenanceLabel: string;
  isDemonstration: boolean;
  keyFacts: Array<{ label: string; value: string }>;
}

export interface CategoryDemoProfile {
  categoryLabel: string;
  cardCoverImage: string;
  cardAccentLabel: string;
  corridorHeadline: string;
  engineeringSummary: string;
  slides: Array<{
    stageTag: string;
    title: string;
    description: string;
    imageUrl: string;
    provenanceLabel: string;
  }>;
}

const CATEGORY_PROFILES: Record<ProjectType, CategoryDemoProfile> = {
  FIBER_OPTIC: {
    categoryLabel: 'Optical Fiber Corridor',
    cardCoverImage: trenchCompliantImg,
    cardAccentLabel: 'Optical Conduit & Trench Spec',
    corridorHeadline: 'Multi-Duct Optical Spine & Restoration',
    engineeringSummary:
      'Sequential trench excavation, HDPE micro-duct placement with retroreflective caution tape, compacted bedding, and milled asphalt surface reinstatement.',
    slides: [
      {
        stageTag: 'Stage 1 — Corridor Layout',
        title: 'Geospatial Right-of-Way & Utility Blueprint',
        description:
          'Corridor survey mapping optical splicing nodes, access chambers, and zero-conflict PIN-code work parcels.',
        imageUrl: corridorBlueprintImg,
        provenanceLabel: 'Illustrative Engineering Blueprint',
      },
      {
        stageTag: 'Stage 2 — Conduit Excavation',
        title: 'Regulated Trench Depth & WorkerTrust Barricades',
        description:
          'Controlled open-cut trenching verified at target cover depth with WorkerTrust QR gate clearance and perimeter barricading.',
        imageUrl: trenchBeforeImg,
        provenanceLabel: 'Illustrative Construction Concept',
      },
      {
        stageTag: 'Stage 3 — Protected Ducting',
        title: 'Color-Coded HDPE Ducts & Warning Tape Clearance',
        description:
          'Insulated optical ducts bedded in clean sand with continuous warning tape 300mm above conduit elevation.',
        imageUrl: trenchCompliantImg,
        provenanceLabel: 'Illustrative Cutaway Concept',
      },
      {
        stageTag: 'Stage 4 — Streetscape Handover',
        title: 'Surface Road Reinstatement & Corridor Telemetry',
        description:
          'Post-compaction bituminous resurfacing and milestone escrow release verification across completed work zones.',
        imageUrl: roadCompliantImg,
        provenanceLabel: 'Illustrative Completion Visual',
      },
    ],
  },
  TELECOM: {
    categoryLabel: 'Telecom & 5G Spine',
    cardCoverImage: corridorBlueprintImg,
    cardAccentLabel: '5G Backhaul & Smart Poles',
    corridorHeadline: 'Connected 5G Micro-Cell & Backhaul Corridor',
    engineeringSummary:
      'Subsurface shared telecom duct bank linking smart urban utility poles, junction routers, and high-availability power conduits.',
    slides: [
      {
        stageTag: 'Stage 1 — Master Spine',
        title: 'Backhaul Topology & Micro-Cell Siting',
        description:
          'Pre-allocated streetscape corridor geometry designed to prevent redundant road cuts across telecom carriers.',
        imageUrl: heroCommandMilestones,
        provenanceLabel: 'Illustrative Urban Telecom Visual',
      },
      {
        stageTag: 'Stage 2 — Sequential Sequencing',
        title: 'Trench -> Duct -> Restoration Lock',
        description:
          'DAG dependency gates enforce sequential inspection before backfilling and paving over shared telecom chambers.',
        imageUrl: heroDependencyClearance,
        provenanceLabel: 'Illustrative Engineering Diagram',
      },
      {
        stageTag: 'Stage 3 — Conduit Integrity',
        title: 'Protected Sub-Surface Telecom Encasement',
        description:
          'Reinforced handhole vaults and separated optical-power chambers verified prior to equipment draw-in.',
        imageUrl: trenchCompliantImg,
        provenanceLabel: 'Illustrative Ductwork Concept',
      },
      {
        stageTag: 'Stage 4 — Field QA Safety',
        title: 'WorkerTrust QR Authorization & Street Readiness',
        description:
          'Biometric-backed shift authorization and geotagged field evidence validation for every zone team.',
        imageUrl: heroWorkerTrustQa,
        provenanceLabel: 'Illustrative Site QA Demonstration',
      },
    ],
  },
  ROAD_INFRASTRUCTURE: {
    categoryLabel: 'Road & Drainage Modernization',
    cardCoverImage: roadCompliantImg,
    cardAccentLabel: 'Carriageway & Stormwater Spec',
    corridorHeadline: 'Resurfaced Carriageway & Urban Storm Drainage',
    engineeringSummary:
      'Integrated road base strengthening, precast stormwater side culverts, tactile pedestrian walkways, and durable asphalt wearing courses.',
    slides: [
      {
        stageTag: 'Stage 1 — Pavement Corridor',
        title: 'Resurfaced Arterial Carriageway & Markings',
        description:
          'Full-width wearing course reinstatement paired with curb stormwater intake grates and clear lane delineation.',
        imageUrl: roadCompliantImg,
        provenanceLabel: 'Illustrative Corridor Rendering',
      },
      {
        stageTag: 'Stage 2 — Layer Prerequisites',
        title: 'Sub-Base Compaction & Utility Coordination',
        description:
          'Strict prerequisite ordering ensuring all underground utility crossings are certified before bitumen laying.',
        imageUrl: heroDependencyClearance,
        provenanceLabel: 'Illustrative Sequencing Schematic',
      },
      {
        stageTag: 'Stage 3 — Sub-Surface Survey',
        title: 'Utility Vault Clearance & Culvert Crossings',
        description:
          'Digital corridor blueprint aligning storm drains, utility sleeves, and pavement crown elevations.',
        imageUrl: corridorBlueprintImg,
        provenanceLabel: 'Illustrative CAD Blueprint',
      },
      {
        stageTag: 'Stage 4 — Corridor Operations',
        title: 'Telemetry & Quality Assurance Sign-Off',
        description:
          'End-to-end visual AI surface compliance checks tied cleanly to verified engineering milestones.',
        imageUrl: heroCommandMilestones,
        provenanceLabel: 'Illustrative Telemetry Overview',
      },
    ],
  },
  UTILITY: {
    categoryLabel: 'Multi-Utility Gallery',
    cardCoverImage: heroIllustration,
    cardAccentLabel: 'Modular Utility Vault Spec',
    corridorHeadline: 'Precast Shared Utility Gallery & Conduit Corridor',
    engineeringSummary:
      'Future-ready modular concrete utility chambers separating water, telecom, and feeder ducts for zero-dig future servicing.',
    slides: [
      {
        stageTag: 'Stage 1 — Corridor Integration',
        title: 'PIN-Code Multi-Utility Zone Plan',
        description:
          'Spatial corridor zoning separating civil water, optical fiber, and power ducts under unified municipal scheduling.',
        imageUrl: heroIllustration,
        provenanceLabel: 'Illustrative Corridor Blueprint',
      },
      {
        stageTag: 'Stage 2 — Trench Execution',
        title: 'Shored Excavation & Chamber Alignment',
        description:
          'Safety-inspected trench opening with strict depth, shoring, and utility standoff tolerances.',
        imageUrl: trenchBeforeImg,
        provenanceLabel: 'Illustrative Excavation Concept',
      },
      {
        stageTag: 'Stage 3 — Utility Bedding',
        title: 'Multi-Conduit Separation & Clearance Verification',
        description:
          'Compacted structural backfill and protective slabs above color-coded conduit runs.',
        imageUrl: trenchCompliantImg,
        provenanceLabel: 'Illustrative Utility Spec',
      },
      {
        stageTag: 'Stage 4 — Surface Restoration',
        title: 'Walkable Plaza & Finished Street Handover',
        description:
          'Flush chamber covers, drainage grading, and full pavement finish verified through Citizen Public Vision.',
        imageUrl: roadCompliantImg,
        provenanceLabel: 'Illustrative Streetscape Render',
      },
    ],
  },
  ELECTRICAL: {
    categoryLabel: 'Underground Power Corridor',
    cardCoverImage: heroCommandMilestones,
    cardAccentLabel: '33kV/11kV Underground Grid',
    corridorHeadline: 'Underground Power Feeder Encasement & Ring Grid',
    engineeringSummary:
      'Weather-resilient underground high-tension cabling in thermally stabilized conduits with sand cushion, protection tiles, and warning markers.',
    slides: [
      {
        stageTag: 'Stage 1 — Grid Overview',
        title: 'Urban Underground Feeder & Telemetry Grid',
        description:
          'Replacing vulnerable overhead spans with continuous armored feeder corridors and smart switching nodes.',
        imageUrl: heroCommandMilestones,
        provenanceLabel: 'Illustrative Power Network Concept',
      },
      {
        stageTag: 'Stage 2 — Safety Gates',
        title: 'Electrical Corridor Barricading & WorkerTrust QA',
        description:
          'Verified electrical safety credentials and live shift clearance checked before energized-adjacent excavation.',
        imageUrl: heroWorkerTrustQa,
        provenanceLabel: 'Illustrative WorkerTrust Protocol',
      },
      {
        stageTag: 'Stage 3 — Conduit Separation',
        title: 'Cushion Bedding, Protection Tiles & Marker Tape',
        description:
          'Multi-layer insulated trenching ensuring thermal dissipation and mechanical protection against accidental hits.',
        imageUrl: trenchCompliantImg,
        provenanceLabel: 'Illustrative Trench Section',
      },
      {
        stageTag: 'Stage 4 — Corridor Finish',
        title: 'Reinstated Surface & Feeder Commissioning',
        description:
          'Final roadway restoration and milestone audit readiness once megger and visual QA tests pass.',
        imageUrl: roadCompliantImg,
        provenanceLabel: 'Illustrative Completion State',
      },
    ],
  },
  OTHER: {
    categoryLabel: 'Civic Infrastructure Corridor',
    cardCoverImage: heroIllustration,
    cardAccentLabel: 'Integrated Civic Works',
    corridorHeadline: 'Integrated Municipal Infrastructure Corridor',
    engineeringSummary:
      'Coordinated municipal civil and utility execution monitored through GIS work zones, DAG prerequisite locks, and AI visual inspection.',
    slides: [
      {
        stageTag: 'Stage 1 — Corridor Plan',
        title: 'Municipal Sector & PIN-Code Corridor Blueprint',
        description:
          'Geo-fenced work zone demarcation preventing contractor overlap along public rights of way.',
        imageUrl: corridorBlueprintImg,
        provenanceLabel: 'Illustrative Engineering Blueprint',
      },
      {
        stageTag: 'Stage 2 — Safe Site Opening',
        title: 'WorkerTrust Gate Check & Barricaded Work Zone',
        description:
          'Credentialed workforce check-in paired with geotagged baseline excavation photography.',
        imageUrl: heroWorkerTrustQa,
        provenanceLabel: 'Illustrative Site Orientation',
      },
      {
        stageTag: 'Stage 3 — Sub-Surface Works',
        title: 'Protected Infrastructure Installation & QA',
        description:
          'Layered installation following digital contract clauses and sequential stage clearances.',
        imageUrl: trenchCompliantImg,
        provenanceLabel: 'Illustrative Engineering Spec',
      },
      {
        stageTag: 'Stage 4 — Citizen Handover',
        title: 'Restored Public Corridor & Transparency Ledger',
        description:
          'Verified completion progress and illustrated public portal view upon approved handover.',
        imageUrl: roadCompliantImg,
        provenanceLabel: 'Illustrative Completion View',
      },
    ],
  },
};

export function getCategoryDemoProfile(projectType: ProjectType | string | undefined): CategoryDemoProfile {
  const key = (projectType || 'OTHER') as ProjectType;
  return CATEGORY_PROFILES[key] || CATEGORY_PROFILES.OTHER;
}

export function buildProjectDemoStoryboard(
  project: ProjectResponse,
  publicConfig?: PublicPublicationConfig | null,
  workZonesCount = 0
): ProjectDemoSlide[] {
  const profile = getCategoryDemoProfile(project.projectType);
  const formattedBudget = `₹${Number(project.budget || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  const locationLabel = `${project.district}, ${project.state} (PIN ${project.primaryPincode})`;

  // Prefer live published Public Vision media assets if available
  const liveMedia = (publicConfig?.mediaAssets || []).filter((m) => Boolean(m.publicContentUrl));

  return profile.slides.map((base, idx) => {
    const liveItem = liveMedia[idx];
    const commonFacts: Array<{ label: string; value: string }> =
      idx === 0
        ? [
            { label: 'Corridor ID', value: project.projectCode },
            { label: 'Authority', value: project.clientName },
            { label: 'Location', value: locationLabel },
          ]
        : idx === 1
        ? [
            { label: 'Category', value: profile.categoryLabel },
            { label: 'Region', value: project.region },
            { label: 'Work Zones', value: `${workZonesCount} mapped` },
          ]
        : idx === 2
        ? [
            { label: 'Total Budget', value: formattedBudget },
            { label: 'Start Date', value: project.startDate },
            { label: 'Target End', value: project.targetEndDate },
          ]
        : [
            { label: 'Current Status', value: project.status.replace(/_/g, ' ') },
            { label: 'Recorded Progress', value: `${Number(project.progressPercentage || 0).toFixed(1)}%` },
            { label: 'Active Vendors', value: `${project.associatedVendorsCount || 0} linked` },
          ];

    return {
      id: liveItem ? liveItem.publicMediaCode : `${project.projectCode}-stage-${idx + 1}`,
      stageTag: base.stageTag,
      title: liveItem ? liveItem.title : `${project.projectName} — ${base.title}`,
      subtitle: liveItem?.caption || (idx === 0 && project.description ? project.description : base.description),
      imageUrl: liveItem?.publicContentUrl || base.imageUrl,
      provenanceLabel: liveItem?.sourceLabel || base.provenanceLabel,
      isDemonstration: liveItem ? liveItem.demonstration : true,
      keyFacts: commonFacts,
    };
  });
}
