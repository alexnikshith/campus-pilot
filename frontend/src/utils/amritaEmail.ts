export const AMRITA_CAMPUS_NAME = 'Amrita Vishwa Vidyapeetham, Coimbatore';

const STUDENT_DOMAIN = '@cb.students.amrita.edu';
const STAFF_DOMAIN = '@cb.amrita.edu';
const STUDENT_REGEX = /^cb\.[a-z0-9]+(?:\.[a-z0-9]+)*@cb\.students\.amrita\.edu$/;
const STAFF_REGEX = /^[a-z0-9._%+-]+@cb\.amrita\.edu$/;
const ROLL_PARSE_REGEX = /^cb\.(?:[a-z]{2,4}\.)?(?<prog>u4|u3|u5|p5|i5|p2|p1|m2|d2|ph|r\d)(?<dept>[a-z]{2,4})(?<yy>\d{2})\d+/;

const PROGRAM_MAP: Record<string, { degree: string; duration: number }> = {
  u4: { degree: 'B.Tech', duration: 4 },
  u3: { degree: 'B.Sc / B.A', duration: 3 },
  u5: { degree: 'Integrated 5-Yr', duration: 5 },
  i5: { degree: 'Integrated M.Sc / 5-Yr', duration: 5 },
  p5: { degree: 'Integrated 5-Yr', duration: 5 },
  p2: { degree: 'M.Tech / PG', duration: 2 },
  m2: { degree: 'M.Tech / M.Sc', duration: 2 },
  p1: { degree: 'PG Diploma', duration: 1 },
  d2: { degree: 'PhD', duration: 4 },
  ph: { degree: 'PhD', duration: 4 },
};

const DEPT_MAP: Record<string, string> = {
  cse: 'Computer Science and Engineering',
  cs: 'Computer Science',
  aie: 'Artificial Intelligence and Engineering',
  ai: 'Artificial Intelligence',
  ds: 'Data Science',
  cys: 'Cybersecurity',
  cyb: 'Cybersecurity',
  cce: 'Computer and Communication Engineering',
  ece: 'Electronics and Communication Engineering',
  eee: 'Electrical and Electronics Engineering',
  eac: 'Electronics and Computer Engineering',
  me: 'Mechanical Engineering',
  mee: 'Mechanical Engineering',
  ce: 'Civil Engineering',
  cie: 'Civil Engineering',
  che: 'Chemical Engineering',
  are: 'Aerospace Engineering',
  aer: 'Aerospace Engineering',
  ra: 'Robotics and Automation',
  rae: 'Robotics and Automation',
  phy: 'Physics',
  mat: 'Mathematics',
  chm: 'Chemistry',
  mba: 'Business Administration',
  bus: 'Management',
  mca: 'Computer Applications',
  bca: 'Computer Applications',
  com: 'Commerce',
  eng: 'English',
  law: 'Law',
};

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
    return STUDENT_REGEX.test(normalized)
      ? { valid: true }
      : {
          valid: false,
          error: 'Use your official Amrita Coimbatore roll email (e.g., cb.sc.u4cse23620@cb.students.amrita.edu)',
        };
  }
  if (normalized.endsWith(STAFF_DOMAIN)) {
    return STAFF_REGEX.test(normalized)
      ? { valid: true }
      : { valid: false, error: 'Invalid @cb.amrita.edu email address' };
  }
  return {
    valid: false,
    error: 'Only official Amrita Coimbatore emails (cb...@cb.students.amrita.edu or @cb.amrita.edu) are allowed.',
  };
}

export function parseAmritaEmail(email: string): ParsedAmritaEmail | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized.endsWith(STUDENT_DOMAIN) && !normalized.endsWith(STAFF_DOMAIN)) {
    return null;
  }
  const result: ParsedAmritaEmail = { campusName: AMRITA_CAMPUS_NAME };
  const local = normalized.split('@')[0] || '';
  const match = local.match(ROLL_PARSE_REGEX);
  if (!match || !match.groups) return result;

  const { prog, dept, yy } = match.groups;
  const numYy = Number(yy);
  const admitYear = numYy <= 50 ? 2000 + numYy : 1900 + numYy;

  const progInfo = PROGRAM_MAP[prog];
  if (progInfo) {
    result.degree = progInfo.degree;
    result.graduationYear = admitYear + progInfo.duration;
  } else if (prog.startsWith('r')) {
    result.degree = 'PhD';
    result.graduationYear = admitYear + 4;
  }
  if (DEPT_MAP[dept]) {
    result.branch = DEPT_MAP[dept];
  }
  return result;
}
