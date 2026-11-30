import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';
import { Mastery, PrismaClient, Proficiency, UserRole } from '../src/generated/prisma/client';

// The shared demo data set: every developer gets the same users, profiles, projects and CVs.
// Idempotent: adds missing rows, never changes or deletes existing ones. For exactly this data,
// run it on an empty database (pnpm db:reset, then pnpm db:seed).

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: requireEnv('DATABASE_URL') }),
});

const DEPARTMENTS = ['Frontend', 'Backend', 'Quality Assurance', 'DevOps', 'Design'];

const POSITIONS = [
  'Junior Software Engineer',
  'Software Engineer',
  'Senior Software Engineer',
  'QA Engineer',
  'Project Manager',
];

const SKILLS_BY_CATEGORY: { name: string; type: string; skills: string[] }[] = [
  {
    name: 'Programming Languages',
    type: 'Programming',
    skills: ['JavaScript', 'TypeScript', 'Python', 'Java'],
  },
  {
    name: 'Frontend',
    type: 'Frontend',
    skills: ['React', 'Redux', 'Next.js', 'Angular', 'HTML5', 'CSS3'],
  },
  { name: 'Backend', type: 'Backend', skills: ['Node.js', 'NestJS', 'Express', 'GraphQL'] },
  { name: 'Databases', type: 'Backend', skills: ['PostgreSQL', 'MongoDB', 'Redis'] },
  { name: 'DevOps', type: 'DevOps', skills: ['Docker', 'Kubernetes', 'AWS'] },
  { name: 'Source Control Systems', type: 'Tools', skills: ['Git', 'GitHub', 'GitLab'] },
];

const LANGUAGES = [
  { name: 'English', iso: 'EN', nativeName: 'English' },
  { name: 'French', iso: 'FR', nativeName: 'Français' },
  { name: 'German', iso: 'DE', nativeName: 'Deutsch' },
  { name: 'Italian', iso: 'IT', nativeName: 'Italiano' },
  { name: 'Polish', iso: 'PL', nativeName: 'Polski' },
  { name: 'Portuguese', iso: 'PT', nativeName: 'Português' },
  { name: 'Russian', iso: 'RU', nativeName: 'Русский' },
  { name: 'Spanish', iso: 'ES', nativeName: 'Español' },
  { name: 'Ukrainian', iso: 'UK', nativeName: 'Українська' },
];

const PROJECT_ROLES = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'QA Engineer',
  'Team Lead',
  'Project Manager',
];

const PROJECTS = [
  {
    name: 'ShopWave',
    domain: 'E-commerce',
    startDate: '2022-03-01',
    endDate: '2024-12-31',
    description:
      'Online marketplace with product catalog, cart, checkout and an admin panel for sellers.',
    technologies: ['TypeScript', 'React', 'Next.js', 'Node.js', 'PostgreSQL'],
  },
  {
    name: 'MediTrack',
    domain: 'Healthcare',
    startDate: '2023-06-01',
    endDate: '2026-06-30',
    description: 'Patient appointment and medical records system for a network of private clinics.',
    technologies: ['TypeScript', 'Angular', 'NestJS', 'GraphQL', 'PostgreSQL', 'Docker'],
  },
  {
    name: 'FinSight',
    domain: 'Finance',
    startDate: '2024-01-15',
    endDate: '2027-01-15',
    description: 'Dashboard for personal budgeting with bank account sync and spending analytics.',
    technologies: ['JavaScript', 'React', 'Express', 'MongoDB', 'AWS'],
  },
  // The fullest card: a long name, domain and description, and every skill in Environment
  {
    name: 'OmniSphere: Global Enterprise Management and Customer Experience Platform',
    domain: 'Enterprise Software, E-commerce, Finance, Logistics, HR and Customer Support',
    startDate: '2020-01-01',
    endDate: '2027-12-31',
    description:
      'OmniSphere is a digital platform that brings the daily work of a large international company into one place: sales, finance, logistics, human resources and customer support. It replaces a set of separate internal tools and gives every team the same up-to-date data. ' +
      'The customer part includes an online store, a personal account, order tracking, a loyalty program and a support chat. Employees work with customer profiles, contracts, invoices, warehouse stock, deliveries, vacation requests and internal documents. Managers build their own dashboards, compare results between regions and export reports. ' +
      'The web applications are built with React, Next.js, Redux and Angular on top of a shared HTML5 and CSS3 component library. They support light and dark themes, several languages, keyboard navigation and screen readers. ' +
      'The backend consists of Node.js services written in TypeScript and JavaScript with NestJS and Express, available to clients through a single GraphQL API. Java services process payments and connect the platform to banking systems, while Python services prepare analytics, sales forecasts and product recommendations. ' +
      'PostgreSQL stores business data, MongoDB stores documents and activity history, and Redis is used for caching, sessions and background job queues. Access is based on roles, and every important change is saved in an audit log. ' +
      'All services run in Docker containers on Kubernetes in AWS, with automatic scaling, monitoring, backups and recovery after failures. The code is kept in Git: GitHub hosts the applications, and GitLab hosts the infrastructure configuration. Every change goes through code review, automated tests and a security check before a gradual release. ' +
      'The platform is developed by several teams that plan releases together and share common engineering standards.',
    technologies: SKILLS_BY_CATEGORY.flatMap(({ skills }) => skills),
  },
];

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name} (see backend/.env.example)`);
  }
  return value;
}

async function seedCatalogs(): Promise<void> {
  await prisma.department.createMany({
    data: DEPARTMENTS.map((name) => ({ name })),
    skipDuplicates: true,
  });
  await prisma.position.createMany({
    data: POSITIONS.map((name) => ({ name })),
    skipDuplicates: true,
  });

  await prisma.skillCategory.createMany({
    data: SKILLS_BY_CATEGORY.map(({ name, type }) => ({ name, type })),
    skipDuplicates: true,
  });
  const categories = await prisma.skillCategory.findMany();
  const categoryIdByName = new Map(categories.map((c) => [c.name, c.id]));
  await prisma.skill.createMany({
    data: SKILLS_BY_CATEGORY.flatMap(({ name, skills }) =>
      skills.map((skill) => ({ name: skill, categoryId: categoryIdByName.get(name)! })),
    ),
    skipDuplicates: true,
  });

  await prisma.language.createMany({ data: LANGUAGES, skipDuplicates: true });
  await prisma.projectRole.createMany({
    data: PROJECT_ROLES.map((name) => ({ name })),
    skipDuplicates: true,
  });
}

async function seedProjects(): Promise<void> {
  const skills = await prisma.skill.findMany();
  const skillIdByName = new Map(skills.map((s) => [s.name, s.id]));

  for (const { technologies, startDate, endDate, ...project } of PROJECTS) {
    // Project name is not unique, so look it up instead of upsert.
    const existing = await prisma.project.findFirst({ where: { name: project.name } });
    const { id } =
      existing ??
      (await prisma.project.create({
        data: { ...project, startDate: new Date(startDate), endDate: new Date(endDate) },
      }));

    await prisma.projectSkill.createMany({
      data: technologies.map((skill) => ({ projectId: id, skillId: skillIdByName.get(skill)! })),
      skipDuplicates: true,
    });
  }
}

type SeedAccount = {
  email: string;
  password: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  department: string;
  position: string;
  skills: Partial<Record<Mastery, string[]>>;
  languages: Record<string, Proficiency>;
  cv: SeedCv;
};

type SeedCv = {
  name: string;
  education: string;
  description: string;
  // each one must be in the owner's profile; the level in the CV starts from the profile level
  skills: string[];
  projects: {
    name: string;
    // within the dates of the project; no endDate = "Present"
    startDate: string;
    endDate?: string;
    roles: string[];
    responsibilities: string[];
  }[];
};

/**
 * The two main accounts, each with a filled profile and one complete CV.
 * The demo adds Docker and German to the employee's profile and creates the Rust skill: keep them out.
 */
const ACCOUNTS: SeedAccount[] = [
  {
    email: requireEnv('SEED_ADMIN_EMAIL'),
    password: requireEnv('SEED_ADMIN_PASSWORD'),
    role: UserRole.ADMIN,
    firstName: 'Admin',
    lastName: 'User',
    department: 'Frontend',
    position: 'Software Engineer',
    skills: {
      EXPERT: ['CSS3'],
      ADVANCED: ['Docker', 'Git', 'GitHub', 'HTML5', 'JavaScript', 'React', 'TypeScript'],
      INTERMEDIATE: ['Angular', 'GitLab', 'NestJS', 'Next.js', 'Node.js', 'Redux'],
      ELEMENTARY: ['GraphQL', 'MongoDB', 'PostgreSQL'],
      BEGINNER: ['AWS', 'Express', 'Java', 'Kubernetes', 'Python', 'Redis'],
    },
    languages: { English: 'A1', Italian: 'B2', Portuguese: 'B1' },
    cv: {
      name: 'Full Stack Developer',
      education: "Master's degree in Software Engineering",
      description:
        'Full stack developer who builds web applications with React, Angular and NestJS. ' +
        'Experienced in designing GraphQL APIs and PostgreSQL databases for e-commerce and ' +
        'healthcare products.',
      skills: ['React', 'TypeScript', 'Angular', 'NestJS', 'GraphQL', 'PostgreSQL'],
      projects: [
        {
          name: 'ShopWave',
          startDate: '2022-03-01',
          endDate: '2023-05-31',
          roles: ['Full Stack Developer'],
          responsibilities: [
            'Developed the admin panel for sellers',
            'Built Node.js services for orders',
            'Optimized PostgreSQL queries',
          ],
        },
        {
          name: 'MediTrack',
          startDate: '2023-06-01',
          endDate: '2026-06-30',
          roles: ['Full Stack Developer', 'Team Lead'],
          responsibilities: [
            'Designed the GraphQL API for appointments and medical records',
            'Built the scheduling interface with Angular',
            'Coordinated the work of the development team',
          ],
        },
      ],
    },
  },
  {
    email: requireEnv('SEED_EMPLOYEE_EMAIL'),
    password: requireEnv('SEED_EMPLOYEE_PASSWORD'),
    role: UserRole.EMPLOYEE,
    firstName: 'John',
    lastName: 'Doe',
    department: 'Frontend',
    position: 'Software Engineer',
    skills: {
      EXPERT: ['Git', 'JavaScript'],
      ADVANCED: ['React', 'TypeScript'],
      INTERMEDIATE: ['Node.js'],
    },
    languages: { English: 'B2', Italian: 'A2' },
    cv: {
      name: 'Frontend Developer',
      education: "Bachelor's degree in Computer Science",
      description:
        'Frontend developer who builds accessible, responsive web applications with React and ' +
        'TypeScript. Experienced in e-commerce and finance products, from reusable UI components ' +
        'to API integration.',
      skills: ['React', 'TypeScript', 'JavaScript', 'Node.js'],
      projects: [
        {
          name: 'ShopWave',
          startDate: '2022-05-01',
          endDate: '2023-12-31',
          roles: ['Frontend Developer'],
          responsibilities: [
            'Built the product catalog, cart and checkout pages',
            'Created reusable React components',
            'Integrated the frontend with the backend API',
          ],
        },
        {
          name: 'FinSight',
          startDate: '2024-02-01',
          roles: ['Frontend Developer'],
          responsibilities: [
            'Develop dashboards for budgets and spending analytics',
            'Improve page loading performance',
            'Review code and fix defects',
          ],
        },
      ],
    },
  },
];

/** Employees for the Employees list. They sign in with SEED_EMPLOYEE_PASSWORD. */
const DEMO_TEAMS = [
  {
    department: 'Frontend',
    position: 'Senior Software Engineer',
    people: ['Anna Garcia', 'Noah Smith'],
  },
  {
    department: 'Backend',
    position: 'Junior Software Engineer',
    people: ['Emma Rossi', 'Lucas Smith', 'Sophia Kowalski'],
  },
  {
    department: 'Quality Assurance',
    position: 'Software Engineer',
    people: ['Anna Kowalski', 'Liam Rossi', 'Olivia Shevchenko'],
  },
  {
    department: 'DevOps',
    position: 'QA Engineer',
    people: ['Ethan Smith', 'Mark Rossi', 'Mia Kowalski'],
  },
  {
    department: 'Design',
    position: 'Project Manager',
    people: ['Ethan Shevchenko', 'Liam Smith'],
  },
];

/** Id by name; a typo in the data above stops the seed with the missing name. */
function idLookup(entity: string, rows: { id: string; name: string }[]): (name: string) => string {
  const idByName = new Map(rows.map((row) => [row.name, row.id]));

  return (name) => {
    const id = idByName.get(name);
    if (!id) throw new Error(`Seed: ${entity} "${name}" not found`);
    return id;
  };
}

async function seedAccounts(): Promise<void> {
  const departmentId = idLookup('department', await prisma.department.findMany());
  const positionId = idLookup('position', await prisma.position.findMany());
  const skillId = idLookup('skill', await prisma.skill.findMany());
  const languageId = idLookup('language', await prisma.language.findMany());

  for (const account of ACCOUNTS) {
    const { email, password, department, position, skills, languages, cv, ...user } = account;

    const { id: userId } = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        ...user,
        email,
        passwordHash: await argon2.hash(password),
        emailVerifiedAt: new Date(),
        departmentId: departmentId(department),
        positionId: positionId(position),
      },
    });

    await prisma.userSkill.createMany({
      data: Object.values(Mastery).flatMap((mastery) =>
        (skills[mastery] ?? []).map((name) => ({ userId, skillId: skillId(name), mastery })),
      ),
      skipDuplicates: true,
    });
    await prisma.userLanguage.createMany({
      data: Object.entries(languages).map(([name, proficiency]) => ({
        userId,
        languageId: languageId(name),
        proficiency,
      })),
      skipDuplicates: true,
    });

    await seedCv(userId, cv);
  }
}

/**
 * Creates the CV with its skills and projects in one nested write, so it is never left half-filled.
 * Cv.name is not unique: the CV is skipped when its owner already has one with that name.
 */
async function seedCv(userId: string, { skills, projects, ...cv }: SeedCv): Promise<void> {
  if (await prisma.cv.findFirst({ where: { userId, name: cv.name } })) return;

  const profileSkills = await prisma.userSkill.findMany({
    where: { userId, skill: { name: { in: skills } } },
  });
  if (profileSkills.length !== skills.length) {
    throw new Error(`Seed: a skill of the CV "${cv.name}" is not in its owner's profile`);
  }
  // Project.name is not unique: newest first, so the lookup keeps the oldest one, the seeded project
  const projectId = idLookup(
    'project',
    await prisma.project.findMany({ orderBy: { createdAt: 'desc' } }),
  );
  const roleId = idLookup('project role', await prisma.projectRole.findMany());

  await prisma.cv.create({
    data: {
      ...cv,
      userId,
      skills: { create: profileSkills.map(({ skillId, mastery }) => ({ skillId, mastery })) },
      projects: {
        create: projects.map(({ name, startDate, endDate, roles, responsibilities }) => ({
          projectId: projectId(name),
          startDate: new Date(startDate),
          endDate: endDate ? new Date(endDate) : null,
          responsibilities: responsibilities.join('\n'),
          roles: { create: roles.map((role) => ({ roleId: roleId(role) })) },
        })),
      },
    },
  });
}

async function seedDemoUsers(): Promise<void> {
  const departmentId = idLookup('department', await prisma.department.findMany());
  const positionId = idLookup('position', await prisma.position.findMany());
  // argon2 is slow on purpose: hash once for all of them
  const passwordHash = await argon2.hash(requireEnv('SEED_EMPLOYEE_PASSWORD'));

  await prisma.user.createMany({
    data: DEMO_TEAMS.flatMap(({ department, position, people }) =>
      people.map((person) => {
        const [firstName, lastName] = person.split(' ');

        return {
          email: `${firstName}.${lastName}@example.com`.toLowerCase(),
          passwordHash,
          emailVerifiedAt: new Date(),
          firstName,
          lastName,
          departmentId: departmentId(department),
          positionId: positionId(position),
        };
      }),
    ),
    skipDuplicates: true,
  });
}

async function main(): Promise<void> {
  await seedCatalogs();
  await seedProjects();
  await seedAccounts();
  await seedDemoUsers();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
