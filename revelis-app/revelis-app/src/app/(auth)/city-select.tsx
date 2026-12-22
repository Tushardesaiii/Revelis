import React from 'react';
import CitySelectionScreen from '@/components/location/CitySelectionScreen';

// Onboarding step: auto-scans location, then advances to the completion screen.
// Lives inside the (auth) group so a mid-onboarding user isn't bounced out.
export default function CitySelectScreen() {
  return <CitySelectionScreen mode="onboarding" />;
}
