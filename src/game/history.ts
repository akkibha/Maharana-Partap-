export interface HistoricalEvent {
  year: string;
  title: string;
  location: string;
  detail: string;
}

export interface HistoricalFigure {
  name: string;
  role: string;
  era: string;
  summary: string;
}

export interface ChapterDispatch {
  chapterId: number;
  date: string;
  location: string;
  historicalFact: string;
  battleCry: string;
}

export const MAHARANA_LIFE_FACTS = {
  fullName: 'Maharana Pratap Singh I (Pratap Singh Sisodia)',
  born: '9 May 1540 · Kumbhalgarh Fort, Mewar',
  parents: 'Maharana Udai Singh II & Maharani Jaiwanta Bai',
  dynasty: 'Sisodia Rajput Dynasty of Mewar',
  reign: '28 February 1572 – 19 January 1597',
  horse: 'Chetak (Legendary Marwari Warhorse)',
  capital: 'Gogunda · Kumbhalgarh · Chavand (from 1585)',
  legacy: 'Never surrendered Mewar’s independence; reclaimed 36 forts including Dewair and founded the Chavand golden era.',
};

export const REAL_LIFE_TIMELINE: HistoricalEvent[] = [
  {
    year: '9 May 1540',
    title: 'Birth at Kumbhalgarh Fort',
    location: 'Kumbhalgarh, Aravalli Hills',
    detail: 'Born to Maharana Udai Singh II and Rani Jaiwanta Bai inside the towering fortress whose 36 km perimeter wall protected Mewar for centuries.',
  },
  {
    year: '1568 CE',
    title: 'Siege of Chittorgarh',
    location: 'Chittorgarh',
    detail: 'Following the fierce siege of Mewar’s ancient capital, the Sisodia court moved deeper into the Aravalli ranges while resolving never to bow.',
  },
  {
    year: '28 Feb 1572',
    title: 'Coronation as Maharana',
    location: 'Gogunda',
    detail: 'Crowned 13th Rana of Mewar at Gogunda after Maharana Udai Singh II passed. Rejected six diplomatic offers demanding submission to the Mughal throne.',
  },
  {
    year: '18 Jun 1576',
    title: 'Battle of Haldighati',
    location: 'Haldighati Pass (Rakt Talai)',
    detail: 'Against an army several times larger, Maharana Pratap led Rajput and Bhil warriors alongside Hakim Khan Sur. Wounded Chetak carried him safely across a 22-foot ravine before sacrificing his life.',
  },
  {
    year: '1577–1581 CE',
    title: 'Aravalli Guerrilla Resistance',
    location: 'Aravalli Forests & Hills',
    detail: 'Supported by Bhil chief Rana Punja and his families, Pratap endured years in mountain camps without yielding a single claim to Mewar’s sovereignty. Minister Bhama Shah donated his fortune to rebuild the royal army.',
  },
  {
    year: 'Oct 1582',
    title: 'Decisive Victory at Dewair',
    location: 'Dewair Valley',
    detail: 'Pratap and Crown Prince Amar Singh achieved a crushing triumph at the Battle of Dewair, shattering 36 imperial outposts and reclaiming the heartland of Mewar.',
  },
  {
    year: '1585 CE',
    title: 'Chavand Capital & Cultural Revival',
    location: 'Chavand',
    detail: 'Established Chavand as Mewar’s new capital, sponsoring temple restoration, fortifications, and the renowned Chavand school of Rajasthani miniature painting.',
  },
  {
    year: '19 Jan 1597',
    title: 'Eternal Legacy',
    location: 'Chavand, Mewar',
    detail: 'Passed away at age 56 as a free ruler over most of Mewar, leaving behind an enduring symbol of courage, duty, and unbreakable self-respect across India.',
  },
];

export const HISTORICAL_ALLIES_AND_RIVALS: HistoricalFigure[] = [
  {
    name: 'Chetak',
    role: 'Royal Marwari Warhorse',
    era: 'Haldighati, 1576',
    summary: 'Wore a protective war-elephant trunk mask to charge armored elephants at Haldighati and leaped a wide gorge while mortally wounded to save Maharana Pratap.',
  },
  {
    name: 'Rana Punja',
    role: 'Bhil Warrior Chief',
    era: '1576–1582',
    summary: 'Master archer and strategist of the Aravalli forests whose Bhil forces fought shoulder to shoulder with Rajput cavalry in Haldighati and the guerrilla campaign.',
  },
  {
    name: 'Bhama Shah',
    role: 'Chief Minister & Philanthropist',
    era: '1580 CE',
    summary: 'Presented his entire ancestral treasury to Maharana Pratap, enabling Mewar to raise a fresh army of 25,000 warriors and reclaim the kingdom.',
  },
  {
    name: 'Hakim Khan Sur',
    role: 'Vanguard Commander',
    era: 'Haldighati, 1576',
    summary: 'Loyal commander of the Mewar vanguard at Haldighati who fought and fell defending Maharana Pratap’s banner.',
  },
  {
    name: 'Crown Prince Amar Singh I',
    role: 'Heir of Mewar',
    era: 'Dewair, 1582',
    summary: 'Fought heroically beside his father during the Battle of Dewair and later carried forward Mewar’s sovereignty after 1597.',
  },
  {
    name: 'Jhala Man Singh (Bida)',
    role: 'Saviour of Haldighati',
    era: '18 Jun 1576',
    summary: 'Wore Maharana Pratap’s royal crown umbrella to draw enemy focus at the climax of Haldighati, giving Pratap time to escape and continue the struggle.',
  },
];

export const CHAPTER_DISPATCHES: Record<number, ChapterDispatch> = {
  1: {
    chapterId: 1,
    date: '28 February 1572',
    location: 'Kumbhalgarh Fort',
    historicalFact: 'Behind Kumbhalgarh’s 36-kilometre stone wall—where Maharana Pratap was born in 1540—the newly crowned king prepares to defend Mewar’s sovereignty.',
    battleCry: 'Ekling Ji Ki Jai · Rise for Mewar',
  },
  2: {
    chapterId: 2,
    date: '1573 CE',
    location: 'Chittorgarh Ramparts',
    historicalFact: 'Though Chittorgarh fell in 1568, its torchlit bastions and Vijay Stambh remained the eternal beating heart of every Sisodia oath.',
    battleCry: 'Remember Chittorgarh',
  },
  3: {
    chapterId: 3,
    date: '1574 CE',
    location: 'Pichola Hills, Udaipur',
    historicalFact: 'Caravans carrying grain, iron, and bows cross the misty hills around Udaipur while Pratap refuses repeated demands to submit.',
    battleCry: 'Guard the Royal Supply Line',
  },
  4: {
    chapterId: 4,
    date: '1575 CE',
    location: 'Gogunda Plateau',
    historicalFact: 'Rajput chiefs, Hakim Khan Sur’s cavalry, and Rana Punja’s Bhil archers unite at Gogunda ahead of the clash at Haldighati.',
    battleCry: 'One Banner, One Mewar',
  },
  5: {
    chapterId: 5,
    date: '18 June 1576',
    location: 'Haldighati Canyon',
    historicalFact: 'On the yellow-ochre sands of Haldighati, Maharana Pratap charges on Chetak into a vastly larger army, forging a legend remembered for 400+ years.',
    battleCry: 'Har Har Mahadev · Hold the Pass',
  },
  6: {
    chapterId: 6,
    date: 'Evening of 18 June 1576',
    location: 'Rakt Talai Gorge',
    historicalFact: 'Shielded by Jhala Man Singh’s sacrifice, wounded Chetak leaps over a 22-foot ravine to carry his king out of encirclement.',
    battleCry: 'Chetak, Carry the Crown!',
  },
  7: {
    chapterId: 7,
    date: '1577–1581 CE',
    location: 'Aravalli Forests',
    historicalFact: 'Living in caves and hill camps, supported by Rana Punja and funded by Bhama Shah’s treasury, Pratap wages relentless mountain defense.',
    battleCry: 'Strike Like the Aravalli Wind',
  },
  8: {
    chapterId: 8,
    date: 'October 1582',
    location: 'Dewair Valley',
    historicalFact: 'At Dewair, Maharana Pratap and Prince Amar Singh shatter 36 enemy outposts, turning defensive grit into decisive liberation.',
    battleCry: 'Liberation of Dewair',
  },
  9: {
    chapterId: 9,
    date: '1585–1595 CE',
    location: 'Chavand Capital',
    historicalFact: 'From the new capital of Chavand, Mewar enjoys peace, fort reconstruction, and a renaissance of miniature painting and poetry.',
    battleCry: 'Defend the Golden Revival',
  },
  10: {
    chapterId: 10,
    date: '19 January 1597 – Legacy',
    location: 'Crown of Aravalli',
    historicalFact: 'Maharana Pratap departs as a free sovereign over nearly all of Mewar. His life remains India’s timeless emblem of honor and courage.',
    battleCry: '400 Years · 1 Immortal Hero',
  },
};

export interface StoryBeat {
  point: 1 | 2 | 3;
  title: string;
  objective: string;
}

export function getStageStoryBeats(chapterId: number, bossName: string, hasBoss: boolean): [StoryBeat, StoryBeat, StoryBeat] {
  const dispatch = CHAPTER_DISPATCHES[chapterId] || CHAPTER_DISPATCHES[1];
  const loc = dispatch.location;
  return [
    {
      point: 1,
      title: 'Advance Run',
      objective: `Sprint across ${loc} ridge to the forward outpost`,
    },
    {
      point: 2,
      title: 'Breach Gate',
      objective: `Switch to Fight Mode and shatter the outer guard`,
    },
    {
      point: 3,
      title: hasBoss ? 'Commander Duel' : 'Secure Pass',
      objective: hasBoss ? `Defeat ${bossName} to hold ${loc}` : `Clear remaining vanguard and raise the Surya banner`,
    },
  ];
}
