import React from 'react';
import { FacilityCategory } from '../../types/workerSupport';
import { FacilityExplorerView } from './FacilityExplorerView';

const ALL_CATEGORIES: FacilityCategory[] = [
  'FOOD',
  'ACCOMMODATION',
  'HEALTHCARE',
  'DRINKING_WATER',
  'SANITATION_REST',
  'GOVT_ASSISTANCE',
  'EDUCATION',
];

const FOOD_STAY_CATEGORIES: FacilityCategory[] = ['FOOD', 'ACCOMMODATION'];

const HEALTH_ESSENTIAL_CATEGORIES: FacilityCategory[] = [
  'HEALTHCARE',
  'DRINKING_WATER',
  'SANITATION_REST',
  'GOVT_ASSISTANCE',
  'EDUCATION',
];

export const WorkerSupportNearbyPage: React.FC = () => (
  <FacilityExplorerView
    title="Nearby Essential Facilities"
    subtitle="Discover restaurants, accommodation, healthcare, drinking water, toilets, govt offices, and schools near your selected location."
    allowedCategories={ALL_CATEGORIES}
    initialCategory="ALL"
    showDietaryFilter
    showOwnershipFilter
  />
);

export const WorkerSupportFoodStayPage: React.FC = () => (
  <FacilityExplorerView
    title="Food, Canteens & Accommodation"
    subtitle="Compare affordable meals, Amma Unavagam canteens, mess halls, shelters, lodges, and worker dormitories near your site."
    allowedCategories={FOOD_STAY_CATEGORIES}
    initialCategory="ALL"
    showDietaryFilter
    showOwnershipFilter
  />
);

export const WorkerSupportHealthcarePage: React.FC = () => (
  <FacilityExplorerView
    title="Healthcare, Safe Water & Govt Assistance"
    subtitle="Locate government hospitals, clinics, safe drinking water booths, sanitation blocks, e-Sevai / CSC offices, and local schools."
    allowedCategories={HEALTH_ESSENTIAL_CATEGORIES}
    initialCategory="ALL"
    showDietaryFilter={false}
    showOwnershipFilter
  />
);
