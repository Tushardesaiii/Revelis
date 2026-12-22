import React from 'react';
import CitySelectionScreen from '@/components/location/CitySelectionScreen';

// In-app location chooser opened from Home. Deliberately a TOP-LEVEL route (not
// under the (auth) group): the root layout redirects onboarded users out of the
// (auth) group back to Home, so a location screen there could never be opened.
export default function LocationScreen() {
  return <CitySelectionScreen mode="change" />;
}
