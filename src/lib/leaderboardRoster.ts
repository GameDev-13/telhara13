export interface LeaderboardRow {
  uid: string;
  displayName: string;
  gender: 'male' | 'female';
  avatarId: string;
  frameId: string;
  winnerAmount: number;
  inviteCount: number;
}

const MALE_FIRST_NAMES: string[] = [
  'Aarav', 'Rohan', 'Vikram', 'Aditya', 'Karan', 'Rahul', 'Arjun', 'Siddharth', 'Ankit', 'Deepak',
  'Harsh', 'Manish', 'Nikhil', 'Pranav', 'Rajesh', 'Saurabh', 'Tushar', 'Varun', 'Yash', 'Amit',
  'Gaurav', 'Kunal', 'Mohit', 'Pankaj', 'Rishabh', 'Shubham', 'Vivek', 'Abhishek', 'Chetan', 'Dinesh',
  'Himanshu', 'Jayesh', 'Kartik', 'Lalit', 'Mayank', 'Naveen', 'Omkar', 'Prashant', 'Rakesh', 'Sachin',
  'Tarun', 'Uday', 'Vinit', 'Ashish', 'Bharat', 'Chirag', 'Devendra', 'Eshan', 'Hemant', 'Jatin',
  'Keshav', 'Lokesh', 'Mukesh', 'Neeraj', 'Piyush', 'Ravi', 'Sandeep', 'Tejas', 'Vishal', 'Akash',
  'Aryan', 'Dhruv', 'Ishaan', 'Kabir', 'Krishna', 'Manav', 'Nitin', 'Parth', 'Raghav', 'Samar',
  'Tanmay', 'Utkarsh', 'Vedant', 'Zoyaib', 'Ajay', 'Brijesh', 'Chandan', 'Darshan', 'Girish', 'Kishore',
  'Madhav', 'Naresh', 'Pramod', 'Ritesh', 'Sumit', 'Vikash', 'Yogesh', 'Sameer', 'Naman', 'Shlok',
];

const FEMALE_FIRST_NAMES: string[] = [
  'Priya', 'Ananya', 'Neha', 'Kavya', 'Pooja', 'Sneha', 'Riya', 'Divya', 'Aditi', 'Shreya',
  'Anjali', 'Meera', 'Nikita', 'Prerna', 'Roshni', 'Sakshi', 'Tanvi', 'Aishwarya', 'Bhavna', 'Chhavi',
  'Deepika', 'Gauri', 'Ishita', 'Juhi', 'Komal', 'Lavanya', 'Mansi', 'Nandini', 'Pallavi', 'Radhika',
  'Simran', 'Trisha', 'Vaishnavi', 'Kritika', 'Shruti', 'Swati', 'Kirti', 'Nisha', 'Sonali', 'Payal',
  'Aarti', 'Bhumika', 'Charu', 'Diya', 'Esha', 'Harshita', 'Jahnvi', 'Khushi', 'Mahak', 'Niharika',
  'Prachi', 'Rashmi', 'Sanya', 'Tanya', 'Urvashi', 'Vidhi', 'Aanya', 'Kajal', 'Muskan', 'Suhani',
];

const SURNAMES: string[] = [
  'Sharma', 'Verma', 'Singh', 'Patel', 'Yadav', 'Kumar', 'Nair', 'Joshi', 'Tiwari', 'Gupta',
  'Chauhan', 'Mehta', 'Deshmukh', 'Mishra', 'Pandey', 'Agarwal', 'Kapoor', 'Thakur', 'Dubey', 'Saxena',
  'Malhotra', 'Bansal', 'Sinha', 'Jain', 'Kulkarni', 'Choudhary', 'Rawat', 'Solanki', 'Rathore', 'Bhatt',
  'Parmar', 'Reddy', 'Kashyap', 'Srivastava', 'Shetty', 'Pawar', 'Iyer', 'Menon', 'Rajput', 'Sethi',
  'Arora', 'Tripathi', 'Gowda', 'Shah', 'Tomar', 'Bose', 'Soni', 'Khurana', 'Dwivedi', 'Rana',
  'Prajapati', 'Bisht', 'Goyal', 'Maurya', 'Shinde', 'Negi', 'Raj', 'Sahu', 'Pathak', 'Bhatia',
];

const FRAMES = ['gold', 'emerald', 'royal', 'obsidian', 'amber'];
const IST_OFFSET_MS = 19800000; // UTC+5:30 (12:00 AM IST daily refresh)
const DAY_MS = 86400000;

export function getLeaderboardDayIndex(nowMs = Date.now()): number {
  return Math.floor((nowMs + IST_OFFSET_MS) / DAY_MS);
}

export function getMsUntilNextRefresh(nowMs = Date.now()): number {
  const shifted = nowMs + IST_OFFSET_MS;
  const elapsedInDay = ((shifted % DAY_MS) + DAY_MS) % DAY_MS;
  return DAY_MS - elapsedInDay;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Deterministic seeded PRNG (Mulberry32) so everyone sees the exact same daily Top 100, rotating every 24h
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildDailyTop100(dayIndex = getLeaderboardDayIndex()): LeaderboardRow[] {
  const rng = createRng(dayIndex * 7919 + 4213);

  const maleFirst = shuffleWithRng(MALE_FIRST_NAMES, rng).slice(0, 60);
  const femaleFirst = shuffleWithRng(FEMALE_FIRST_NAMES, rng).slice(0, 40);
  const usedNames = new Set<string>();

  const pickFullName = (first: string): string => {
    for (let attempt = 0; attempt < 25; attempt++) {
      const surname = SURNAMES[Math.floor(rng() * SURNAMES.length)];
      const full = `${first} ${surname}`;
      if (!usedNames.has(full)) {
        usedNames.add(full);
        return full;
      }
    }
    usedNames.add(first);
    return first;
  };

  const males = maleFirst.map((fn) => ({ name: pickFullName(fn), gender: 'male' as const }));
  const females = femaleFirst.map((fn) => ({ name: pickFullName(fn), gender: 'female' as const }));

  // Interleave 60 male + 40 female across ranks 1..100 (exact 3:2 ratio)
  const ordered: { name: string; gender: 'male' | 'female' }[] = [];
  let mIdx = 0;
  let fIdx = 0;
  for (let i = 0; i < 100; i++) {
    const slot = i % 5;
    const pickFemale = slot === 1 || slot === 4;
    if (pickFemale && fIdx < females.length) {
      ordered.push(females[fIdx++]);
    } else if (mIdx < males.length) {
      ordered.push(males[mIdx++]);
    } else if (fIdx < females.length) {
      ordered.push(females[fIdx++]);
    }
  }

  // Generate fresh daily descending winner amounts (₹) and varied friend counts
  const rawAmounts = ordered.map((_, idx) => {
    const topBoost = Math.pow(1 - idx / 100, 1.45);
    const jitter = Math.floor(rng() * 1850);
    return Math.max(1200, Math.round(1400 + topBoost * 84500 + jitter));
  });
  rawAmounts.sort((a, b) => b - a);

  return ordered.map((person, idx) => {
    const inviteCount = Math.max(
      3,
      Math.round(138 - idx * 1.15 + (rng() * 44 - 20))
    );
    const frameId = FRAMES[Math.floor(rng() * FRAMES.length)];
    return {
      uid: `daily_${dayIndex}_${String(idx + 1).padStart(3, '0')}`,
      displayName: person.name,
      gender: person.gender,
      avatarId: person.gender === 'female' ? `f_${idx}` : `m_${idx}`,
      frameId,
      winnerAmount: rawAmounts[idx],
      inviteCount,
    };
  });
}
