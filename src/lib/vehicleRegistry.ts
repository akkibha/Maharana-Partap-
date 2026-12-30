export interface CompleteVehicleProfile {
  source: 'live_rc' | 'rajwat_record' | 'rto_only';
  sourceLabel: string;
  regNumber: string;
  make: string;
  model: string;
  variant: string;
  manufacturingYear: number | null;
  registrationDate: string;
  fuelType: string;
  transmission: string;
  bodyType: string;
  color: string;
  engineSpec: string;
  seatingCapacity: number | null;
  kmDriven: number | null;
  owners: number | null;
  rcStatus: string;
  insuranceValidTill: string;
  fitnessValidTill: string;
  pucValidTill: string;
  hypothecation: string;
  rtoCode: string;
  rtoOffice: string;
  city: string;
  stateName: string;
  chassisMasked: string;
  engineMasked: string;
  listedPrice?: number | null;
}

// Structured specifications for vehicles registered in the Rajwat demo fleet & Noida DSA desk records
export const RAJWAT_FLEET_PROFILES: Record<string, Omit<CompleteVehicleProfile, 'source' | 'sourceLabel' | 'rtoCode' | 'rtoOffice' | 'city' | 'stateName'>> = {
  UP16DL2997: {
    regNumber: 'UP16DL2997',
    make: 'MG',
    model: 'Astor',
    variant: 'Sharp 1.5 CVT',
    manufacturingYear: 2022,
    registrationDate: '14 Mar 2022',
    fuelType: 'Petrol',
    transmission: 'Automatic',
    bodyType: 'SUV',
    color: 'Blade Silver',
    engineSpec: '1498 cc · 4-Cyl VTi-Tech',
    seatingCapacity: 5,
    kmDriven: 24500,
    owners: 1,
    rcStatus: 'Active (Rajwat Certified)',
    insuranceValidTill: '13 Mar 2027',
    fitnessValidTill: '13 Mar 2037',
    pucValidTill: 'Valid (Rajwat Log)',
    hypothecation: 'Cleared / No Loan',
    chassisMasked: 'MZ7AA••••••••2997',
    engineMasked: '15VTI•••••••4821',
    listedPrice: 1285000,
  },
  DL10CJ7263: {
    regNumber: 'DL10CJ7263',
    make: 'BMW',
    model: '5 Series',
    variant: '520d Luxury Line',
    manufacturingYear: 2021,
    registrationDate: '22 Aug 2021',
    fuelType: 'Diesel',
    transmission: 'Automatic',
    bodyType: 'Sedan',
    color: 'Imperial Blue',
    engineSpec: '1995 cc · TwinPower Turbo',
    seatingCapacity: 5,
    kmDriven: 31200,
    owners: 1,
    rcStatus: 'Active (Rajwat Certified)',
    insuranceValidTill: '21 Aug 2027',
    fitnessValidTill: '21 Aug 2031 (NCR Diesel)',
    pucValidTill: 'Valid (Rajwat Log)',
    hypothecation: 'Cleared / No Loan',
    chassisMasked: 'WBA5A••••••••7263',
    engineMasked: 'B47D2•••••••1940',
    listedPrice: 4490000,
  },
  HR30T8226: {
    regNumber: 'HR30T8226',
    make: 'Mazda',
    model: '3 Sport',
    variant: 'GT Hatchback',
    manufacturingYear: 2022,
    registrationDate: '09 Jun 2022',
    fuelType: 'Petrol',
    transmission: 'Manual',
    bodyType: 'Hatchback',
    color: 'Soul Red Crystal',
    engineSpec: '1998 cc · SkyActiv-G',
    seatingCapacity: 5,
    kmDriven: 18400,
    owners: 1,
    rcStatus: 'Active (Rajwat Certified)',
    insuranceValidTill: '08 Jun 2027',
    fitnessValidTill: '08 Jun 2037',
    pucValidTill: 'Valid (Rajwat Log)',
    hypothecation: 'Cleared / No Loan',
    chassisMasked: 'JM1BP••••••••8226',
    engineMasked: 'PE202•••••••6632',
    listedPrice: 1640000,
  },
  MH14EH0286: {
    regNumber: 'MH14EH0286',
    make: 'Mercedes-Benz',
    model: 'EQS SUV',
    variant: '580 4MATIC Electric',
    manufacturingYear: 2023,
    registrationDate: '19 Jan 2023',
    fuelType: 'Electric',
    transmission: 'Automatic',
    bodyType: 'SUV',
    color: 'Selenite Teal',
    engineSpec: '107.8 kWh Battery · Dual Motor AWD',
    seatingCapacity: 7,
    kmDriven: 11800,
    owners: 1,
    rcStatus: 'Active (Rajwat Certified)',
    insuranceValidTill: '18 Jan 2027',
    fitnessValidTill: '18 Jan 2038',
    pucValidTill: 'Exempt (EV)',
    hypothecation: 'Cleared / No Loan',
    chassisMasked: 'W1N29••••••••0286',
    engineMasked: 'EM780•••••••0924',
    listedPrice: 8950000,
  },
  HR51BM3876: {
    regNumber: 'HR51BM3876',
    make: 'Toyota',
    model: 'Land Cruiser',
    variant: '300 ZX AWD',
    manufacturingYear: 2023,
    registrationDate: '04 Nov 2023',
    fuelType: 'Diesel',
    transmission: 'Automatic',
    bodyType: 'SUV',
    color: 'Graphite Grey',
    engineSpec: '3346 cc · V6 Twin-Turbo Diesel',
    seatingCapacity: 7,
    kmDriven: 16200,
    owners: 1,
    rcStatus: 'Active (Rajwat Certified)',
    insuranceValidTill: '03 Nov 2027',
    fitnessValidTill: '03 Nov 2033 (NCR Diesel)',
    pucValidTill: 'Valid (Rajwat Log)',
    hypothecation: 'Cleared / No Loan',
    chassisMasked: 'JTMAA••••••••3876',
    engineMasked: 'F33AF•••••••3118',
    listedPrice: 16200000,
  },
  HR82A3916: {
    regNumber: 'HR82A3916',
    make: 'Volvo',
    model: 'XC40 Recharge',
    variant: 'Ultimate Twin Motor',
    manufacturingYear: 2022,
    registrationDate: '27 Oct 2022',
    fuelType: 'Electric',
    transmission: 'Automatic',
    bodyType: 'SUV',
    color: 'Crystal White',
    engineSpec: '78 kWh Battery · AWD Electric',
    seatingCapacity: 5,
    kmDriven: 14900,
    owners: 1,
    rcStatus: 'Active (Rajwat Certified)',
    insuranceValidTill: '26 Oct 2027',
    fitnessValidTill: '26 Oct 2037',
    pucValidTill: 'Exempt (EV)',
    hypothecation: 'Cleared / No Loan',
    chassisMasked: 'YV1XZ••••••••3916',
    engineMasked: 'E400V•••••••5502',
    listedPrice: 3890000,
  },
};
