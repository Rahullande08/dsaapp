export const siteConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "RoadMentor",
  tagline: "One clear step every day.",
  description:
    "A calm, personalized, step-by-step coding and interview preparation roadmap tailored to your language, goal, level, and schedule.",
  defaultLocale: "en",
  supportedLocales: ["en"] as const,
  navItems: [
    { key: "today", href: "/today", icon: "Sun" },
    { key: "roadmap", href: "/roadmap", icon: "Map" },
    { key: "progress", href: "/progress", icon: "BarChart3" },
    { key: "challenges", href: "/challenges", icon: "Flag" },
    { key: "github", href: "/github", icon: "GitBranch" },
    { key: "profile", href: "/profile", icon: "User" },
  ] as const,
} as const;

export type LanguageId =
  | "cpp"
  | "python"
  | "java"
  | "javascript"
  | "typescript"
  | "c"
  | "go"
  | "rust"
  | "kotlin";

export const PROGRAMMING_LANGUAGES: Array<{
  id: LanguageId;
  name: string;
  extension: string;
  badge: string;
  note: string;
}> = [
  { id: "cpp", name: "C++", extension: "cpp", badge: "C++17/20", note: "Fast STL, gold standard for DSA & CP" },
  { id: "python", name: "Python", extension: "py", badge: "Python 3", note: "Clean syntax, great for interviews & ML" },
  { id: "java", name: "Java", extension: "java", badge: "Java 17+", note: "Strong OOP, widely used in enterprise & backend" },
  { id: "javascript", name: "JavaScript", extension: "js", badge: "ES2023", note: "Essential for web & full-stack apps" },
  { id: "typescript", name: "TypeScript", extension: "ts", badge: "TS 5+", note: "Type-safe JavaScript for modern production apps" },
  { id: "c", name: "C", extension: "c", badge: "C11", note: "Foundational memory & systems programming" },
  { id: "go", name: "Go", extension: "go", badge: "Go 1.22", note: "Simple, fast concurrency for backend services" },
  { id: "rust", name: "Rust", extension: "rs", badge: "Rust", note: "Memory safety and high-performance systems" },
  { id: "kotlin", name: "Kotlin", extension: "kt", badge: "Kotlin", note: "Modern JVM language & official Android choice" },
];

export type GoalId =
  | "learn-programming"
  | "dsa-interviews"
  | "competitive-programming"
  | "web-dev"
  | "backend-dev"
  | "data-science-ml"
  | "app-dev"
  | "college-exams"
  | "placement-prep";

export const LEARNING_GOALS: Array<{
  id: GoalId;
  title: string;
  shortDesc: string;
  recommendedFor: string;
}> = [
  {
    id: "learn-programming",
    title: "Learn programming from scratch",
    shortDesc: "Master syntax, logic, loops, functions, and small projects step by step.",
    recommendedFor: "First-time coders",
  },
  {
    id: "dsa-interviews",
    title: "DSA for coding interviews",
    shortDesc: "Structured patterns from Arrays to Graphs and DP for top tech interviews.",
    recommendedFor: "Software engineering roles",
  },
  {
    id: "competitive-programming",
    title: "Competitive programming",
    shortDesc: "Speed, math, greedy, graphs, and contest strategy for Codeforces & AtCoder.",
    recommendedFor: "Contests & ICPC",
  },
  {
    id: "web-dev",
    title: "Web development",
    shortDesc: "HTML, CSS, JavaScript, React, and full-stack Node.js web applications.",
    recommendedFor: "Frontend & full-stack builders",
  },
  {
    id: "backend-dev",
    title: "Backend development",
    shortDesc: "APIs, databases (SQL), authentication, caching, and system design basics.",
    recommendedFor: "Server-side engineers",
  },
  {
    id: "data-science-ml",
    title: "Data science / ML basics",
    shortDesc: "Python data workflows, statistics, SQL, and foundational machine learning.",
    recommendedFor: "Data & AI beginners",
  },
  {
    id: "app-dev",
    title: "App development",
    shortDesc: "Build mobile apps with modern UI, state management, and API integration.",
    recommendedFor: "Mobile builders",
  },
  {
    id: "college-exams",
    title: "College exam / syllabus prep",
    shortDesc: "Core CS subjects: DSA, OOP, DBMS/SQL, Operating Systems, and Networks.",
    recommendedFor: "University coursework",
  },
  {
    id: "placement-prep",
    title: "Placement preparation",
    shortDesc: "Balanced sprint across DSA, CS fundamentals (OS/DBMS/OOP), and projects.",
    recommendedFor: "Campus & off-campus drives",
  },
];

export type LevelId = "BEGINNER" | "SOME_BASICS" | "INTERMEDIATE" | "ADVANCED";

export const EXPERIENCE_LEVELS: Array<{
  id: LevelId;
  title: string;
  description: string;
}> = [
  {
    id: "BEGINNER",
    title: "Complete beginner",
    description: "I am new to coding or just getting comfortable with variables and loops.",
  },
  {
    id: "SOME_BASICS",
    title: "Know the basics",
    description: "I can write functions, arrays, and simple loops, and want structured direction.",
  },
  {
    id: "INTERMEDIATE",
    title: "Intermediate",
    description: "I know core data structures and want to master patterns, trees, graphs, and DP.",
  },
  {
    id: "ADVANCED",
    title: "Advanced",
    description: "I solve Mediums reliably and want Hard patterns, mocks, and speed.",
  },
];

export type SituationId =
  | "SCHOOL"
  | "COLLEGE_1"
  | "COLLEGE_2"
  | "COLLEGE_3"
  | "COLLEGE_FINAL"
  | "GRADUATE"
  | "WORKING"
  | "CAREER_SWITCHER";

export const USER_SITUATIONS: Array<{
  id: SituationId;
  title: string;
  paceHint: string;
}> = [
  { id: "SCHOOL", title: "School student", paceHint: "Gentler pace with hands-on mini projects" },
  { id: "COLLEGE_1", title: "1st year college", paceHint: "Deep foundation with steady growth" },
  { id: "COLLEGE_2", title: "2nd year college", paceHint: "Strong DSA + fundamentals balance" },
  { id: "COLLEGE_3", title: "3rd year college", paceHint: "Internship & interview pattern focus" },
  { id: "COLLEGE_FINAL", title: "Final year college", paceHint: "Focused interview & placement sprint" },
  { id: "GRADUATE", title: "Recent graduate", paceHint: "Structured job-ready sprint" },
  { id: "WORKING", title: "Working professional", paceHint: "High-signal tasks built for busy days" },
  { id: "CAREER_SWITCHER", title: "Career switcher", paceHint: "Clear fundamentals without jargon" },
];

export type PlanMode = "RELAXED" | "BALANCED" | "INTENSIVE";

