// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthContext } from '../auth/AuthContext';
import { AuthContextType } from '../auth/authTypes';
import { Permission, UserRole } from '../types';
import { rolePermissionsMap } from '../services/authService';
import { ProjectDetailResponse } from '../types/project';
import { buildProjectDemoStoryboard } from '../utils/projectDemoCatalog';
import { ProjectDemonstrationShowcase } from '../components/projects/ProjectDemonstrationShowcase';
import { ProjectsPage } from '../pages/ProjectsPage';
import { projectService } from '../services/projectService';
import { publicVisionService } from '../services/publicVisionService';
import { userService } from '../services/userService';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const createStorageMock = (): Storage => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
};

const flushPromises = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const buildAdminAuth = (role: UserRole = 'PLATFORM_ADMIN'): AuthContextType => {
  const perms: Permission[] = rolePermissionsMap[role] || [];
  return {
    user: {
      id: `usr-${role.toLowerCase()}`,
      fullName: `Test ${role}`,
      email: `${role.toLowerCase()}@infrapulse.gov.in`,
      role,
      status: 'ACTIVE',
    },
    permissions: perms,
    isAuthenticated: true,
    isLoading: false,
    authTransition: null,
    login: vi.fn(),
    logout: vi.fn(),
    refreshSession: vi.fn().mockResolvedValue(true),
    hasPermission: (p: Permission) => role === 'PLATFORM_ADMIN' || perms.includes(p),
    updateUser: vi.fn(),
    switchRole: vi.fn(),
  };
};

const LocationSpy: React.FC = () => {
  const loc = useLocation();
  return <div data-testid="demo-route-path">{`${loc.pathname}${loc.search}${loc.hash}`}</div>;
};

describe('Project Registration & Live Demonstration Workflow', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    const storageMock = createStorageMock();
    Object.defineProperty(globalThis, 'localStorage', { value: storageMock, configurable: true });
    Object.defineProperty(window, 'localStorage', { value: storageMock, configurable: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (root) {
      act(() => {
        root?.unmount();
      });
      root = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
    document.body.innerHTML = '';
  });

  it('generates distinct 4-stage corridor demonstrations across project categories', () => {
    const categories = ['FIBER_OPTIC', 'TELECOM', 'ROAD_INFRASTRUCTURE', 'UTILITY', 'ELECTRICAL', 'OTHER'] as const;
    for (const projectType of categories) {
      const slides = buildProjectDemoStoryboard(
        {
          id: `id-${projectType}`,
          projectCode: `PRJ-${projectType}`,
          projectName: `${projectType} Demo Corridor`,
          description: 'Corridor description',
          projectType,
          clientName: 'Municipal Corp',
          region: 'South',
          state: 'Karnataka',
          district: 'Bengaluru',
          primaryPincode: '560001',
          startDate: '2026-12-01',
          targetEndDate: '2027-06-01',
          budget: 15000000,
          status: 'PLANNED',
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
          associatedVendorsCount: 0,
          progressPercentage: 0,
        },
        null,
        2
      );
      expect(slides).toHaveLength(4);
      expect(slides[0].imageUrl).toBeTruthy();
      expect(slides[1].keyFacts.some((f) => f.value === '2 mapped')).toBe(true);
    }
  });

  it('renders ProjectDemonstrationShowcase with view mode switchers, stage controls, and publish action', async () => {
    const project: ProjectDetailResponse = {
      id: 'prj-demo-001',
      projectCode: 'PRJ-BLR-901',
      projectName: 'Bengaluru Metro Feeder Corridor',
      description: 'Optical ducting and road reinstatement corridor',
      projectType: 'FIBER_OPTIC',
      clientName: 'Bengaluru Smart City Ltd',
      region: 'Bengaluru South',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      primaryPincode: '560038',
      startDate: '2026-12-01',
      targetEndDate: '2027-06-30',
      budget: 28000000,
      status: 'PLANNED',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
      associatedVendorsCount: 0,
      progressPercentage: 0,
      associatedVendors: [],
      managerAssignments: [],
      auditTrail: [],
    };

    const onPublishDemo = vi.fn();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <MemoryRouter>
              <ProjectDemonstrationShowcase
                project={project}
                workZones={[]}
                publicConfig={null}
                justCreated={true}
                canManage={true}
                onPublishDemo={onPublishDemo}
              />
            </MemoryRouter>
          </ThemeProvider>
        </MotionConfig>
      );
      await flushPromises();
    });

    expect(container.textContent).toContain('Project PRJ-BLR-901 Registered');
    expect(container.textContent).toContain('Live Project & 3D Corridor Demonstration');

    const publishBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Publish Demo to Public Vision')
    );
    expect(publishBtn).toBeTruthy();
    act(() => {
      publishBtn?.click();
    });
    expect(onPublishDemo).toHaveBeenCalledTimes(1);

    const stage2Btn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Stage 2'
    );
    act(() => {
      stage2Btn?.click();
    });
    expect(container.textContent).toContain('2 / 4');

    const visualTourBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Visual Tour')
    );
    act(() => {
      visualTourBtn?.click();
    });
    expect(container.textContent).toContain('2 / 4');
  });

  it('submits a new project from ProjectsPage, initializes its Public Vision demo, and navigates straight to the demonstration', async () => {
    const seededCard = {
      id: 'prj-existing-1',
      projectCode: 'PRJ-CHE-101',
      projectName: 'Chennai Fiber Expansion',
      projectType: 'FIBER_OPTIC' as const,
      clientName: 'CMDA',
      region: 'Chennai North',
      state: 'Tamil Nadu',
      district: 'Chennai',
      primaryPincode: '600001',
      startDate: '2026-10-01',
      targetEndDate: '2027-03-01',
      budget: 25000000,
      status: 'ACTIVE' as const,
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-01T00:00:00Z',
      associatedVendorsCount: 2,
      progressPercentage: 45,
    };

    const createdProject = {
      id: 'prj-new-999',
      projectCode: 'PRJ-HYD-999',
      projectName: 'Hyderabad Arterial Drainage & Road Upgrade',
      description: 'Integrated stormwater drainage and resurfacing corridor.',
      projectType: 'ROAD_INFRASTRUCTURE' as const,
      clientName: 'HMDA',
      region: 'Hyderabad Central',
      state: 'Telangana',
      district: 'Hyderabad',
      primaryPincode: '500001',
      startDate: '2026-12-19',
      targetEndDate: '2027-06-18',
      budget: 25000000,
      status: 'PLANNED' as const,
      createdAt: '2026-12-19T00:00:00Z',
      updatedAt: '2026-12-19T00:00:00Z',
      associatedVendorsCount: 0,
      progressPercentage: 0,
    };

    vi.spyOn(projectService, 'getProjects').mockResolvedValue({
      content: [seededCard],
      totalElements: 12,
      totalPages: 2,
      number: 0,
      size: 8,
    } as never);
    vi.spyOn(userService, 'getUsers').mockResolvedValue([] as never);
    const createSpy = vi.spyOn(projectService, 'createProject').mockResolvedValue(createdProject);
    const initDemoSpy = vi.spyOn(publicVisionService, 'initializeProjectDemonstration').mockResolvedValue({
      profileId: 'pub-999',
      projectId: 'prj-new-999',
      projectCode: 'PRJ-HYD-999',
      publicCode: 'INF-PUB-2026-009999',
      publicationStatus: 'PUBLISHED',
      publicTitle: createdProject.projectName,
      publicSummary: createdProject.description || null,
      publicAuthority: 'HMDA',
      cityLocality: 'Hyderabad',
      publicCategory: 'ROAD_INFRASTRUCTURE',
      publicStatusOverride: null,
      resolvedPublicStatus: 'PLANNED',
      featured: false,
      featuredRank: null,
      demonstration: true,
      showBudget: false,
      progressDisclosureNote: null,
      heroMediaCode: null,
      submittedAt: null,
      approvedAt: null,
      publishedAt: null,
      lastVerifiedAt: null,
      rejectionReason: null,
      milestones: [],
      timelineEvents: [],
      mediaAssets: [],
      evidenceCandidates: [],
    });

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(
        <MotionConfig reducedMotion="always">
          <ThemeProvider>
            <AuthContext.Provider value={buildAdminAuth('PLATFORM_ADMIN')}>
              <MemoryRouter initialEntries={['/projects']}>
                <Routes>
                  <Route path="/projects" element={<ProjectsPage />} />
                  <Route path="/projects/:id" element={<div>Project Demo Target Route</div>} />
                </Routes>
                <LocationSpy />
              </MemoryRouter>
            </AuthContext.Provider>
          </ThemeProvider>
        </MotionConfig>
      );
      await flushPromises();
    });

    // Multi-page pagination bug check: should reflect totalElements=12 and Page 1 of 2
    expect(container.textContent).toContain('12 Initiatives Registered');
    expect(container.textContent).toContain('Page 1 of 2');
    expect(container.textContent).toContain('3D Demo');

    const registerBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Register Project')
    );
    expect(registerBtn).toBeTruthy();

    await act(async () => {
      registerBtn?.click();
      await flushPromises();
    });

    const nameInput = document.body.querySelector(
      'input[placeholder="e.g. Chennai Fiber Network Expansion"]'
    ) as HTMLInputElement | null;
    expect(nameInput).toBeTruthy();

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setter?.call(nameInput, 'Hyderabad Arterial Drainage & Road Upgrade');
      nameInput?.dispatchEvent(new Event('input', { bubbles: true }));
      nameInput?.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const submitBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Register & Launch Demo')
    );
    expect(submitBtn).toBeTruthy();

    await act(async () => {
      submitBtn?.click();
      await flushPromises();
      await flushPromises();
    });

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(initDemoSpy).toHaveBeenCalledWith('prj-new-999', true);
    expect(container.querySelector('[data-testid="demo-route-path"]')?.textContent).toBe(
      '/projects/prj-new-999?demo=1#project-demonstration'
    );
  });
});
