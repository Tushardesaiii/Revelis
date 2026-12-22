// Location option data for the organizer profile form. India is first-class
// (states + major cities per state); other countries fall back to free text so
// the form never blocks someone outside the curated data.

export const COUNTRIES: string[] = [
  "India",
  "United States",
  "United Kingdom",
  "United Arab Emirates",
  "Canada",
  "Australia",
  "Singapore",
  "Saudi Arabia",
  "Qatar",
  "Nepal",
  "Sri Lanka",
  "Bangladesh",
  "Malaysia",
  "Germany",
  "France",
  "Netherlands",
  "New Zealand",
  "South Africa",
  "Japan",
  "Other",
];

export const INDIAN_STATES: string[] = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  // Union territories
  "Andaman & Nicobar Islands",
  "Chandigarh",
  "Dadra & Nagar Haveli and Daman & Diu",
  "Delhi",
  "Jammu & Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

// Gujarat is the home state — cover it comprehensively (all districts + their
// notable cities/towns) so an organizer almost never has to type a custom value.
const GUJARAT_CITIES: string[] = [
  "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar", "Junagadh",
  "Gandhinagar", "Gandhidham", "Anand", "Nadiad", "Navsari", "Morbi", "Surendranagar",
  "Bharuch", "Vapi", "Valsad", "Mehsana", "Bhuj", "Porbandar", "Palanpur", "Veraval",
  "Godhra", "Patan", "Dahod", "Botad", "Amreli", "Deesa", "Jetpur", "Gondal", "Kalol",
  "Modasa", "Himatnagar", "Dhoraji", "Wadhwan", "Mahuva", "Keshod", "Wankaner",
  "Upleta", "Vijapur", "Visnagar", "Unjha", "Sidhpur", "Kadi", "Mansa", "Halol",
  "Kheda", "Anjar", "Mundra", "Mandvi", "Nakhatrana", "Rapar", "Bhachau",
  "Dwarka", "Okha", "Khambhalia", "Jamkhambhalia", "Salaya", "Dhrol", "Kalavad",
  "Jasdan", "Bhanvad", "Ranavav", "Kutiyana", "Manavadar", "Bantwa", "Vanthali",
  "Una", "Kodinar", "Talala", "Sutrapada", "Rajula", "Jafrabad", "Savarkundla",
  "Babra", "Lathi", "Bagasara", "Damnagar", "Chalala", "Vallabhipur", "Gariadhar",
  "Palitana", "Sihor", "Talaja", "Ghogha", "Umrala", "Vartej",
  "Chotila", "Sayla", "Muli", "Limbdi", "Dhrangadhra", "Halvad", "Thangadh", "Patdi",
  "Viramgam", "Dholka", "Bavla", "Sanand", "Dhandhuka", "Barwala", "Ranpur",
  "Bareja", "Mandal", "Detroj",
  "Petlad", "Borsad", "Khambhat", "Umreth", "Sojitra", "Tarapur",
  "Kapadvanj", "Mahudha", "Thasra", "Balasinor", "Virpur", "Kathlal",
  "Lunawada", "Santrampur", "Shehra", "Halol", "Kalol (PMS)", "Ghoghamba",
  "Jambughoda", "Devgadh Baria", "Sanjeli", "Limkheda", "Garbada", "Zalod",
  "Fatepura", "Dhanpur",
  "Ankleshwar", "Jambusar", "Amod", "Vagra", "Hansot", "Jhagadia", "Valia", "Netrang",
  "Rajpipla", "Dediapada", "Sagbara", "Nandod", "Tilakwada",
  "Bardoli", "Vyara", "Songadh", "Uchchhal", "Nizar", "Mandvi (Surat)", "Mahuva (Surat)",
  "Kamrej", "Olpad", "Mangrol (Surat)", "Umarpada", "Palsana", "Sachin",
  "Bilimora", "Gandevi", "Chikhli", "Vansda", "Dharampur", "Kaprada", "Pardi", "Umbergaon",
  "Ahwa", "Waghai", "Saputara", "Subir",
  "Kheralu", "Vadnagar", "Kadi", "Becharaji", "Satlasana", "Vagdod",
  "Chanasma", "Harij", "Sami", "Radhanpur", "Santalpur", "Shankheshwar", "Sarasvati",
  "Vav", "Tharad", "Dhanera", "Danta", "Amirgadh", "Vadgam", "Bhabhar", "Kankrej", "Diyodar",
  "Idar", "Khedbrahma", "Vadali", "Bayad", "Dhansura", "Malpur", "Meghraj", "Bhiloda",
  "Prantij", "Talod",
  "Halvad", "Tankara", "Maliya", "Paddhari", "Lodhika", "Kotda Sangani", "Vinchhiya",
  "Kutch", "Lakhpat", "Abdasa", "Naliya", "Gadhada", "Ranghola", "Ningala",
  "Dhari", "Khambha", "Kunkavav",
];

// Major cities per state (comprehensive for the biggest states; the city field
// always allows a custom value for anything not listed).
const CITIES_BY_STATE: Record<string, string[]> = {
  Gujarat: GUJARAT_CITIES,
  Maharashtra: ["Mumbai", "Pune", "Nagpur", "Nashik", "Thane", "Aurangabad", "Chhatrapati Sambhaji Nagar", "Navi Mumbai", "Kolhapur", "Solapur", "Amravati", "Nanded", "Sangli", "Jalgaon", "Akola", "Latur", "Dhule", "Ahmednagar", "Chandrapur", "Parbhani", "Ichalkaranji", "Jalna", "Bhusawal", "Panvel", "Satara", "Beed", "Yavatmal", "Kalyan", "Vasai-Virar", "Malegaon", "Osmanabad", "Nandurbar", "Wardha", "Ratnagiri", "Gondia", "Baramati", "Lonavala"],
  Delhi: ["New Delhi", "Delhi", "Dwarka", "Rohini", "Saket", "Pitampura", "Janakpuri", "Karol Bagh", "Connaught Place", "Nehru Place", "Vasant Kunj", "Lajpat Nagar", "Chanakyapuri"],
  Karnataka: ["Bengaluru", "Mysuru", "Mangaluru", "Hubballi", "Dharwad", "Belagavi", "Davangere", "Ballari", "Vijayapura", "Kalaburagi", "Tumakuru", "Shivamogga", "Raichur", "Bidar", "Hassan", "Udupi", "Chikkamagaluru", "Mandya", "Chitradurga", "Kolar", "Gadag", "Bagalkot", "Hospet", "Robertsonpet"],
  "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Tiruppur", "Erode", "Vellore", "Thoothukudi", "Dindigul", "Thanjavur", "Ranipet", "Sivakasi", "Karur", "Hosur", "Nagercoil", "Kanchipuram", "Kumbakonam", "Cuddalore", "Tiruvannamalai", "Pollachi", "Rajapalayam", "Ooty", "Nagapattinam"],
  Telangana: ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Khammam", "Ramagundam", "Mahbubnagar", "Nalgonda", "Adilabad", "Suryapet", "Miryalaguda", "Siddipet", "Secunderabad"],
  "West Bengal": ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri", "Bardhaman", "Malda", "Baharampur", "Habra", "Kharagpur", "Haldia", "Krishnanagar", "Darjeeling", "Jalpaiguri", "Cooch Behar", "Raiganj", "Bankura", "Purulia"],
  Rajasthan: ["Jaipur", "Jodhpur", "Udaipur", "Kota", "Ajmer", "Bikaner", "Bhilwara", "Alwar", "Sikar", "Sri Ganganagar", "Pali", "Bharatpur", "Sawai Madhopur", "Nagaur", "Churu", "Jhunjhunu", "Tonk", "Barmer", "Jaisalmer", "Chittorgarh", "Mount Abu", "Pushkar", "Banswara", "Hanumangarh"],
  "Uttar Pradesh": ["Lucknow", "Kanpur", "Noida", "Ghaziabad", "Agra", "Varanasi", "Prayagraj", "Meerut", "Bareilly", "Aligarh", "Moradabad", "Saharanpur", "Gorakhpur", "Firozabad", "Jhansi", "Muzaffarnagar", "Mathura", "Ayodhya", "Rampur", "Shahjahanpur", "Farrukhabad", "Mau", "Hapur", "Etawah", "Mirzapur", "Bulandshahr", "Sitapur", "Greater Noida"],
  "Madhya Pradesh": ["Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain", "Sagar", "Dewas", "Satna", "Ratlam", "Rewa", "Katni", "Singrauli", "Burhanpur", "Khandwa", "Morena", "Chhindwara", "Vidisha", "Sehore", "Mandsaur", "Khajuraho", "Neemuch", "Shivpuri"],
  Punjab: ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Mohali", "Bathinda", "Hoshiarpur", "Batala", "Pathankot", "Moga", "Abohar", "Malerkotla", "Khanna", "Phagwara", "Firozpur", "Kapurthala", "Barnala", "Rajpura", "Fazilka"],
  Haryana: ["Gurugram", "Faridabad", "Panipat", "Ambala", "Karnal", "Hisar", "Rohtak", "Yamunanagar", "Sonipat", "Panchkula", "Bhiwani", "Sirsa", "Bahadurgarh", "Jind", "Kaithal", "Rewari", "Kurukshetra", "Palwal", "Fatehabad"],
  Kerala: ["Kochi", "Thiruvananthapuram", "Kozhikode", "Thrissur", "Kollam", "Kannur", "Alappuzha", "Palakkad", "Malappuram", "Kottayam", "Pathanamthitta", "Idukki", "Kasaragod", "Wayanad", "Munnar", "Guruvayur", "Varkala"],
  Bihar: ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Purnia", "Darbhanga", "Bihar Sharif", "Arrah", "Begusarai", "Katihar", "Munger", "Chhapra", "Sasaram", "Hajipur", "Bettiah", "Motihari", "Siwan", "Nawada"],
  Odisha: ["Bhubaneswar", "Cuttack", "Rourkela", "Puri", "Sambalpur", "Berhampur", "Balasore", "Baripada", "Bhadrak", "Jharsuguda", "Angul", "Jeypore", "Konark"],
  "Andhra Pradesh": ["Visakhapatnam", "Vijayawada", "Guntur", "Tirupati", "Nellore", "Kurnool", "Rajahmundry", "Kadapa", "Kakinada", "Anantapur", "Eluru", "Ongole", "Chittoor", "Vizianagaram", "Machilipatnam", "Amaravati", "Srikakulam"],
  Assam: ["Guwahati", "Silchar", "Dibrugarh", "Jorhat", "Nagaon", "Tinsukia", "Tezpur", "Bongaigaon", "Dhubri", "Diphu", "North Lakhimpur", "Sivasagar", "Goalpara"],
  Jharkhand: ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro", "Deoghar", "Hazaribagh", "Giridih", "Ramgarh", "Medininagar", "Chaibasa", "Dumka", "Phusro"],
  Chhattisgarh: ["Raipur", "Bhilai", "Bilaspur", "Korba", "Durg", "Rajnandgaon", "Jagdalpur", "Raigarh", "Ambikapur", "Dhamtari", "Mahasamund"],
  Uttarakhand: ["Dehradun", "Haridwar", "Rishikesh", "Nainital", "Haldwani", "Roorkee", "Rudrapur", "Kashipur", "Mussoorie", "Almora", "Pithoragarh", "Kotdwar", "Ramnagar"],
  "Himachal Pradesh": ["Shimla", "Manali", "Dharamshala", "Solan", "Mandi", "Kullu", "Baddi", "Nahan", "Palampur", "Kasauli", "Dalhousie", "Chamba", "Bilaspur (HP)", "Hamirpur (HP)", "Una (HP)"],
  Goa: ["Panaji", "Margao", "Vasco da Gama", "Mapusa", "Ponda", "Calangute", "Candolim", "Anjuna", "Baga", "Colva", "Bicholim", "Curchorem"],
  "Jammu & Kashmir": ["Srinagar", "Jammu", "Anantnag", "Baramulla", "Sopore", "Udhampur", "Kathua", "Gulmarg", "Pahalgam", "Pulwama", "Kupwara"],
  Meghalaya: ["Shillong", "Tura", "Jowai", "Nongstoin", "Cherrapunji"],
  Manipur: ["Imphal", "Thoubal", "Bishnupur", "Churachandpur"],
  Tripura: ["Agartala", "Udaipur (Tripura)", "Dharmanagar", "Kailashahar"],
  Nagaland: ["Kohima", "Dimapur", "Mokokchung", "Tuensang"],
  "Arunachal Pradesh": ["Itanagar", "Naharlagun", "Pasighat", "Tawang", "Ziro"],
  Mizoram: ["Aizawl", "Lunglei", "Champhai", "Serchhip"],
  Sikkim: ["Gangtok", "Namchi", "Gyalshing", "Mangan", "Pelling"],
  Chandigarh: ["Chandigarh"],
  Puducherry: ["Puducherry", "Karaikal", "Yanam", "Mahe"],
  "Andaman & Nicobar Islands": ["Port Blair", "Havelock Island"],
  "Dadra & Nagar Haveli and Daman & Diu": ["Silvassa", "Daman", "Diu"],
  Ladakh: ["Leh", "Kargil"],
};

// A broad fallback for Indian states not enumerated above.
const INDIA_MAJOR_CITIES: string[] = [
  "Ahmedabad", "Bengaluru", "Chennai", "Delhi", "Hyderabad", "Kolkata", "Mumbai",
  "Pune", "Jaipur", "Lucknow", "Surat", "Indore", "Chandigarh", "Kochi", "Nagpur",
];

/**
 * Every city we know about across India, de-duplicated and sorted — the source
 * for the searchable city picker. Gujarat first-class, then all other states.
 */
export const ALL_INDIA_CITIES: string[] = Array.from(
  new Set(Object.values(CITIES_BY_STATE).flat()),
).sort((a, b) => a.localeCompare(b));

/** States for a country (only India is enumerated; others use free text). */
export function statesFor(country?: string | null): string[] {
  return country === "India" ? INDIAN_STATES : [];
}

/** Suggested cities for a country/state (city always allows a custom value). */
export function citiesFor(country?: string | null, state?: string | null): string[] {
  if (country !== "India") return [];
  if (state && CITIES_BY_STATE[state]) return CITIES_BY_STATE[state];
  return INDIA_MAJOR_CITIES;
}

/**
 * Substring search over the full India city list for the typeahead picker.
 * Prefix matches rank first, then substring matches; capped at `limit`.
 */
export function searchCities(query: string, limit = 50): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return ALL_INDIA_CITIES.slice(0, limit);
  const prefix: string[] = [];
  const contains: string[] = [];
  for (const city of ALL_INDIA_CITIES) {
    const lc = city.toLowerCase();
    if (lc.startsWith(q)) prefix.push(city);
    else if (lc.includes(q)) contains.push(city);
    if (prefix.length >= limit) break;
  }
  return [...prefix, ...contains].slice(0, limit);
}
