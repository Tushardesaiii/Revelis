// City directory for the location chooser. Covers all of Gujarat plus every
// major Indian city across states, so search resolves to a real place instead
// of the old 10-item hardcoded grid. `state` is shown as a row subtitle and is
// also searchable (typing "Gujarat" surfaces all Gujarat cities).

export interface CityEntry {
  name: string;
  state: string;
}

// Gujarat — comprehensive (the app's home turf).
const GUJARAT: string[] = [
  'Ahmedabad', 'Surat', 'Vadodara', 'Rajkot', 'Bhavnagar', 'Jamnagar',
  'Gandhinagar', 'Junagadh', 'Anand', 'Nadiad', 'Morbi', 'Mehsana',
  'Bharuch', 'Navsari', 'Vapi', 'Veraval', 'Porbandar', 'Godhra', 'Bhuj',
  'Palanpur', 'Valsad', 'Gondal', 'Botad', 'Amreli', 'Dahod', 'Jetpur',
  'Surendranagar', 'Patan', 'Ankleshwar', 'Deesa', 'Himatnagar', 'Modasa',
  'Kalol', 'Mundra', 'Dwarka', 'Somnath', 'Palitana', 'Halol', 'Vyara',
  'Rajpipla', 'Sanand', 'Kadi', 'Mahuva', 'Keshod', 'Visnagar', 'Unjha',
  'Sidhpur', 'Wankaner', 'Dhoraji', 'Upleta', 'Savarkundla', 'Kutch',
];

// Rest of India — every major city, one per line-ish, grouped loosely by state.
const REST_OF_INDIA: CityEntry[] = [
  { name: 'Mumbai', state: 'Maharashtra' },
  { name: 'Pune', state: 'Maharashtra' },
  { name: 'Nagpur', state: 'Maharashtra' },
  { name: 'Nashik', state: 'Maharashtra' },
  { name: 'Aurangabad', state: 'Maharashtra' },
  { name: 'Solapur', state: 'Maharashtra' },
  { name: 'Kolhapur', state: 'Maharashtra' },
  { name: 'Amravati', state: 'Maharashtra' },
  { name: 'Nanded', state: 'Maharashtra' },
  { name: 'Sangli', state: 'Maharashtra' },
  { name: 'Thane', state: 'Maharashtra' },
  { name: 'Navi Mumbai', state: 'Maharashtra' },
  { name: 'New Delhi', state: 'Delhi' },
  { name: 'Delhi', state: 'Delhi' },
  { name: 'Bengaluru', state: 'Karnataka' },
  { name: 'Mysuru', state: 'Karnataka' },
  { name: 'Mangaluru', state: 'Karnataka' },
  { name: 'Hubballi', state: 'Karnataka' },
  { name: 'Belagavi', state: 'Karnataka' },
  { name: 'Hyderabad', state: 'Telangana' },
  { name: 'Warangal', state: 'Telangana' },
  { name: 'Chennai', state: 'Tamil Nadu' },
  { name: 'Coimbatore', state: 'Tamil Nadu' },
  { name: 'Madurai', state: 'Tamil Nadu' },
  { name: 'Tiruchirappalli', state: 'Tamil Nadu' },
  { name: 'Salem', state: 'Tamil Nadu' },
  { name: 'Kolkata', state: 'West Bengal' },
  { name: 'Howrah', state: 'West Bengal' },
  { name: 'Siliguri', state: 'West Bengal' },
  { name: 'Durgapur', state: 'West Bengal' },
  { name: 'Asansol', state: 'West Bengal' },
  { name: 'Jaipur', state: 'Rajasthan' },
  { name: 'Jodhpur', state: 'Rajasthan' },
  { name: 'Udaipur', state: 'Rajasthan' },
  { name: 'Kota', state: 'Rajasthan' },
  { name: 'Ajmer', state: 'Rajasthan' },
  { name: 'Bikaner', state: 'Rajasthan' },
  { name: 'Lucknow', state: 'Uttar Pradesh' },
  { name: 'Kanpur', state: 'Uttar Pradesh' },
  { name: 'Agra', state: 'Uttar Pradesh' },
  { name: 'Varanasi', state: 'Uttar Pradesh' },
  { name: 'Prayagraj', state: 'Uttar Pradesh' },
  { name: 'Meerut', state: 'Uttar Pradesh' },
  { name: 'Ghaziabad', state: 'Uttar Pradesh' },
  { name: 'Noida', state: 'Uttar Pradesh' },
  { name: 'Bareilly', state: 'Uttar Pradesh' },
  { name: 'Aligarh', state: 'Uttar Pradesh' },
  { name: 'Moradabad', state: 'Uttar Pradesh' },
  { name: 'Gorakhpur', state: 'Uttar Pradesh' },
  { name: 'Indore', state: 'Madhya Pradesh' },
  { name: 'Bhopal', state: 'Madhya Pradesh' },
  { name: 'Gwalior', state: 'Madhya Pradesh' },
  { name: 'Jabalpur', state: 'Madhya Pradesh' },
  { name: 'Ujjain', state: 'Madhya Pradesh' },
  { name: 'Patna', state: 'Bihar' },
  { name: 'Gaya', state: 'Bihar' },
  { name: 'Bhagalpur', state: 'Bihar' },
  { name: 'Muzaffarpur', state: 'Bihar' },
  { name: 'Darbhanga', state: 'Bihar' },
  { name: 'Ludhiana', state: 'Punjab' },
  { name: 'Amritsar', state: 'Punjab' },
  { name: 'Jalandhar', state: 'Punjab' },
  { name: 'Patiala', state: 'Punjab' },
  { name: 'Chandigarh', state: 'Chandigarh' },
  { name: 'Gurugram', state: 'Haryana' },
  { name: 'Faridabad', state: 'Haryana' },
  { name: 'Rohtak', state: 'Haryana' },
  { name: 'Panipat', state: 'Haryana' },
  { name: 'Karnal', state: 'Haryana' },
  { name: 'Ambala', state: 'Haryana' },
  { name: 'Hisar', state: 'Haryana' },
  { name: 'Ranchi', state: 'Jharkhand' },
  { name: 'Jamshedpur', state: 'Jharkhand' },
  { name: 'Dhanbad', state: 'Jharkhand' },
  { name: 'Bhubaneswar', state: 'Odisha' },
  { name: 'Cuttack', state: 'Odisha' },
  { name: 'Rourkela', state: 'Odisha' },
  { name: 'Sambalpur', state: 'Odisha' },
  { name: 'Raipur', state: 'Chhattisgarh' },
  { name: 'Bhilai', state: 'Chhattisgarh' },
  { name: 'Bilaspur', state: 'Chhattisgarh' },
  { name: 'Visakhapatnam', state: 'Andhra Pradesh' },
  { name: 'Vijayawada', state: 'Andhra Pradesh' },
  { name: 'Guntur', state: 'Andhra Pradesh' },
  { name: 'Nellore', state: 'Andhra Pradesh' },
  { name: 'Tirupati', state: 'Andhra Pradesh' },
  { name: 'Kochi', state: 'Kerala' },
  { name: 'Thiruvananthapuram', state: 'Kerala' },
  { name: 'Kozhikode', state: 'Kerala' },
  { name: 'Thrissur', state: 'Kerala' },
  { name: 'Guwahati', state: 'Assam' },
  { name: 'Dibrugarh', state: 'Assam' },
  { name: 'Dehradun', state: 'Uttarakhand' },
  { name: 'Haridwar', state: 'Uttarakhand' },
  { name: 'Shimla', state: 'Himachal Pradesh' },
  { name: 'Jammu', state: 'Jammu & Kashmir' },
  { name: 'Srinagar', state: 'Jammu & Kashmir' },
  { name: 'Panaji', state: 'Goa' },
  { name: 'Puducherry', state: 'Puducherry' },
  { name: 'Imphal', state: 'Manipur' },
  { name: 'Shillong', state: 'Meghalaya' },
  { name: 'Aizawl', state: 'Mizoram' },
  { name: 'Kohima', state: 'Nagaland' },
  { name: 'Itanagar', state: 'Arunachal Pradesh' },
  { name: 'Agartala', state: 'Tripura' },
  { name: 'Gangtok', state: 'Sikkim' },
];

/** The full searchable directory (Gujarat first, then the rest of India). */
export const ALL_CITIES: CityEntry[] = [
  ...GUJARAT.map((name) => ({ name, state: 'Gujarat' })),
  ...REST_OF_INDIA,
];

/**
 * Search the directory by city name or state. Ranks exact/prefix matches above
 * substring matches so "sur" surfaces Surat before Surendranagar/Saharanpur.
 */
export function searchCities(query: string, limit = 40): CityEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: Array<{ c: CityEntry; score: number }> = [];
  for (const c of ALL_CITIES) {
    const name = c.name.toLowerCase();
    const state = c.state.toLowerCase();
    let score = -1;
    if (name === q) score = 0;
    else if (name.startsWith(q)) score = 1;
    else if (name.includes(q)) score = 2;
    else if (state.startsWith(q)) score = 3;
    else if (state.includes(q)) score = 4;
    if (score >= 0) scored.push({ c, score });
  }
  scored.sort((a, b) => a.score - b.score || a.c.name.localeCompare(b.c.name));
  return scored.slice(0, limit).map((s) => s.c);
}
