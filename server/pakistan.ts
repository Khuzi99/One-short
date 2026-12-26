export interface PakistanCity {
  name: string;
  /** Approximate schematic position inside the Pakistan SVG map (0..1000 x 0..800). */
  mapX: number;
  mapY: number;
  areas: string[];
  campuses: string[];
}

export interface PakistanProvince {
  name: string;
  shortName: string;
  color: string;
  cities: PakistanCity[];
}

export const PAKISTAN_PROVINCES: PakistanProvince[] = [
  {
    name: 'Islamabad Capital Territory',
    shortName: 'Islamabad (ICT)',
    color: '#00E58F',
    cities: [
      {
        name: 'Islamabad',
        mapX: 558,
        mapY: 235,
        areas: ['E-7', 'F-6', 'F-7', 'F-8', 'F-10', 'F-11', 'G-6', 'G-8', 'G-9', 'G-11', 'I-8', 'Bahria Town Phase 4', 'DHA Phase 2'],
        campuses: ['NUST H-12 (Islamabad)', 'FAST-NUCES (Islamabad)', 'COMSATS (Islamabad)', 'QAU (Islamabad)', 'Air University (Islamabad)', 'Bahria University (Islamabad)'],
      },
    ],
  },
  {
    name: 'Punjab',
    shortName: 'Punjab',
    color: '#FFB020',
    cities: [
      {
        name: 'Lahore',
        mapX: 650,
        mapY: 360,
        areas: ['Gulberg', 'DHA Phase 5', 'Model Town', 'Johar Town', 'Cantt', 'Wapda Town', 'Bahria Town Lahore', 'Garden Town'],
        campuses: ['LUMS (Lahore)', 'FAST-NUCES (Lahore)', 'UET (Lahore)', 'GCU (Lahore)', 'PU (Lahore)'],
      },
      {
        name: 'Rawalpindi',
        mapX: 542,
        mapY: 256,
        areas: ['Satellite Town', 'Bahria Town Phase 7', 'Saddar', 'Chaklala Scheme 3', 'Askari 14', 'Peshawar Road'],
        campuses: ['Arid Agriculture Univ (Rawalpindi)', 'FJWU (Rawalpindi)'],
      },
      {
        name: 'Faisalabad',
        mapX: 580,
        mapY: 375,
        areas: ['Peoples Colony', 'Kohinoor City', 'D-Ground', 'Madina Town', 'Canal Road'],
        campuses: ['UAF (Faisalabad)', 'GCU (Faisalabad)', 'NTU (Faisalabad)'],
      },
      {
        name: 'Multan',
        mapX: 515,
        mapY: 468,
        areas: ['Cantt', 'Gulgasht Colony', 'Model Town', 'Wapda Town', 'Bosan Road'],
        campuses: ['BZU (Multan)', 'NFC IET (Multan)'],
      },
      {
        name: 'Sialkot',
        mapX: 658,
        mapY: 294,
        areas: ['Cantt', 'Model Town', 'Paris Road', 'Defense Road'],
        campuses: ['USKT (Sialkot)'],
      },
      {
        name: 'Bahawalpur',
        mapX: 542,
        mapY: 525,
        areas: ['Model Town A', 'Satellite Town', 'DHA Bahawalpur', 'Cantt'],
        campuses: ['IUB (Bahawalpur)'],
      },
    ],
  },
  {
    name: 'Sindh',
    shortName: 'Sindh',
    color: '#00D4FF',
    cities: [
      {
        name: 'Karachi',
        mapX: 356,
        mapY: 694,
        areas: ['Clifton', 'DHA Phase 6', 'PECHS', 'Gulshan-e-Iqbal', 'North Nazimabad', 'Bahadurabad', 'Karsaz', 'Malir Cantt'],
        campuses: ['IBA (Karachi)', 'NED University (Karachi)', 'FAST-NUCES (Karachi)', 'KU (Karachi)', 'Bahria University (Karachi)'],
      },
      {
        name: 'Hyderabad',
        mapX: 408,
        mapY: 652,
        areas: ['Latifabad', 'Qasimabad', 'Auto Bhan Road', 'Saddar'],
        campuses: ['MUET (Jamshoro/Hyderabad)', 'LUMHS (Hyderabad)'],
      },
      {
        name: 'Sukkur',
        mapX: 462,
        mapY: 562,
        areas: ['Military Road', 'Queens Road', 'Airport Road'],
        campuses: ['Sukkur IBA (Sukkur)'],
      },
    ],
  },
  {
    name: 'Khyber Pakhtunkhwa',
    shortName: 'KPK',
    color: '#FF5C8A',
    cities: [
      {
        name: 'Peshawar',
        mapX: 454,
        mapY: 226,
        areas: ['Hayatabad', 'University Town', 'Cantt', 'Warsak Road', 'Gulbahar'],
        campuses: ['UET (Peshawar)', 'FAST-NUCES (Peshawar)', 'University of Peshawar', 'IMSciences (Peshawar)'],
      },
      {
        name: 'Abbottabad',
        mapX: 572,
        mapY: 185,
        areas: ['Mandian', 'Supply', 'PMA Road', 'Mirpur'],
        campuses: ['COMSATS (Abbottabad)'],
      },
      {
        name: 'Swat',
        mapX: 515,
        mapY: 152,
        areas: ['Mingora', 'Saidu Sharif', 'Kabal', 'Fiza Gat'],
        campuses: ['University of Swat'],
      },
      {
        name: 'Mardan',
        mapX: 492,
        mapY: 205,
        areas: ['Sheikh Maltoon Town', 'Cantt', 'Bank Road'],
        campuses: ['AWKUM (Mardan)'],
      },
    ],
  },
  {
    name: 'Balochistan',
    shortName: 'Balochistan',
    color: '#FF7A2F',
    cities: [
      {
        name: 'Quetta',
        mapX: 256,
        mapY: 468,
        areas: ['Jinnah Town', 'Cantt', 'Samungli Road', 'Satellite Town', 'Model Town'],
        campuses: ['BUITEMS (Quetta)', 'UoB (Quetta)'],
      },
      {
        name: 'Gwadar',
        mapX: 162,
        mapY: 678,
        areas: ['Marine Drive', 'New Town', 'Jinnah Avenue'],
        campuses: ['University of Gwadar'],
      },
    ],
  },
  {
    name: 'Gilgit-Baltistan',
    shortName: 'Gilgit-Baltistan',
    color: '#C6F135',
    cities: [
      {
        name: 'Gilgit',
        mapX: 604,
        mapY: 96,
        areas: ['Jutial', 'Danyore', 'Konodass', 'Cantt'],
        campuses: ['KIU (Gilgit)'],
      },
      {
        name: 'Skardu',
        mapX: 696,
        mapY: 122,
        areas: ['Satellite Town', 'Yadgar Chowk', 'Hussainabad'],
        campuses: ['UoB (Skardu)'],
      },
      {
        name: 'Hunza',
        mapX: 626,
        mapY: 64,
        areas: ['Karimabad', 'Aliabad', 'Gojal'],
        campuses: ['KIU Hunza Campus'],
      },
    ],
  },
  {
    name: 'Azad Jammu & Kashmir',
    shortName: 'AJK',
    color: '#A78BFA',
    cities: [
      {
        name: 'Muzaffarabad',
        mapX: 618,
        mapY: 196,
        areas: ['Chattar', 'Upper Plate', 'Chehla Bandi', 'Gojra'],
        campuses: ['UAJK (Muzaffarabad)'],
      },
      {
        name: 'Mirpur',
        mapX: 632,
        mapY: 256,
        areas: ['Sector F-1', 'Sector F-2', 'New City', 'Allama Iqbal Road'],
        campuses: ['MUST (Mirpur)'],
      },
    ],
  },
];

export const ALL_PROVINCE_NAMES = PAKISTAN_PROVINCES.map((p) => p.name);

export const ALL_CITIES: Array<PakistanCity & { province: string; provinceShort: string; provinceColor: string }> =
  PAKISTAN_PROVINCES.flatMap((p) =>
    p.cities.map((c) => ({
      ...c,
      province: p.name,
      provinceShort: p.shortName,
      provinceColor: p.color,
    }))
  );

export const ALL_CAMPUSES: string[] = Array.from(
  new Set(ALL_CITIES.flatMap((c) => c.campuses))
);

export function getCitiesForProvince(province: string): PakistanCity[] {
  if (!province || province === 'All') {
    return ALL_CITIES;
  }
  const found = PAKISTAN_PROVINCES.find(
    (p) => p.name.toLowerCase() === province.toLowerCase() || p.shortName.toLowerCase() === province.toLowerCase()
  );
  return found ? found.cities : [];
}

export function getProvinceForCity(city: string): string {
  const found = ALL_CITIES.find((c) => c.name.toLowerCase() === city.toLowerCase());
  return found ? found.province : 'Islamabad Capital Territory';
}

export function getProvinceColor(province: string): string {
  const found = PAKISTAN_PROVINCES.find((p) => p.name === province || p.shortName === province);
  return found?.color || '#00E58F';
}

export function getAreasForCity(city: string): string[] {
  const found = ALL_CITIES.find((c) => c.name.toLowerCase() === city.toLowerCase());
  return found ? found.areas : [];
}

export function isValidProvince(province: string): boolean {
  return PAKISTAN_PROVINCES.some((p) => p.name === province);
}

export function isValidCity(city: string): boolean {
  return ALL_CITIES.some((c) => c.name === city);
}
