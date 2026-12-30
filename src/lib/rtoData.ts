export interface RtoDecodeResult {
  valid: boolean;
  formattedReg: string;
  normalizedReg: string;
  isBhSeries: boolean;
  stateCode: string;
  stateName: string;
  rtoCode: string;
  city: string;
  rtoOffice: string;
  seriesCode: string;
  uniqueNumber: string;
  estimatedPlateType: string;
  vehicleClassHint: string;
}

const STATE_MAP: Record<string, string> = {
  AN: 'Andaman & Nicobar Islands',
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CG: 'Chhattisgarh',
  CH: 'Chandigarh',
  DD: 'Dadra & Nagar Haveli and Daman & Diu',
  DL: 'Delhi NCT',
  DN: 'Dadra & Nagar Haveli',
  GA: 'Goa',
  GJ: 'Gujarat',
  HP: 'Himachal Pradesh',
  HR: 'Haryana',
  JH: 'Jharkhand',
  JK: 'Jammu & Kashmir',
  KA: 'Karnataka',
  KL: 'Kerala',
  LA: 'Ladakh',
  LD: 'Lakshadweep',
  MH: 'Maharashtra',
  ML: 'Meghalaya',
  MN: 'Manipur',
  MP: 'Madhya Pradesh',
  MZ: 'Mizoram',
  NL: 'Nagaland',
  OD: 'Odisha',
  OR: 'Odisha',
  PB: 'Punjab',
  PY: 'Puducherry',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TN: 'Tamil Nadu',
  TR: 'Tripura',
  TS: 'Telangana',
  TG: 'Telangana',
  UK: 'Uttarakhand',
  UA: 'Uttarakhand',
  UP: 'Uttar Pradesh',
  WB: 'West Bengal',
};

const RTO_OFFICES: Record<string, { city: string; office: string }> = {
  // Delhi
  DL01: { city: 'New Delhi (Mall Road)', office: 'Mall Road Transport Authority, North Delhi' },
  DL02: { city: 'New Delhi (Tilak Marg)', office: 'IP Depot / New Delhi Zonal Office' },
  DL03: { city: 'South Delhi (Sheikh Sarai)', office: 'Sheikh Sarai Zonal Office, South Delhi' },
  DL04: { city: 'West Delhi (Janakpuri)', office: 'Janakpuri Zonal Office, West Delhi' },
  DL05: { city: 'North East Delhi (Loni Road)', office: 'Loni Road Zonal Office' },
  DL06: { city: 'Central Delhi (Sarai Kale Khan)', office: 'Sarai Kale Khan Zonal Office' },
  DL07: { city: 'East Delhi (Mayur Vihar)', office: 'Mayur Vihar Zonal Office' },
  DL08: { city: 'North West Delhi (Wazirpur)', office: 'Wazirpur Zonal Office' },
  DL09: { city: 'South West Delhi (Palam)', office: 'Dwarka / Palam Zonal Office' },
  DL10: { city: 'West Delhi (Raja Garden)', office: 'Raja Garden Zonal Office, West Delhi' },
  DL11: { city: 'North West Delhi (Rohini)', office: 'Rohini Zonal Office' },
  DL12: { city: 'South West Delhi (Vasant Vihar)', office: 'Vasant Vihar Zonal Office' },
  DL13: { city: 'East Delhi (Surajmal Vihar)', office: 'Surajmal Vihar Zonal Office' },
  DL14: { city: 'South Delhi (Mehrauli)', office: 'Mehrauli Zonal Office' },
  // Uttar Pradesh
  UP11: { city: 'Saharanpur', office: 'ARTO Saharanpur' },
  UP14: { city: 'Ghaziabad', office: 'ARTO Ghaziabad (Sector 19)' },
  UP15: { city: 'Meerut', office: 'RTO Meerut' },
  UP16: { city: 'Noida', office: 'ARTO Gautam Buddh Nagar, Sector 33, Noida' },
  UP17: { city: 'Baghpat', office: 'ARTO Baghpat' },
  UP21: { city: 'Moradabad', office: 'RTO Moradabad' },
  UP32: { city: 'Lucknow', office: 'RTO Lucknow (Transport Nagar)' },
  UP53: { city: 'Gorakhpur', office: 'RTO Gorakhpur' },
  UP65: { city: 'Varanasi', office: 'RTO Varanasi' },
  UP70: { city: 'Prayagraj', office: 'RTO Prayagraj' },
  UP78: { city: 'Kanpur', office: 'RTO Kanpur Nagar' },
  UP80: { city: 'Agra', office: 'RTO Agra' },
  UP81: { city: 'Aligarh', office: 'RTO Aligarh' },
  // Haryana
  HR01: { city: 'Ambala', office: 'SDM Ambala' },
  HR02: { city: 'Yamunanagar', office: 'SDM Yamunanagar' },
  HR03: { city: 'Panchkula', office: 'SDM Panchkula' },
  HR05: { city: 'Karnal', office: 'SDM Karnal' },
  HR06: { city: 'Panipat', office: 'SDM Panipat' },
  HR07: { city: 'Kurukshetra', office: 'SDM Thanesar' },
  HR10: { city: 'Sonipat', office: 'SDM Sonipat' },
  HR12: { city: 'Rohtak', office: 'SDM Rohtak' },
  HR14: { city: 'Jhajjar', office: 'SDM Jhajjar' },
  HR16: { city: 'Bhiwani', office: 'SDM Bhiwani' },
  HR20: { city: 'Hisar', office: 'SDM Hisar' },
  HR26: { city: 'Gurgaon', office: 'SDM Gurugram North' },
  HR29: { city: 'Ballabgarh', office: 'SDM Ballabgarh, Faridabad' },
  HR30: { city: 'Palwal', office: 'SDM Palwal (Haryana)' },
  HR36: { city: 'Rewari', office: 'SDM Rewari' },
  HR51: { city: 'Faridabad', office: 'SDM Faridabad (Sector 12)' },
  HR55: { city: 'Gurgaon (Commercial)', office: 'RTA Gurugram' },
  HR72: { city: 'Gurgaon South', office: 'SDM Gurugram South' },
  HR82: { city: 'Kanina / Mahendragarh', office: 'SDM Kanina, Haryana' },
  HR87: { city: 'Badkhal (Faridabad)', office: 'SDM Badkhal' },
  HR98: { city: 'Badshahpur (Gurgaon)', office: 'SDM Badshahpur' },
  // Maharashtra
  MH01: { city: 'South Mumbai', office: 'RTO Mumbai Central (Tardeo)' },
  MH02: { city: 'Mumbai West', office: 'RTO Andheri West' },
  MH03: { city: 'Mumbai East', office: 'RTO Wadala East' },
  MH04: { city: 'Thane', office: 'RTO Thane' },
  MH05: { city: 'Kalyan', office: 'RTO Kalyan' },
  MH12: { city: 'Pune', office: 'RTO Pune (Sangam Bridge)' },
  MH14: { city: 'Pimpri-Chinchwad (Pune)', office: 'RTO Pimpri-Chinchwad, Pune' },
  MH31: { city: 'Nagpur', office: 'RTO Nagpur City' },
  MH43: { city: 'Navi Mumbai', office: 'RTO Vashi, Navi Mumbai' },
  MH47: { city: 'Mumbai North', office: 'RTO Borivali' },
  // Rajasthan
  RJ02: { city: 'Alwar', office: 'RTO Alwar' },
  RJ14: { city: 'Jaipur', office: 'RTO Jaipur (Jhalana)' },
  RJ19: { city: 'Jodhpur', office: 'RTO Jodhpur' },
  RJ20: { city: 'Kota', office: 'RTO Kota' },
  RJ27: { city: 'Udaipur', office: 'RTO Udaipur' },
  RJ45: { city: 'Jaipur North', office: 'ARTO Jaipur North' },
  // Karnataka, Gujarat, Telangana, TN, WB, PB, CH, MP, UK, BR
  KA01: { city: 'Bengaluru Central', office: 'RTO Koramangala, Bengaluru' },
  KA02: { city: 'Bengaluru West', office: 'RTO Rajajinagar, Bengaluru' },
  KA03: { city: 'Bengaluru East', office: 'RTO Indiranagar, Bengaluru' },
  KA04: { city: 'Bengaluru North', office: 'RTO Yeshwanthpur, Bengaluru' },
  KA05: { city: 'Bengaluru South', office: 'RTO Jayanagar, Bengaluru' },
  KA51: { city: 'Bengaluru (Electronic City)', office: 'RTO Electronic City' },
  KA53: { city: 'Bengaluru (KR Puram)', office: 'RTO KR Puram' },
  GJ01: { city: 'Ahmedabad', office: 'RTO Ahmedabad (Subhash Bridge)' },
  GJ05: { city: 'Surat', office: 'RTO Surat' },
  GJ06: { city: 'Vadodara', office: 'RTO Vadodara' },
  TS07: { city: 'Rangareddy / Hyderabad', office: 'RTA Rangareddy' },
  TS09: { city: 'Hyderabad Central', office: 'RTA Khairatabad, Hyderabad' },
  TN01: { city: 'Chennai Central', office: 'RTO Ayanavaram, Chennai' },
  TN07: { city: 'Chennai South', office: 'RTO Thiruvanmiyur, Chennai' },
  TN09: { city: 'Chennai West', office: 'RTO KK Nagar, Chennai' },
  WB01: { city: 'Kolkata (Beltala)', office: 'PVD Beltala, Kolkata' },
  WB02: { city: 'Kolkata (Beltala)', office: 'PVD Kolkata Private' },
  CH01: { city: 'Chandigarh', office: 'RLA Sector 17, Chandigarh' },
  PB10: { city: 'Ludhiana', office: 'RTO Ludhiana' },
  PB65: { city: 'Mohali (SAS Nagar)', office: 'RTO SAS Nagar, Mohali' },
  MP04: { city: 'Bhopal', office: 'RTO Bhopal' },
  MP09: { city: 'Indore', office: 'RTO Indore' },
  UK07: { city: 'Dehradun', office: 'RTO Dehradun' },
  BR01: { city: 'Patna', office: 'DTO Patna' },
};

export function decodeIndianRegNumber(raw: string): RtoDecodeResult {
  const normalized = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14);

  // Check BH (Bharat) series: YYBH####AA
  const bhMatch = normalized.match(/^(\d{2})BH(\d{4})([A-Z]{1,2})$/);
  if (bhMatch) {
    const [, yy, num, suffix] = bhMatch;
    return {
      valid: true,
      normalizedReg: normalized,
      formattedReg: `${yy} BH ${num} ${suffix}`,
      isBhSeries: true,
      stateCode: 'BH',
      stateName: 'All India (Bharat Series)',
      rtoCode: `20${yy} BH`,
      city: 'Pan-India Transferable',
      rtoOffice: 'MoRTH Bharat Series Registry',
      seriesCode: suffix,
      uniqueNumber: num,
      estimatedPlateType: 'Private (All-India BH Series)',
      vehicleClassHint: `First registered around 20${yy}`,
    };
  }

  // Standard Indian plate: SS##AA#### (handles Delhi single digit DL1C... or standard DL10CJ7263)
  const stdMatch = normalized.match(/^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/);
  if (!stdMatch) {
    return {
      valid: false,
      normalizedReg: normalized,
      formattedReg: normalized,
      isBhSeries: false,
      stateCode: normalized.slice(0, 2),
      stateName: STATE_MAP[normalized.slice(0, 2)] || 'Unknown State',
      rtoCode: '',
      city: 'Unknown City',
      rtoOffice: 'Check plate format (e.g. UP16DL2997 or HR30T8226)',
      seriesCode: '',
      uniqueNumber: '',
      estimatedPlateType: 'Unverified Format',
      vehicleClassHint: 'Expected standard Indian format SS00AA0000',
    };
  }

  const [, stateCode, distRaw, seriesCode, uniqueNumRaw] = stdMatch;
  const distPadded = distRaw.padStart(2, '0');
  const rtoKey = `${stateCode}${distPadded}`;
  const stateName = STATE_MAP[stateCode] || `India (${stateCode})`;
  const officeInfo = RTO_OFFICES[rtoKey];
  const formattedNum = uniqueNumRaw.padStart(4, '0');

  // Hint for Delhi letter prefix vehicle categories
  let vehicleClassHint = 'Private Passenger Vehicle (LMV)';
  if (stateCode === 'DL') {
    const first = seriesCode.charAt(0);
    if (first === 'C') vehicleClassHint = 'Private Car / SUV (LMV)';
    else if (first === 'S') vehicleClassHint = 'Two-Wheeler (check RC)';
    else if (first === 'P' || first === 'T') vehicleClassHint = 'Commercial / Passenger Transport';
  }

  return {
    valid: Boolean(STATE_MAP[stateCode]),
    normalizedReg: normalized,
    formattedReg: `${stateCode} ${distPadded} ${seriesCode} ${formattedNum}`,
    isBhSeries: false,
    stateCode,
    stateName,
    rtoCode: rtoKey,
    city: officeInfo?.city || `${stateName} (${rtoKey})`,
    rtoOffice: officeInfo?.office || `Regional Transport Office — ${rtoKey}, ${stateName}`,
    seriesCode,
    uniqueNumber: formattedNum,
    estimatedPlateType: 'Standard State Registration',
    vehicleClassHint,
  };
}
