export const AMRITA_CAMPUS_NAME = 'Amrita Vishwa Vidyapeetham, Coimbatore';

const STUDENT_DOMAIN = '@cb.students.amrita.edu';
const STAFF_DOMAIN = '@cb.amrita.edu';

const VALID_SCHOOLS = ['en', 'sc', 'ag', 'ps', 'mc', 'ah', 'bu'];

const PROGRAM_MAP: Record<string, { degree: string; duration: number }> = {
  u4: { degree: 'B.Tech / UG (4-Yr)', duration: 4 },
  u3: { degree: 'UG (3-Yr)', duration: 3 },
  i5: { degree: 'Integrated M.Sc. (5-Yr)', duration: 5 },
  p5: { degree: 'Integrated (5-Yr)', duration: 5 },
  u5: { degree: 'Integrated (5-Yr)', duration: 5 },
  p2: { degree: 'PG (2-Yr)', duration: 2 },
  m2: { degree: 'PG (2-Yr)', duration: 2 },
  p1: { degree: 'PG Diploma', duration: 1 },
};

const DEPT_MAP: Record<string, string> = {
  aee: 'Aerospace Engineering',
  aid: 'Artificial Intelligence and Data Science',
  aie: 'Artificial Intelligence and Engineering',
  are: 'Automation and Robotics',
  che: 'Chemical Engineering',
  cvl: 'Civil Engineering',
  cse: 'Computer Science and Engineering',
  cys: 'Cyber Security',
  cce: 'Computer and Communication Engineering',
  ece: 'Electronics and Communication Engineering',
  eee: 'Electrical and Electronics Engineering',
  elc: 'Electrical and Computer Engineering',
  eac: 'Electronics and Computer Engineering',
  mee: 'Mechanical Engineering',
  agr: 'Agriculture',
  fsn: 'Food Science and Nutrition',
  mac: 'Mass Communication',
  cmn: 'Communication',
  mat: 'Mathematics',
  das: 'Data Science',
  phy: 'Physics',
  sce: 'Structural and Construction Engineering',
  asb: 'MBA (Amrita School of Business)',
  asd: 'M.Sc. Data Science',
};

const SCHOOL_ALT = VALID_SCHOOLS.join('|');
const PROG_ALT = 'u4|u3|i5|p5|u5|p2|m2|p1|d[0-9]|r[0-9]';
const DEPT_ALT = Object.keys(DEPT_MAP).sort((a, b) => b.length - a.length).join('|');

const STRICT_STUDENT_REGEX = new RegExp(
  `^cb\\.(?<school>${SCHOOL_ALT})\\.(?<prog>${PROG_ALT})(?<dept>${DEPT_ALT})(?<yy>\\d{2})(?<roll>\\d{3})@cb\\.students\\.amrita\\.edu$`
);
const STAFF_REGEX = /^[a-z0-9._%+-]+@cb\.amrita\.edu$/;

export interface ParsedAmritaEmail {
  campusName: string;
  degree?: string;
  branch?: string;
  graduationYear?: number;
}

export function validateAmritaEmail(email: string): { valid: boolean; error?: string } {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return { valid: false, error: 'Email address is required' };
  if (normalized.endsWith(STUDENT_DOMAIN)) {
    const match = normalized.match(STRICT_STUDENT_REGEX);
    if (!match || !match.groups) {
      return {
        valid: false,
        error: 'Invalid Amrita Coimbatore roll email (e.g., cb.en.u4cse23001@cb.students.amrita.edu).',
      };
    }
    const yy = Number(match.groups.yy);
    if (yy < 15 || yy > 35) {
      return { valid: false, error: 'Invalid admission year in roll number.' };
    }
    return { valid: true };
  }
  if (normalized.endsWith(STAFF_DOMAIN)) {
    return STAFF_REGEX.test(normalized)
      ? { valid: true }
      : { valid: false, error: 'Invalid @cb.amrita.edu email address' };
  }
  return {
    valid: false,
    error: 'Only official Amrita Coimbatore emails (@cb.students.amrita.edu or @cb.amrita.edu) are allowed.',
  };
}

export function parseAmritaEmail(email: string): ParsedAmritaEmail | null {
  const normalized = email.trim().toLowerCase();
  if (normalized.endsWith(STAFF_DOMAIN) && STAFF_REGEX.test(normalized)) {
    return { campusName: AMRITA_CAMPUS_NAME };
  }
  const match = normalized.match(STRICT_STUDENT_REGEX);
  if (!match || !match.groups) return null;

  const { prog, dept, yy } = match.groups;
  const admitYear = 2000 + Number(yy);
  const result: ParsedAmritaEmail = { campusName: AMRITA_CAMPUS_NAME };

  if (PROGRAM_MAP[prog]) {
    let degree = PROGRAM_MAP[prog].degree;
    const duration = PROGRAM_MAP[prog].duration;
    if (prog === 'u4' && (dept === 'agr' || dept === 'fsn')) degree = 'B.Sc. (4-Yr)';
    else if (prog === 'p2' && (dept === 'cse' || dept === 'aid' || dept === 'sce')) degree = 'M.Tech';
    else if (prog === 'p2' && dept === 'asb') degree = 'MBA';
    else if (prog === 'p2' && dept === 'asd') degree = 'M.Sc.';
    else if (prog === 'p2' && dept === 'cmn') degree = 'M.A.';
    result.degree = degree;
    result.graduationYear = admitYear + duration;
  } else if (prog.startsWith('d') || prog.startsWith('r')) {
    result.degree = 'Ph.D.';
    result.graduationYear = admitYear + 4;
  }

  if (DEPT_MAP[dept]) {
    result.branch = DEPT_MAP[dept];
  }
  return result;
}
